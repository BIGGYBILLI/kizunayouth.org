import { Hono, type Context } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'

import { isAdminPath } from '../lib/adminPath'
import { defaultContent, normalizeContent } from '../lib/contentTypes'

// The Worker in front of the static site. It serves the editable content
// (people, FAQ, contact links), the uploaded portraits, and the admin API.
// Content lives in D1 and portraits in R2; when those bindings are missing the
// site falls back to the content it ships with.
//
// Guards, in the order a request meets them: same-origin checks, a durable
// rate limit, then the session. Read paths are cached so repeat requests do not
// touch D1; write paths are size-limited and validated.

type Env = {
  ASSETS: Fetcher
  DB?: D1Database
  FILES?: R2Bucket
  ADMIN_EMAIL?: string
  ADMIN_PASSWORD?: string
  ADMIN_SESSION_SECRET?: string
  /** Optional cap on admin photo uploads per UTC day. Defaults to 40. */
  UPLOADS_PER_DAY?: string
}

type Bindings = { Bindings: Env }

const COOKIE_NAME = 'kizuna_admin'
/** Signing in lasts this long without activity. Every authenticated request
 *  renews the window, and the editor shows the minutes that are left. */
const SESSION_MINUTES = 30
const SESSION_MS = SESSION_MINUTES * 60_000
/** 4 MB: the browser downscales and re-encodes portraits before upload, so a
 *  legitimate photo lands far below this. */
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024
const MAX_CONTENT_BYTES = 250_000
const MAX_JSON_BYTES = 512_000
const DEFAULT_DAILY_UPLOADS = 40
/** Repeat reads inside this window are answered without touching D1. */
const CONTENT_CACHE_MS = 30_000

const IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
}

type Limit = { limit: number; windowMs: number }

const LIMITS = {
  /** Brute-force protection on the only password in the system. */
  login: { limit: 5, windowMs: 15 * 60_000 },
  save: { limit: 30, windowMs: 10 * 60_000 },
  upload: { limit: 15, windowMs: 60 * 60_000 },
  content: { limit: 120, windowMs: 60_000 },
} satisfies Record<string, Limit>

const encoder = new TextEncoder()
const app = new Hono<Bindings>()

/* ───────────────────────────── small helpers ───────────────────────────── */

function toHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function sha256Hex(value: string): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', encoder.encode(value)))
}

async function hmacHex(secret: string, value: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(value)))
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

function b64url(value: string): string {
  return btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromB64url(value: string): string {
  return atob(value.replace(/-/g, '+').replace(/_/g, '/'))
}

/** No built-in address: without the `ADMIN_EMAIL` secret nobody signs in. */
function adminEmail(env: Env): string {
  return (env.ADMIN_EMAIL || '').trim().toLowerCase()
}

/** Sessions are signed with a real secret or not at all: a public fallback
 *  would let anyone mint an admin cookie. */
function sessionSecret(env: Env): string | null {
  return env.ADMIN_SESSION_SECRET || env.ADMIN_PASSWORD || null
}

async function createToken(env: Env, email: string): Promise<string | null> {
  const secret = sessionSecret(env)
  if (!secret) return null
  const payload = b64url(JSON.stringify({ e: email, x: Date.now() + SESSION_MS }))
  return `${payload}.${await hmacHex(secret, payload)}`
}

async function readSession(env: Env, token: string | undefined): Promise<string | null> {
  if (!token) return null
  const secret = sessionSecret(env)
  if (!secret) return null
  const [payload, signature] = token.split('.')
  if (!payload || !signature) return null
  const expected = await hmacHex(secret, payload)
  if (!safeEqual(expected, signature)) return null
  try {
    const data = JSON.parse(fromB64url(payload)) as { e?: string; x?: number }
    if (!data.e || typeof data.x !== 'number' || data.x < Date.now()) return null
    if (data.e !== adminEmail(env)) return null
    return data.e
  } catch {
    return null
  }
}

async function currentAdmin(c: Context<Bindings>): Promise<string | null> {
  return readSession(c.env, getCookie(c, COOKIE_NAME))
}

function sameOrigin(c: Context<Bindings>): boolean {
  const origin = c.req.header('origin')
  if (!origin) return true
  try {
    return new URL(origin).host === new URL(c.req.url).host
  } catch {
    return false
  }
}

function unauthorised(c: Context<Bindings>) {
  return c.json({ error: 'Please sign in as the admin to make changes.' }, 401)
}

function clientIp(c: Context<Bindings>): string {
  return c.req.header('cf-connecting-ip') || c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
}

function tooMany(c: Context<Bindings>) {
  return c.json({ error: 'Too many attempts in a short time. Please wait a little and try again.' }, 429)
}

/* ───────────────────────────── rate limiting ───────────────────────────── */

// Two layers: an in-memory map that costs nothing and catches bursts inside one
// isolate, and a D1 counter that survives across isolates and colo restarts.
const memoryHits = new Map<string, { count: number; resetAt: number }>()
let limiterCalls = 0

function memoryLimit(key: string, { limit, windowMs }: Limit): { ok: boolean; retryAfter: number } {
  const now = Date.now()
  if (memoryHits.size > 2000) {
    for (const [storedKey, value] of memoryHits) if (value.resetAt <= now) memoryHits.delete(storedKey)
  }
  const hit = memoryHits.get(key)
  if (!hit || hit.resetAt <= now) {
    memoryHits.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, retryAfter: 0 }
  }
  hit.count += 1
  if (hit.count <= limit) return { ok: true, retryAfter: 0 }
  return { ok: false, retryAfter: Math.ceil((hit.resetAt - now) / 1000) }
}

async function durableLimit(db: D1Database | undefined, key: string, limit: Limit): Promise<{ ok: boolean; retryAfter: number }> {
  if (!db) return memoryLimit(key, limit)
  try {
    await ensureSchema(db)
    const now = Date.now()
    const row = await db
      .prepare(
        `INSERT INTO rate_limits (key, count, reset_at) VALUES (?1, 1, ?2)
         ON CONFLICT(key) DO UPDATE SET
           count = CASE WHEN rate_limits.reset_at <= ?3 THEN 1 ELSE rate_limits.count + 1 END,
           reset_at = CASE WHEN rate_limits.reset_at <= ?3 THEN ?2 ELSE rate_limits.reset_at END
         RETURNING count, reset_at`,
      )
      .bind(key, now + limit.windowMs, now)
      .first<{ count: number; reset_at: number }>()

    limiterCalls += 1
    if (limiterCalls % 200 === 0) {
      // Housekeeping so old counters cannot accumulate forever.
      await db.prepare('DELETE FROM rate_limits WHERE reset_at < ?1').bind(now - 86_400_000).run()
    }

    if (!row) return { ok: true, retryAfter: 0 }
    if (row.count <= limit.limit) return { ok: true, retryAfter: 0 }
    return { ok: false, retryAfter: Math.max(1, Math.ceil((row.reset_at - now) / 1000)) }
  } catch {
    // Storage trouble must not open the gate, but it must not break the site
    // either: fall back to the per-isolate counter.
    return memoryLimit(key, limit)
  }
}

/** True when the caller has spent its allowance. Sets `retry-after` for them. */
async function overLimit(c: Context<Bindings>, key: string, limit: Limit, perIp = true): Promise<boolean> {
  const scoped = perIp ? `${key}:${clientIp(c)}` : key
  const result = await durableLimit(c.env.DB, scoped, limit)
  if (result.ok) return false
  c.header('retry-after', String(result.retryAfter))
  return true
}

/* ──────────────────────────────── storage ──────────────────────────────── */

let schemaReady: Promise<void> | null = null

/** `CREATE TABLE IF NOT EXISTS` once per isolate instead of once per request. */
function ensureSchema(db: D1Database): Promise<void> {
  if (!schemaReady) {
    schemaReady = db
      .batch([
        db.prepare(
          'CREATE TABLE IF NOT EXISTS site_content (id TEXT PRIMARY KEY, json TEXT NOT NULL, updated_at TEXT NOT NULL)',
        ),
        db.prepare('CREATE TABLE IF NOT EXISTS rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, reset_at INTEGER NOT NULL)'),
        db.prepare('CREATE INDEX IF NOT EXISTS rate_limits_reset_at ON rate_limits (reset_at)'),
      ])
      .then(() => undefined)
    schemaReady.catch(() => {
      schemaReady = null
    })
  }
  return schemaReady
}

type LoadedContent = { content: ReturnType<typeof normalizeContent>; updatedAt: string }

async function loadContent(db: D1Database): Promise<LoadedContent> {
  await ensureSchema(db)

  // One read in the common case; the seed is written only when the row is new.
  const row = await db
    .prepare('SELECT json, updated_at FROM site_content WHERE id = ?1')
    .bind('main')
    .first<{ json: string; updated_at: string }>()

  if (row) {
    try {
      return { content: normalizeContent(JSON.parse(row.json)), updatedAt: row.updated_at }
    } catch {
      // A corrupt row must not take the site down: repair it with the defaults.
      const repaired = new Date().toISOString()
      await db
        .prepare('UPDATE site_content SET json = ?1, updated_at = ?2 WHERE id = ?3')
        .bind(JSON.stringify(defaultContent()), repaired, 'main')
        .run()
      return { content: defaultContent(), updatedAt: repaired }
    }
  }

  const now = new Date().toISOString()
  const seeded = defaultContent()
  await db
    .prepare('INSERT INTO site_content (id, json, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO NOTHING')
    .bind('main', JSON.stringify(seeded), now)
    .run()
  return { content: seeded, updatedAt: now }
}

let contentCache: { body: string; etag: string; expiresAt: number } | null = null

function forgetContentCache() {
  contentCache = null
}

/* ──────────────────────────────── headers ──────────────────────────────── */

app.use('*', async (c, next) => {
  await next()

  const path = new URL(c.req.url).pathname
  const wanted: [string, string][] = [
    ['x-content-type-options', 'nosniff'],
    ['referrer-policy', 'strict-origin-when-cross-origin'],
    ['x-frame-options', 'DENY'],
    ['permissions-policy', 'camera=(), microphone=(), geolocation=()'],
  ]
  if (isAdminPath(path) || path.startsWith('/api/admin')) {
    wanted.push(['x-robots-tag', 'noindex, nofollow'], ['cache-control', 'no-store'])
  }

  const missing = wanted.filter(([name]) => !c.res.headers.has(name))
  if (!missing.length) return

  try {
    for (const [name, value] of missing) c.res.headers.set(name, value)
  } catch {
    // Static asset responses arrive with immutable headers, so rebuild one.
    try {
      const headers = new Headers(c.res.headers)
      for (const [name, value] of missing) headers.set(name, value)
      const body = c.req.method === 'HEAD' ? null : c.res.body
      c.res = new Response(body, { status: c.res.status, statusText: c.res.statusText, headers })
    } catch {
      // A redirect or an empty response is fine as it is.
    }
  }
})

// A signed-in editor keeps only the time it uses: an authenticated request that
// succeeds renews the cookie for another 30 minutes. Without that, a tab left
// open for days would stay signed in, which is exactly what this prevents.
app.use('/api/admin/*', async (c, next) => {
  const token = getCookie(c, COOKIE_NAME)
  await next()

  if (!token || c.res.status !== 200) return
  const path = new URL(c.req.url).pathname
  if (path.endsWith('/login') || path.endsWith('/logout')) return

  const email = await readSession(c.env, token)
  if (!email) return
  const fresh = await createToken(c.env, email)
  if (!fresh) return

  try {
    setCookie(c, COOKIE_NAME, fresh, {
      httpOnly: true,
      sameSite: 'Strict',
      path: '/',
      secure: new URL(c.req.url).protocol === 'https:',
      maxAge: SESSION_MINUTES * 60,
    })
  } catch {
    // A response that already left cannot take the new cookie; the old one
    // simply runs out at its own time.
  }
})

/* ──────────────────────────────── routes ───────────────────────────────── */

app.get('/api/health', (c) => c.json({ ok: true }))

app.get('/api/content', async (c) => {
  if (await overLimit(c, 'public-content', LIMITS.content)) return tooMany(c)

  if (!c.env.DB) {
    return c.json({ content: defaultContent(), updatedAt: null, stored: false }, 200, { 'cache-control': 'no-store' })
  }

  const now = Date.now()
  if (!contentCache || contentCache.expiresAt <= now) {
    try {
      const { content, updatedAt } = await loadContent(c.env.DB)
      const body = JSON.stringify({ content, updatedAt, stored: true })
      contentCache = { body, etag: `"${updatedAt}"`, expiresAt: now + CONTENT_CACHE_MS }
    } catch {
      return c.json({ content: defaultContent(), updatedAt: null, stored: false }, 200, { 'cache-control': 'no-store' })
    }
  }

  const cached = contentCache
  const cacheControl = 'public, max-age=30, stale-while-revalidate=300'

  if (c.req.header('if-none-match') === cached.etag) {
    return new Response(null, { status: 304, headers: { etag: cached.etag, 'cache-control': cacheControl } })
  }

  return new Response(cached.body, {
    status: 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cacheControl, etag: cached.etag },
  })
})

app.post('/api/admin/login', async (c) => {
  if (!sameOrigin(c)) return c.json({ error: 'Blocked request.' }, 403)
  if (await overLimit(c, 'login', LIMITS.login)) return tooMany(c)
  if (!c.env.ADMIN_EMAIL || !c.env.ADMIN_PASSWORD || !sessionSecret(c.env)) {
    return c.json({ error: 'Admin sign-in is not configured. Set the ADMIN_EMAIL and ADMIN_PASSWORD secrets first.' }, 503)
  }

  const body = (await c.req.json().catch(() => null)) as { email?: unknown; password?: unknown } | null
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body?.password === 'string' ? body.password : ''
  const passwordOk = password.length > 0 && safeEqual(await sha256Hex(password), await sha256Hex(c.env.ADMIN_PASSWORD))

  if (email !== adminEmail(c.env) || !passwordOk) {
    await new Promise((resolve) => setTimeout(resolve, 400))
    return c.json({ error: 'Those details did not match the admin account.' }, 401)
  }

  const token = await createToken(c.env, email)
  if (!token) return c.json({ error: 'Admin sign-in is not configured. Set the ADMIN_SESSION_SECRET secret first.' }, 503)

  setCookie(c, COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'Strict',
    path: '/',
    secure: new URL(c.req.url).protocol === 'https:',
    maxAge: SESSION_MINUTES * 60,
  })
  return c.json({ email })
})

app.post('/api/admin/logout', (c) => {
  if (!sameOrigin(c)) return c.json({ error: 'Blocked request.' }, 403)
  deleteCookie(c, COOKIE_NAME, { path: '/' })
  return c.json({ ok: true })
})

app.get('/api/admin/session', async (c) => {
  const email = await currentAdmin(c)
  if (!email) return unauthorised(c)
  return c.json({ email })
})

app.get('/api/admin/content', async (c) => {
  const email = await currentAdmin(c)
  if (!email) return unauthorised(c)
  if (!c.env.DB) return c.json({ error: 'Content storage is not connected yet.' }, 503)
  try {
    const { content, updatedAt } = await loadContent(c.env.DB)
    return c.json({ content, updatedAt })
  } catch {
    return c.json({ error: 'The content store did not answer. Please try again in a moment.' }, 503)
  }
})

app.put('/api/admin/content', async (c) => {
  if (!sameOrigin(c)) return c.json({ error: 'Blocked request.' }, 403)
  const email = await currentAdmin(c)
  if (!email) return unauthorised(c)
  if (!c.env.DB) return c.json({ error: 'Content storage is not connected yet.' }, 503)
  if (await overLimit(c, 'save', LIMITS.save)) return tooMany(c)

  const declared = Number(c.req.header('content-length') ?? '0')
  if (Number.isFinite(declared) && declared > MAX_JSON_BYTES) {
    return c.json({ error: 'That is too much content to save at once.' }, 413)
  }

  const body = (await c.req.json().catch(() => null)) as { content?: unknown } | null
  if (!body) return c.json({ error: 'That request was not valid JSON.' }, 400)

  const content = normalizeContent(body.content)
  const json = JSON.stringify(content)
  if (json.length > MAX_CONTENT_BYTES) return c.json({ error: 'That is too much content to save at once.' }, 413)
  if (content.members.some((member) => !member.name.trim())) {
    return c.json({ error: 'Every person needs a name before you can save.' }, 400)
  }

  const now = new Date().toISOString()
  try {
    await ensureSchema(c.env.DB)
    await c.env.DB
      .prepare(
        'INSERT INTO site_content (id, json, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at',
      )
      .bind('main', json, now)
      .run()
  } catch {
    return c.json({ error: 'The content store did not accept the save. Please try again.' }, 503)
  }

  forgetContentCache()
  return c.json({ ok: true, content, updatedAt: now })
})

/** Checks the first bytes of an upload so a renamed HTML or SVG file cannot be
 *  stored as an image and served back to a browser. */
function looksLikeImage(type: string, bytes: Uint8Array): boolean {
  const ascii = (start: number, length: number) => String.fromCharCode(...bytes.slice(start, start + length))
  if (type === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (type === 'image/png') return bytes[0] === 0x89 && ascii(1, 3) === 'PNG'
  if (type === 'image/webp') return ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP'
  if (type === 'image/avif') return ascii(4, 4) === 'ftyp'
  return false
}

app.post('/api/admin/upload', async (c) => {
  if (!sameOrigin(c)) return c.json({ error: 'Blocked request.' }, 403)
  const email = await currentAdmin(c)
  if (!email) return unauthorised(c)
  if (!c.env.FILES) return c.json({ error: 'Photo storage is not connected yet.' }, 503)
  if (await overLimit(c, 'upload', LIMITS.upload)) return tooMany(c)

  const declared = Number(c.req.header('content-length') ?? '0')
  if (Number.isFinite(declared) && declared > MAX_UPLOAD_BYTES + 64 * 1024) {
    return c.json({ error: 'That image is larger than 4 MB.' }, 413)
  }

  // A daily ceiling keeps one stolen session from filling the bucket.
  const dailyCap = Number(c.env.UPLOADS_PER_DAY) > 0 ? Number(c.env.UPLOADS_PER_DAY) : DEFAULT_DAILY_UPLOADS
  const day = new Date().toISOString().slice(0, 10)
  if (await overLimit(c, `upload-day:${day}`, { limit: dailyCap, windowMs: 86_400_000 }, false)) {
    return c.json({ error: 'The daily photo limit has been reached. Try again tomorrow.' }, 429)
  }

  const form = await c.req.formData().catch(() => null)
  const file = form?.get('file')
  if (!(file instanceof File)) return c.json({ error: 'Choose an image to upload.' }, 400)
  if (file.size === 0) return c.json({ error: 'That file is empty.' }, 400)
  if (file.size > MAX_UPLOAD_BYTES) return c.json({ error: 'That image is larger than 4 MB.' }, 413)

  const extension = IMAGE_TYPES[file.type]
  if (!extension) return c.json({ error: 'Photos must be JPEG, PNG, WebP or AVIF.' }, 415)

  const buffer = await file.arrayBuffer()
  if (!looksLikeImage(file.type, new Uint8Array(buffer.slice(0, 16)))) {
    return c.json({ error: 'That file is not really an image. Please choose a photo.' }, 415)
  }

  const key = `portraits/${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}.${extension}`
  await c.env.FILES.put(key, buffer, {
    httpMetadata: { contentType: file.type, cacheControl: 'public, max-age=31536000, immutable' },
  })
  return c.json({ url: `/api/media/${key}` })
})

app.get('/api/media/:key{.+}', async (c) => {
  if (!c.env.FILES) return c.json({ error: 'Not found' }, 404)
  const key = c.req.param('key')
  if (key.includes('..') || !key.startsWith('portraits/')) return c.json({ error: 'Not found' }, 404)
  const object = await c.env.FILES.get(key)
  if (!object) return c.json({ error: 'Not found' }, 404)
  return new Response(object.body, {
    headers: {
      'content-type': object.httpMetadata?.contentType ?? 'application/octet-stream',
      'cache-control': 'public, max-age=31536000, immutable',
      // Even if something slipped past the checks, it may not run as a page.
      'content-security-policy': "default-src 'none'; sandbox",
      etag: object.httpEtag,
    },
  })
})

app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404))
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw))

app.onError((error, c) => {
  // Log for the Worker dashboard, tell the visitor nothing about internals.
  console.error('worker error', error)
  if (new URL(c.req.url).pathname.startsWith('/api/')) {
    return c.json({ error: 'Something went wrong on our side. Please try again in a moment.' }, 500)
  }
  return c.text('Something went wrong. Please try again in a moment.', 500)
})

export default app
