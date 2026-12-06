/**
 * The editor's address. It is deliberately not `/admin`: that path renders the
 * ordinary site, so a stranger who guesses it sees a normal page. Change this
 * one string to move the door, then rebuild the client and the Worker.
 *
 * This is a door, not a lock. The client bundle is public, so hiding the path
 * only keeps casual visitors away; the real protection is the server session —
 * every admin API route answers 401 without it.
 */
export const ADMIN_SEGMENT = 'kizuna-studio-8f2c4b'

/**
 * True for the editor path, with or without a trailing slash and under any
 * deployment base (`/` locally, `/<repo>/` on GitHub Pages).
 */
export function isAdminPath(pathname: string): boolean {
  return pathname
    .toLowerCase()
    .replace(/\/+$/, '')
    .endsWith(`/${ADMIN_SEGMENT}`)
}
