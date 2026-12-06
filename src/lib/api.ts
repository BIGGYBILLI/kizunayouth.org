// One place for talking to the Worker: it adds a timeout to every request so a
// hung connection can never leave a button spinning forever, and it turns every
// failure into a sentence a person can act on.

export type ApiResult<T = unknown> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: string; fieldErrors?: Record<string, string> }

const DEFAULT_TIMEOUT_MS = 12_000

export type RequestOptions = {
  method?: string
  body?: BodyInit | null
  headers?: Record<string, string>
  timeoutMs?: number
}

function failureText(status: number, json: Record<string, unknown>): string {
  if (typeof json.error === 'string' && json.error.trim()) return json.error
  if (status === 401) return 'Please sign in again to continue.'
  if (status === 403) return 'This browser was not allowed to send that request.'
  if (status === 404) return 'That was not found. Refresh the page and try again.'
  if (status === 413) return 'That is too large to send. Please choose something smaller.'
  if (status === 415) return 'That file type is not supported.'
  if (status === 429) return 'Too many requests in a short time. Please wait a moment and try again.'
  if (status === 503) return 'This part of the site is not connected yet.'
  if (status >= 500) return 'Something went wrong on our side. Please try again in a moment.'
  return 'Something went wrong. Please try again.'
}

export async function requestJson<T = unknown>(url: string, options: RequestOptions = {}): Promise<ApiResult<T>> {
  const { method = 'GET', body, headers = {}, timeoutMs = DEFAULT_TIMEOUT_MS } = options
  const controller = new AbortController()
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs)

  try {
    const res = await fetch(url, {
      method,
      body,
      headers: { accept: 'application/json', ...headers },
      credentials: 'same-origin',
      signal: controller.signal,
    })

    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: failureText(res.status, json),
        fieldErrors: (json.fieldErrors as Record<string, string>) ?? undefined,
      }
    }

    return { ok: true, status: res.status, data: json as T }
  } catch (error) {
    const aborted = error instanceof Error && error.name === 'AbortError'
    return {
      ok: false,
      status: 0,
      error: aborted
        ? 'The server took too long to answer. Check your connection and try again.'
        : 'We could not reach the server. Check your connection and try again.',
    }
  } finally {
    globalThis.clearTimeout(timer)
  }
}

export function postJson<T = unknown>(url: string, body: unknown): Promise<ApiResult<T>> {
  return requestJson<T>(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export function putJson<T = unknown>(url: string, body: unknown): Promise<ApiResult<T>> {
  return requestJson<T>(url, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

/** Uploads get a longer budget: a big image on a slow connection is normal. */
export function uploadFile<T = unknown>(url: string, file: Blob): Promise<ApiResult<T>> {
  const body = new FormData()
  body.append('file', file, file instanceof File ? file.name : 'photo.webp')
  return requestJson<T>(url, { method: 'POST', body, timeoutMs: 60_000 })
}
