# Nuvio DirectStream

A token-scoped [Nuvio](https://nuvio.app) addon that turns authorized direct media URLs into a
clean movie catalog. You paste a link on the config site; Nuvio lists it and plays it. Your media
stays on your storage — this app stores links and metadata, not bytes.

- **Framework:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS
- **Database:** Postgres (Supabase, Neon, or self-hosted) through a small repository layer
- **Tests:** Vitest — token auth, SSRF, redirects, header encryption, proxy ranges, addon integration
- **Deployable:** Vercel out of the box; any Node host works too

> Only add media you own or are authorized to access. DirectStream does not grant rights, bypass
> DRM, or defeat authentication. It is not affiliated with Nuvio or Stremio.

![DirectStream landing page](docs/screenshot-landing.png)

| My Library | Help &amp; diagnostics |
| --- | --- |
| ![My Library](docs/screenshot-library.png) | ![Help &amp; diagnostics](docs/screenshot-help.png) |

---

## Contents

- [What it does](#what-it-does)
- [Architecture](#architecture)
- [Quick start](#quick-start)
- [Install in Nuvio](#install-in-nuvio)
- [Environment variables](#environment-variables)
- [Deploy](#deploy)
- [Routes and protocol](#routes-and-protocol)
- [Playback modes](#playback-modes)
- [Security model](#security-model)
- [Tests](#tests)
- [Known limits](#known-limits)
- [Docs](#docs)
- [License](#license)

## What it does

1. **Create a private library.** The server mints a 32-byte token. Only its SHA-256 hash is stored
   in Postgres and only an `httpOnly` cookie is kept in your browser.
2. **Paste a direct media URL.** DirectStream inspects the origin (HEAD, with a tiny ranged GET only
   when needed), records an honest status, and optionally stores encrypted request headers.
3. **Install in Nuvio.** Add the token-scoped manifest URL once per device. Your saved links appear
   in the **Direct Links** catalog.

Six product screens ship in this repo, plus the public landing and configure pages:

| Screen | Path | Purpose |
| --- | --- | --- |
| Landing | `/` | Product overview, security model, honest limits |
| Configure | `/configure` | Create a library or sign in with an existing token |
| Home / Dashboard | `/dashboard` | Stats, quick add, recent links, install panel, empty/error/loading states |
| My Library | `/dashboard/library` | Search, status filter, sort by date or name, pagination |
| Add Direct Link | `/dashboard/links/new` | URL, display name, connection test, headers, playback mode |
| Link Details | `/dashboard/links/[id]` | Inspection facts, edit playback setup, inspect again, delete |
| Settings | `/dashboard/settings` | Install URL, health checks, rotate token, sign out |
| Help / Diagnostics | `/dashboard/help` | Deployment health, endpoint check, URL tester, status glossary |

The UI is mobile-first, has no horizontal overflow at 390px, and every control is wired to a real
API route. An axe-core audit at 1440px and 390px reports zero violations.

## Architecture

```
Browser (config site)
  │  httpOnly cookie / Bearer token
  ▼
Next.js API routes ──► Repository interface ──► Postgres
  │                         └───────────────► MemoryRepository (tests / dev preview)
  │
  ├── SSRF guard (DNS resolve → validate → pin, manual redirects, timeouts)
  ├── Inspector (HEAD, capped ranged GET, status classifier)
  └── AES-256-GCM header vault (AAD binds ciphertext to the link ID)

Nuvio ──► /<token>/manifest.json, catalog, meta, stream
             └── optional /<token>/play/<id> streaming proxy
```

- `src/lib/repository/interface.ts` is the only database contract; SQL lives in `postgres.ts`.
- `src/lib/addon/handlers.ts` authenticates the token path segment and builds addon responses.
- `src/lib/ssrf.ts` resolves DNS once, validates every address, and pins the connection lookup.
- `src/lib/crypto/headers.ts` encrypts header values; they are never returned by the config API.
- `migrations/0001_init.sql` is applied by `npm run db:migrate` with a `schema_migrations` ledger.

## Quick start

Requirements: Node **20.19+** (22 LTS recommended) and Postgres for persistence. You can preview the
UI without Postgres in development only.

```bash
npm install
npm run gen:key          # prints HEADERS_ENCRYPTION_KEY=...
cp .env.example .env     # Windows: copy .env.example .env
# edit .env: set DATABASE_URL and paste the generated key
npm run db:migrate
npm run dev
```

Open http://localhost:3000, create a library, and add a link.

### UI preview without a database

```bash
DEV_MEMORY_REPOSITORY=1 npm run dev
```

This is hard-disabled unless `NODE_ENV === "development"`. A production build without
`DATABASE_URL` renders normally but returns **503** from every data route with explicit diagnostics.
There is no silent in-memory fallback in production.

### Supabase

1. Create a project and copy the connection string (use the pooler URL for serverless hosts).
2. Set `DATABASE_URL` locally, run `npm run db:migrate` once.
3. Add the same `DATABASE_URL` and a generated `HEADERS_ENCRYPTION_KEY` to Vercel.
4. Redeploy. `/dashboard/settings` → **Deployment health** should show the database reachable.

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for Vercel and self-host details.

## Install in Nuvio

There is **no token-less `/manifest.json`.** Every library gets its own private generated URL; you do
not construct the token yourself:

```text
https://your-domain.com/<token>/manifest.json
```

`https://your-domain.com/` alone is not installable. Plain `/manifest.json` returns `404`, just like
an unknown or rotated token. The matching deep link is:

```text
nuvio://your-domain.com/<token>/manifest.json
```

It is **`nuvio://`, not `stremio://`.**

### Where to find your manifest URL

In a running DirectStream instance:

1. Open **`/configure`.**
2. Click **Create library**, or **Sign in** with your existing token.
3. Click **Open dashboard.**
4. On **`/dashboard`,** find the **Install in Nuvio** panel.
   - **Copy** inside the URL box copies the **manifest URL.**
   - **Open in Nuvio** opens the matching `nuvio://` deep link on the same device.
   - **Copy link** copies that `nuvio://` deep link.
5. The full URL is also shown in **`/dashboard/settings` → Install URL.**
6. **`/dashboard/help`** can check that your token routes, CORS, cache headers, and links respond.

### Add it in Nuvio

1. On a device with Nuvio installed, click **Open in Nuvio**, **or** in Nuvio go to
   **Settings → Addons → Add addon.**
2. Paste the full **`https://your-domain.com/<token>/manifest.json`** URL.
3. Save it.
4. Return to the home screen and open the **Direct Links** catalog.
5. Add videos at **`/dashboard/links/new`.**

### Add inside any Nuvio movie, series, or episode

With this addon installed, Nuvio also shows a **DirectStream → Add Direct Link** source on existing
movie, series, and episode pages. Select it, enter an authorized HTTP/HTTPS URL, and press **Play**.
Your URL is attached to that Nuvio title/episode and returned as a streaming source; it is not
downloaded in full, rehosted, or inserted into another addon. Add more URLs by selecting **Add Direct
Link** again. Return to Nuvio and press **Play** if Nuvio doesn’t start automatically.

### Release naming + TMDB artwork

Saved links are shown with **Title + Year only**: pasted/derived names containing year + quality,
codec, source, release-group, or file-extension noise are scraped down. With `TMDB_API_TOKEN` (TMDB
v4 read access token) or `TMDB_API_KEY` (TMDB v3 key), DirectStream looks up matching TMDB movie
metadata and stores **TMDB poster**, **logo**, backdrop, and release year URLs/values. It links to
`image.tmdb.org`; it does not rehost artwork. Without TMDB credentials, name cleanup still runs and
DirectStream uses its fallback artwork. **Existing links can recover/update cleaned titles + TMDB artwork
by pressing Inspect again on Link Details**; a previously generated poster is not treated as TMDB.
TMDB **Cast + Crew** are emitted for Nuvio `cast`, `director`, `writer`, `app_extras`, and `crew`,
including Director, Writer/Screenplay/Story, Producer, Editor, Composer, Cinematography, Art,
Costume, Sound, Stunt, Casting, and related credits when TMDB has them. Release tags including
**DS4k** (4K downscaled), **RM4K** (4K remaster in 1080p), HEVC/x265/H.265, 10-bit, 4K, BluRay,
WEB-DL, and similar noise are scraped from title names. Existing Nuvio per-title artwork cannot be
replaced when DirectStream is only supplying an additional stream.

### Nuvio’s Configure shortcut

If Nuvio shows a **Configure** action for DirectStream, click it. It opens:

```text
https://your-domain.com/<token>/configure
```

That token-scoped page has a **Paste a direct media URL** field and a **Play** button. Paste your
media URL, press **Play**, and DirectStream saves it to **Direct Links**, then returns you to Nuvio.
If Nuvio does not start playback automatically, press **Play** inside Nuvio. (The exact playback
handoff is listed as a real-device acceptance item; addon routing and Nuvio’s documented title
deep-link are wired.)

Keep the URL private. The `<token>` in it is your library key. Do not commit real install URLs to
this repo or post them publicly. If the URL leaks, use **`/dashboard/settings` → Rotate token**; the
old URL will stop working. Losing the token means creating a new library or rotating from a
signed-in device.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Production | Postgres connection string. Missing → 503, never memory fallback. |
| `HEADERS_ENCRYPTION_KEY` | For saved headers | 32 bytes as `base64:…`, 64 hex chars, or plain base64. Generate with `npm run gen:key`. |
| `APP_URL` | Recommended | Canonical public origin used in install/manifest URLs and cookie security. |
| `DATABASE_SSL` | Optional | `auto` (default), `require`, `disable`, `no-verify`. |
| `PROXY_TIMEOUT_MS` | Optional | Proxy upstream timeout, default `280000`. |
| `TMDB_API_TOKEN` | Optional | TMDB v4 read access token for Title+Year cleanup, poster, logo, and backdrop. |
| `TMDB_API_KEY` | Optional | TMDB v3 API key alternative to `TMDB_API_TOKEN`. |
| `CLOUDFLARE_STREAM_API_TOKEN` | Optional | Cloudflare token with **Stream Write/Edit** for background 1080p H.264 transcoding. |
| `CLOUDFLARE_ACCOUNT_ID` | Optional | Cloudflare account ID paired with the Stream token. |
| `BUNNY_STREAM_API_KEY` | Optional | Bunny Stream library API key. Preferred transcode provider when set. |
| `BUNNY_VIDEO_LIBRARY_ID` | Optional | Bunny Stream video library ID paired with the API key. |
| `BUNNY_CDN_HOSTNAME` | Optional | Bunny CDN hostname override; Bunny `playlistUrl` from the API is used by default. |
| `DEV_MEMORY_REPOSITORY` | Local only | `1` enables the in-memory repo in development; ignored everywhere else. |
| `TEST_DATABASE_URL` | Optional | Enables the Postgres repository contract test. |

`.env.example` contains the same list with notes.

## Deploy

### Vercel

1. Import the repository.
2. Add `DATABASE_URL`, `HEADERS_ENCRYPTION_KEY`, and `APP_URL` in **Project → Settings → Environment
   Variables**.
3. Run the migration once from your machine (or a one-off job):
   ```bash
   DATABASE_URL="postgresql://…" npm run db:migrate
   ```
4. Deploy. All addon/API routes use the Node.js runtime; the token catch-all allows up to 300s for
   proxy streaming.
5. Open `https://your-app.vercel.app/configure` and create the library.

**Proxy warning:** Vercel has response-size and duration limits. Direct playback (the default) never
touches those limits because the player fetches from your origin. The compatibility proxy streams
bytes through the function and can fail on very large files. Self-host or use direct mode if that
matters.

### Self-host

```bash
npm ci
npm run build
NODE_ENV=production npm run start
```

Put a TLS-terminating reverse proxy in front of it and set `APP_URL` to the public origin.

## Routes and protocol

Install URL (the token is the password):

```
https://your-host/<token>/manifest.json
```

Nuvio deep link: `nuvio://your-host/<token>/manifest.json`. Use the **Open in Nuvio** button, or
paste the manifest URL into Nuvio's addon screen. There is intentionally **no token-less manifest**;
`/manifest.json` returns the same 404 body as an unknown token.

| Addon route | Response |
| --- | --- |
| `/<token>/manifest.json` | Manifest with the `direct-links` movie catalog |
| `/<token>/catalog/movie/direct-links.json` | First 50 links |
| `/<token>/catalog/movie/direct-links/skip=50.json` | Pagination via the encoded `skip` segment |
| `/<token>/meta/movie/directstream:<linkId>.json` | Inspection details, no header values |
| `/<token>/stream/movie/directstream:<linkId>.json` | Direct URL, proxy URL, or opt-in `proxyHeaders` |
| `/<token>/play/<linkId>` | Optional compatibility proxy (Range-aware) |

Config API (cookie or `Authorization: Bearer <token>`):

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/api/libraries` | Create a library; returns the token once |
| `POST` | `/api/library/session` | Sign in with a token, set the cookie |
| `GET` | `/api/library` | Library identity and stats |
| `GET` | `/api/library/install` | Rehydrate install URL + deep link |
| `POST` | `/api/library/rotate` | Rotate the token, return the new one once |
| `POST` | `/api/library/logout` | Clear the cookie |
| `GET/POST` | `/api/links` | List (paginated/search/filter/sort), add a link, or reuse an existing normalized URL with `reuseExisting: true` (`200` + `reused: true`) |
| `GET/PATCH/DELETE` | `/api/links/[id]` | Read, update, delete |
| `POST` | `/api/links/[id]/inspect` | Re-inspect an existing link |
| `POST` | `/api/test-link` | Inspect without saving |
| `GET` | `/api/health` | Database, encryption key, runtime, diagnostics |

Unknown and missing tokens, unknown routes, and `/manifest.json` all return exactly
`{"error":"not_found"}` with status 404. Token-scoped responses send
`Referrer-Policy: no-referrer`, `Cache-Control: private, no-store`, and CORS headers including
`OPTIONS`.

See [docs/PROTOCOL-NOTES.md](docs/PROTOCOL-NOTES.md) for manifest/stream samples and the Nuvio
behavior this implementation relies on.

## Playback modes

| Mode | What happens | When to use |
| --- | --- | --- |
| **Direct** | Nuvio opens the original URL. No bytes pass through this app. | Public URLs without required headers. Default. |
| **Compatibility proxy** | This deployment fetches the origin, decrypts saved headers, forwards Range requests, and strips unsafe response headers. | The origin needs auth headers and the player cannot send them. |
| **Send headers to player** | The stream response includes `behaviorHints.proxyHeaders.request`. | The player supports proxy headers and the origin requires them. |
| **Inspect only** | The link is stored and testable but never plays. | Staging links or keeping a record without exposing them. |

Headers with neither proxy nor player-header mode are labeled **Needs proxy** instead of pretending
they will work.

### DirectStream Movi (external high bitrate player)

Unless a saved link is **Inspect only**, Nuvio also receives a separate **DirectStream Movi** source.
Choosing it opens a token-scoped web page at `/[token]/movi/[id]` containing
[Movi-player](https://github.com/mrujjwalg/movi-player) `0.4.1`. The original Nuvio stream is
preserved. Movi is an external browser player; Nuvio’s `externalUrl` handoff does **not** replace its
in-app renderer or guarantee high bitrate support on every device.

Movi streams from `/[token]/movi-play/[id]`, not from an exposed origin URL. This endpoint uses the
existing saved source, encrypted headers, SSRF checks, `Range` / `206`, `Content-Range`, CORS, cache,
and token checks. It does **not** require Compatibility proxy mode and never sends saved header values
to the browser. Source playback is original quality; nothing is re-encoded or transcoded.

The embedded player uses `renderer="canvas"`, `controls`, `playsinline`, and `buffersize="32"`. Actual
playback still requires sufficient network speed plus browser/device support for the source’s video
codec, container, audio, bit depth, HDR, and resolution. In particular, x265/HEVC, DS4k, RM4k, AV1,
Dolby Vision, 4K, and very high bitrate sources are not universally supported. Movi’s `buffersize`
setting limits its sliding-window target, but Movi itself can read ahead or fully cache files when
allowed; it is not a separate DirectStream no-full-download guarantee. No VPS is required for this
integration; a VPS/CDN would only be needed separately for source delivery, proxying, or transcoding.

When Bunny Stream (`BUNNY_STREAM_API_KEY` + `BUNNY_VIDEO_LIBRARY_ID`, preferred) or Cloudflare Stream
env vars are configured, eligible public links are also copied to that provider in the background.
Once ready, Nuvio shows an additional **DirectStream Transcode** source (1080p H.264/AAC HLS ladder)
beside the original. The provider ingests the source server-side; playback still streams. Links
requiring saved headers are skipped so saved header values are never forwarded to a third party.
For Bunny direct playlist playback in native apps, disable Token Authentication / Block Direct URL
File Access in the Bunny library Security settings if playlists return 403.

## Security model

- 32-byte URL-safe token; only SHA-256 hex is stored; comparison is constant-time.
- Token never appears in a query string. Config auth uses an `httpOnly`, `SameSite=Lax` cookie (with
  `Secure` on HTTPS) or an `Authorization: Bearer` header.
- Identical 404 for missing tokens, wrong tokens, unknown routes, and the token-less manifest.
- Rate limiting for auth attempts and the proxy, backed by the `rate_limits` table.
- SSRF guard on every hop:
  - Node runtime; DNS resolved and every address validated before connecting.
  - The validated address is pinned through undici's `connect.lookup`, preventing DNS rebinding.
  - Private, loopback, link-local, CGNAT, multicast, reserved, and cloud-metadata ranges blocked.
  - Decimal/octal/hex IPv4 forms rejected.
  - Redirects followed manually (max 5), re-validated each time; HTTPS → HTTP downgrade blocked.
  - Timeouts and capped inspection reads.
  - The test-only origin allowlist requires `NODE_ENV === "test"` and cannot be enabled in
    production.
- Saved headers encrypted with AES-256-GCM. The link ID is additional authenticated data, so
  ciphertext cannot be swapped between rows. Header values are never returned by the config API,
  logs, errors, catalog, meta, or stream responses unless **Send headers to player** is explicitly
  enabled for that link.

## Tests

```bash
npm run lint
npm test
npm run build
```

The suite covers:

- Token format, hashing, constant-time compare, rotation, missing/wrong tokens, 404 parity
- AES-256-GCM round-trip, tamper detection, AAD binding, wrong key, stored-header non-leakage
- SSRF: blocked IPv4/IPv6 ranges, IPv4-mapped IPv6, decimal/octal/hex forms, DNS rebinding, pinned
  lookup, redirect-to-private, test allowlist impossible in production
- Inspection: statuses, redirects, capped reads, log redaction
- Proxy: Range → 206, `Content-Range`, HEAD, allow-listed response headers, cookie/auth-header
  stripping, rate limit
- Integration: add → catalog → meta → stream, pagination, rotation, CORS/OPTIONS
- Movi: original stream preservation, token-scoped `externalUrl`, matching-token auth, Inspect only
  exclusion
- Source selection: full title, `Not reported` audio/subtitle details, unverified release-tag language
  hints with country-flag badges, ordered series/playlist episodes and episode source routing
- Premium quality: glowing badges for recognized resolution, codec, HDR, release, audio, `DS4k`,
  `RM4k`, `2160p`, `1080p`, `720p`, `4K`, `8K`, `BluRay`, `WEB-DL`, `WEBRip`, `DDP5.1`, `MULTi`,
  and other source tags; generated badges can be rebuilt with `npm run assets:quality`

Current result: **15 test files, 126 passed, 1 skipped** without a database. With `TEST_DATABASE_URL`
set, the Postgres contract test runs too. GitHub Actions always supplies that URL, so CI never skips it.

### Continuous integration

GitHub Actions runs `npm ci`, `npm run lint`, the migration, `npm test`, and `npm run build` on every
push to `main` and every pull request. A PostgreSQL 19 service container is attached, so the Postgres
repository contract test and migration run on every build instead of being skipped. The workflow
lives at [`.github/workflows/ci.yml`](.github/workflows/ci.yml); [`docs/ci.yml`](docs/ci.yml) keeps an
identical copy for reference.

## Known limits

- The inspector reads HTTP headers and a tiny byte range; it does not inspect codecs, audio tracks,
  subtitles, or DRM.
- Signed URLs expire. Re-test and replace them when the origin starts returning 404/410.
- The compatibility proxy is subject to hosting bandwidth and duration limits.
- HLS/DASH manifests are classified honestly but not rewritten or fully validated.
- The addon supplies the original stream URL (or the optional range-streaming proxy). With Bunny or
  Cloudflare Stream configured, a ready transcoded HLS source is added, but x265/HEVC 10-bit,
  4K/HDR/Dolby Vision, AV1, and unusual audio/containers can still depend on the Nuvio player engine,
  device hardware/OS decoders, display, and source compatibility. Transcoding incurs provider
  storage/delivery charges and copies ingest at the provider.
- Real-device Nuvio playback and real large-file proxying are listed as manual acceptance items in
  [docs/MANUAL-ACCEPTANCE.md](docs/MANUAL-ACCEPTANCE.md).

## Docs

- [Protocol notes](docs/PROTOCOL-NOTES.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)
- [Manual acceptance](docs/MANUAL-ACCEPTANCE.md)
- [Security policy](SECURITY.md)

## License

MIT © 2026 invinsiblesri. See [LICENSE](LICENSE).
