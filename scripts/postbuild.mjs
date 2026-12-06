// Cleans the build output the Sites uploader refuses (hidden files, source
// maps), strips the `//# sourceMappingURL=` line a deleted map leaves behind —
// without that, `wrangler deploy` rejects the bundle for pointing at a missing
// file — and then refuses to finish if anything that looks like a secret is
// about to be published. Runs after every `vite build`.
import { readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const DIST = fileURLToPath(new URL('../dist', import.meta.url))

const SOURCE_MAP_REFERENCE = /\n?\/\/# sourceMappingURL=.*\s*$/

function stripReference(mapPath) {
  const jsPath = mapPath.replace(/\.map$/, '')
  try {
    if (!statSync(jsPath).isFile()) return
    const source = readFileSync(jsPath, 'utf8')
    const stripped = source.replace(SOURCE_MAP_REFERENCE, '')
    if (stripped !== source) writeFileSync(jsPath, stripped)
  } catch {
    // The map had no matching script; nothing to strip.
  }
}

const TEXT_EXTENSIONS = new Set(['.js', '.mjs', '.cjs', '.css', '.html', '.json', '.txt', '.xml', '.svg', '.webmanifest'])

// Values that must never reach a published artifact. The variable *names* are
// fine (the Worker reads `env.ADMIN_PASSWORD`); an assignment or a live key is
// not.
const SECRET_PATTERNS = [
  { name: 'an API key', test: /\bsk-[A-Za-z0-9_-]{20,}/ },
  { name: 'a Google API key', test: /\bAIza[0-9A-Za-z_-]{30,}/ },
  { name: 'a GitHub token', test: /\b(ghp|gho|ghs|ghu)_[A-Za-z0-9]{20,}/ },
  { name: 'a Cloudflare token', test: /\bBearer\s+[A-Za-z0-9_-]{30,}/ },
  { name: 'a private key', test: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'an env assignment', test: /\b(ADMIN_PASSWORD|ADMIN_SESSION_SECRET|OPENAI_API_KEY)\s*=\s*\S/ },
]

function clean(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (name.startsWith('.') || name.endsWith('.map')) {
      rmSync(path, { recursive: true, force: true })
      if (name.endsWith('.map')) stripReference(path)
      continue
    }
    if (statSync(path).isDirectory()) clean(path)
  }
}

function walk(dir, visit) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path, visit)
    else visit(path, name)
  }
}

clean(DIST)

const problems = []

walk(DIST, (path, name) => {
  if (/^(\.env|\.dev\.vars)/.test(name)) {
    problems.push(`${path} is an environment file`)
    return
  }
  const dot = name.lastIndexOf('.')
  if (dot === -1 || !TEXT_EXTENSIONS.has(name.slice(dot))) return
  const text = readFileSync(path, 'utf8')
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.test.test(text)) problems.push(`${path} contains ${pattern.name}`)
  }
})

if (problems.length) {
  console.error('Refusing to publish: the build output contains something secret.\n' + problems.map((line) => `  - ${line}`).join('\n'))
  process.exit(1)
}
