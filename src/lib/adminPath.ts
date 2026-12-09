/**
 * The editor's address. It is deliberately not `/admin`: that path renders the
 * ordinary site, so a stranger who guesses it sees a normal page.
 *
 * The address itself is not written here — only a short hash of it — so neither
 * this file nor the published JavaScript spells the door out. The owner keeps
 * the address in `.admin-path.local`, which git ignores. To move the door, run
 * `bun run admin:hash <new-path>` and paste the number below.
 *
 * This is a door, not a lock. The client bundle is public, so hiding the path
 * only keeps casual visitors away; the real protection is the server session —
 * every admin API route answers 401 without it.
 */
export const ADMIN_PATH_HASH = '9b11b92f'

/** FNV-1a, 32 bits: short, fast and enough to recognise one path. */
function hashPath(value: string): string {
  let hash = 0x811c9dc5
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

/**
 * True for the editor path, with or without a trailing slash and under any
 * deployment base (`/` locally, a sub-path elsewhere).
 */
export function isAdminPath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '')
  const segment = clean.slice(clean.lastIndexOf('/') + 1)
  return segment.length > 0 && hashPath(segment) === ADMIN_PATH_HASH
}
