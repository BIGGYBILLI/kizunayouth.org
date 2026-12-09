# Kizuna Youth Project

The website for 絆 Kizuna Youth Project — a student-led consultancy guiding
students in India, the Philippines and Bangladesh toward Japanese universities.

The home page is one long editorial page in washi cream, moss green and
vermilion:

- **Hero** — the promise of the project in a quiet proof panel: three countries,
  twenty volunteers worldwide, two partner schools, and the Sakura Quest 2026
  interpretation work. It links straight to the workshop page.
- **Services** (`services/`) — the seven one-to-one student services, the visa
  refund promise and how to get started.
- **Workshop** (`workshop/`) — the free school workshop proposal, the work so
  far, and an interactive request form that writes the email for the school.
- **Story** (`#story`) — the meaning of 絆, the belief behind the project and
  four short notes on how the first school workshops grew into three countries.
- **Guidance** (`#guidance`) — the three things Kizuna does, then a five-step
  application process on a dark moss panel.
- **Team** (`#team`) — three portrait cards. Selecting one opens an accessible
  profile dialog (Esc, backdrop click, focus returned on close).
- **FAQ** (`#faq`) — an accordion of the questions students and schools ask.
- **Contact** (`#contact`) — email, Instagram and footer.
- **Privacy** (`privacy/`) and **Cookie policy** (`cookies/`) — what the site
  actually collects (very little), what the single admin cookie does, and how to
  ask us to correct or delete anything. Both are linked from every footer; the
  copy lives in `src/lib/legal.ts` and the layout in `src/pages/Legal.tsx`.

## Run it

```sh
bun install
bun run dev        # http://localhost:5305 (Vite + the Worker in workerd)
bun run build      # dist/client (assets) + dist/creative_agency/index.js (Worker)
bun run typecheck
```

The folder name contains a space, so `scripts/postbuild.mjs` resolves `dist`
with `fileURLToPath` rather than a raw URL path.

## Live site

The Worker serves the whole site: <https://creative-agency.kizunayouth.workers.dev>.
The public pages live at `/`, `/guidance/`, `/team/`, `/services/`, `/workshop/`,
`/privacy/` and `/cookies/`, and every one of them answers 200 — the single-page
fallback is a real 200, not a 404 with an app shell. The editor is at a private
path on the same origin, so a signed-in session and the content API share
cookies. That path is not written in this repository: the owner keeps it in
`.admin-path.local`, which git ignores.

GitHub Pages is retired and `.github/workflows/pages.yml` is gone. The old
`biggybilli.github.io/kizunayouth.org` copy keeps answering until it is unpublished
in the repository's Settings → Pages, but it is a plain file host: deep links come
back 404 and nothing there can sign in. Unpublish it so there is one address.

## Deploy the Worker

Everything here is one-time setup except the last command.

1. **Sign in.** `bunx wrangler login`, or export `CLOUDFLARE_API_TOKEN` on a machine
   with no browser. Check with `bunx wrangler whoami`.
2. **Bindings.** `wrangler.jsonc` already declares them, but they have to exist in
   the account you deploy into:

   | Binding | Type | Name |
   | --- | --- | --- |
   | `DB` | D1 | `kizuna-content` (`f143fae0-7307-4f23-8f89-1a10749cd497`) |
   | `FILES` | R2 | `kizuna-media` |
   | `ASSETS` | static client | `dist/client` |

   For a fresh account run `bunx wrangler d1 create kizuna-content` and
   `bunx wrangler r2 bucket create kizuna-media`, then paste the D1
   `database_id` into `wrangler.jsonc`. There is no migration to run: the Worker
   creates `site_content` and `rate_limits` itself on first use.
3. **Secrets.** These are never committed. `wrangler secret put` prompts for the
   value, so it stays out of shell history and out of this repo.

   ```sh
   bunx wrangler secret put ADMIN_EMAIL           # the owner's address
   bunx wrangler secret put ADMIN_PASSWORD        # the editor password
   bunx wrangler secret put ADMIN_SESSION_SECRET  # openssl rand -hex 32
   ```

   `ADMIN_SESSION_SECRET` is optional, but without it cookies are signed with
   `ADMIN_PASSWORD`, so changing the password signs the owner out. Optional plain
   variable: `UPLOADS_PER_DAY` (default 40).
4. **Deploy.** `bun run deploy` — builds the client and the Worker, then runs
   `wrangler deploy`.

The Worker serves on `https://creative-agency.<subdomain>.workers.dev`, and the
editor lives at its private path on that host. No custom domain is
attached yet: to use `kizunayouth.org`, add the zone to the Cloudflare account and
give the Worker a custom domain (or a route) in `wrangler.jsonc`, then deploy
again.

## Edit it

- **`src/data.ts` holds every string, link and team entry.** Start there.
- **`src/pages/Home.tsx`** has the sections in order.
- **`src/lib/router.ts`** maps the path (`/`, `/services/`, `/workshop/`) to a
  page. There is no router library: `App.tsx` picks the page and sets the title.
- **`src/pages/Services.tsx`** and **`src/pages/Workshop.tsx`** are the two inner
  pages; `src/components/Page.tsx` holds their shared CTA band and footer.
- **`src/components/Team.tsx`** holds the portrait cards and the profile dialog.
- **Team photos** live in `public/images/team/`. They are 3:4 crops of the
  named originals in `Icons/`; re-crop from there if the photos change.
- **`src/components/Chrome.tsx`** has `Reveal`, `Seal`, `Stamp`, `Eyebrow` and
  `ArrowLink`.
- **Tokens** are in `src/styles.css`: washi/paper, ink, moss, vermilion, blush
  and night colours; Instrument Serif for display, Inter Tight for text,
  Shippori Mincho for Japanese. The paper grain is a CSS overlay.
- **Team bios:** only the founder has a full profile today. The other two cards
  show their poster facts and a "profile coming soon" note — add `bio` text in
  `TEAM.members` when it arrives.
- **`src/worker/index.ts`** serves the content API, the uploaded portraits and
  the admin routes, then falls through to the assets.

## Admin

The editor is at a private path that this repository does not name.
`src/lib/adminPath.ts` holds only a short hash of it, so neither the source nor
the published JavaScript spells the door out; the owner keeps the address in
`.admin-path.local`, which git ignores. It edits the people (photos, names,
English and Japanese titles, tags, descriptions and quotes), the FAQ and the
contact links. Sign-in is limited to the address in `ADMIN_EMAIL` plus the
password in `ADMIN_PASSWORD`.

`/admin` deliberately does nothing: it renders the ordinary site like any other
unknown path, so a stranger who guesses it sees nothing unusual. Only on the
real path does the browser fetch the editor code at all (it is a lazy chunk in
`src/main.tsx`).

- **To move the door:** pick a new path, run `bun run admin:hash <new-path>` and
  paste the number into `ADMIN_PATH_HASH` in `src/lib/adminPath.ts`, then rebuild
  and deploy. The client and the Worker both read that one value.
- **Keep it honest:** this hides the entrance, it is not the lock. The password,
  the 401 on every admin API route, the rate limit and the signed session cookie
  are what actually protect the content.
- **Never commit the address itself.** No password, email address or editor path
  belongs in a tracked file. `.admin-path.local` and `.dev.vars` are ignored;
  `scripts/postbuild.mjs` stops the build if an assignment or a key reaches the
  output.

- Locally the password lives in `.dev.vars`, which is git-ignored. In production
  set it as a secret instead: `wrangler secret put ADMIN_PASSWORD`.
- Content is stored in the D1 database bound as `DB`; uploaded portraits go to
  the R2 bucket bound as `FILES`. Without those bindings the site renders the
  content it ships with and the admin cannot save.
- Change `ADMIN_EMAIL` to point the admin at a different address.
- Session cookies are signed with `ADMIN_SESSION_SECRET`, which falls back to
  `ADMIN_PASSWORD`. There is no built-in default secret: sign-in returns 503
  rather than issue a cookie anyone could forge.
- The page stays out of search: nothing links to it, the Worker sends `noindex`
  on the editor path, and it is not listed in `public/robots.txt` (naming a secret
  path there would publish it). Every API behind it answers 401 without the
  session cookie, and those answers are `no-store`. The editor's HTML is the same
  static shell the public homepage uses, and Cloudflare's asset layer stamps its
  own `max-age=0, must-revalidate` on it, so it can be stored but never reused
  without revalidation; the shell carries no content or session data.

## Safety, limits and caching

Everything that can be limited is, and the limits live in `src/worker/index.ts`.

- **Rate limits.** Sign-in allows 5 attempts per 15 minutes per IP, content saves
  30 per 10 minutes, uploads 15 per hour plus a daily ceiling
  (`UPLOADS_PER_DAY`, default 40). Counters are stored in D1 so they hold across
  Workers isolates, and fall back to a per-isolate counter if D1 is not bound. A
  blocked caller gets `429` with `retry-after`.
- **Upload limits.** 4 MB per photo, JPEG/PNG/WebP/AVIF only, verified from the
  file's first bytes so a renamed page cannot be stored as an image. The admin
  page downscales to 1400 px and re-encodes to WebP at quality 0.82 before
  uploading, which usually cuts a phone photo by 60–90%.
- **Caching.** `/api/content` is cached in the isolate for 30 seconds and sent
  with an ETag plus `stale-while-revalidate`, so repeat views never touch D1;
  saving drops the cache immediately. Portraits are cached as immutable.
- **Query shape.** The schema is created once per isolate, a read is one
  `SELECT`, and the seed write happens only when the row is missing.
- **Errors and timeouts.** All browser calls go through `src/lib/api.ts`, which
  aborts after 12 seconds (60 for uploads) and turns failures into sentences a
  person can act on. The Worker logs the real error and returns a generic `500`,
  and the admin separates "session expired" from "server unreachable" with a
  retry button.
- **Headers.** `nosniff`, `DENY` framing, a referrer policy and a permissions
  policy on every response; `no-store` and `noindex` on the admin API (the editor
  HTML gets `noindex`, plus the asset layer's `must-revalidate`); uploaded media
  served with `default-src 'none'; sandbox`.
- **Secrets.** `.dev.vars` and `.env*` are git-ignored, the build strips env
  files from `dist`, and `scripts/postbuild.mjs` fails the build if an API key,
  token, private key or env assignment ever reaches the output. No third-party
  API is called from this project, so there is no metered spend to cap — the only
  running costs are Cloudflare's Worker/D1/R2 usage, which the rate limits and
  the daily upload ceiling bound.
