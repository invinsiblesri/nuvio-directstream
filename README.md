<a id="top"></a>

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://capsule-render.vercel.app/api?type=venom&color=0:0f0c29%2C50:302b63%2C100:24243e&height=260&section=header&text=Nuvio%20DirectStream&fontSize=62&fontColor=ffffff&animation=twinkling&fontAlignY=40&desc=Authorized%20Original-Quality%20Streaming%20%E2%80%A2%20Movie%20%2B%20Series&descAlignY=62&descSize=20&stroke=8a7cff&strokeWidth=1">
  <img src="https://capsule-render.vercel.app/api?type=venom&color=0:36d1dc,100:5b86e5&height=260&section=header&text=Nuvio%20DirectStream&fontSize=62&fontColor=ffffff&animation=twinkling&fontAlignY=40&desc=Authorized%20Original-Quality%20Streaming%20%E2%80%A2%20Movie%20%2B%20Series&descAlignY=62&descSize=20" width="100%" alt="Nuvio DirectStream"/>
</picture>

<img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=700&size=24&duration=2600&pause=700&color=8A7CFF&center=true&vCenter=true&multiline=false&repeat=true&width=760&height=50&lines=Paste+URL+%E2%86%92+Play+%E2%86%92+Watch;Movie+%E2%80%A2+Series+%E2%80%A2+Episodes;Original+Streams+%E2%80%A2+No+Rehosting;DirectStream+ZIP+%E2%80%A2+ZIP64+%E2%80%A2+Per-Episode;TMDB+Poster+%E2%80%A2+Logo+%E2%80%A2+Cast+%2B+Crew;70+Glowing+Release-Tag+Badges" alt="Typing animation"/>

<p>
  <img src="https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white"/>
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=0b1728"/>
  <img src="https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white"/>
  <img src="https://img.shields.io/badge/Postgres-Required-4169E1?style=for-the-badge&logo=postgresql&logoColor=white"/>
  <img src="https://img.shields.io/badge/Nuvio-nuvio%3A%2F%2F-7C5CFF?style=for-the-badge"/>
</p>
<p>
  <img src="https://img.shields.io/badge/Deploy-Vercel%20%7C%20Node-0A0A0A?style=flat-square&logo=vercel&logoColor=white"/>
  <img src="https://img.shields.io/badge/Playback-Original%20Only-22C55E?style=flat-square"/>
  <img src="https://img.shields.io/badge/ZIP-Stored%20%2B%20DEFLATE%20ZIP64-8A7CFF?style=flat-square"/>
  <img src="https://img.shields.io/badge/CI%2FCD-GitHub%20Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white"/>
  <img src="https://img.shields.io/badge/License-MIT-22C55E?style=flat-square"/>
  <img src="https://img.shields.io/badge/Maintained-Yes-22C55E?style=flat-square"/>
</p>

<h3>🎬 Private token-scoped Nuvio addon for authorized media.</h3>
<p><i>Movie + series · full title + year · artwork · release tags · progressive ranges · individual ZIP episodes.</i></p>

<p>
  <a href="#-quick-start"><b>Quick Start</b></a> ·
  <a href="#-features"><b>Features</b></a> ·
  <a href="#-how-it-works"><b>How It Works</b></a> ·
  <a href="#-installation"><b>Install</b></a> ·
  <a href="#-configuration"><b>Config</b></a> ·
  <a href="#-routes--protocol"><b>Routes</b></a> ·
  <a href="#-deployment"><b>Deploy</b></a> ·
  <a href="#-troubleshooting"><b>FAQ</b></a>
</p>

</div>

<img src="https://raw.githubusercontent.com/andreasbm/readme/master/assets/lines/rainbow.png" width="100%"/>

> [!IMPORTANT]
> Add **only media you own or are explicitly authorized to access**. DirectStream doesn’t grant
> rights, bypass DRM/authentication, rehost media, transcode, or convert separate audio/video.
> It isn’t affiliated with Nuvio or Stremio. Original playback compatibility depends on Nuvio,
> device decoders, source quality, network, and container/codec support.

---

## <img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Travel%20and%20places/Rocket.png" width="32"/> Quick Start

Requirements: **Node 20.19+** (22 LTS recommended), **Postgres**, and a stable 32-byte
`HEADERS_ENCRYPTION_KEY`.

```bash
git clone https://github.com/paatrickjaane/nuvio-directstream.git
cd nuvio-directstream

npm ci
npm run gen:key          # prints HEADERS_ENCRYPTION_KEY=...
cp .env.example .env     # Windows: copy .env.example .env
# Set DATABASE_URL, paste the generated key, set APP_URL
npm run db:migrate
npm run dev
```

Open `http://localhost:3000`, create a private library, and paste an HTTP/HTTPS URL.

> [!TIP]
> After installing in Nuvio, use **Add & Play** or **DirectStream → Add Direct Link**. `.zip` packs
> with supported individual episodes open **DirectStream ZIP**. Choose an episode; no full pack is
> downloaded. Press **Inspect** to recheck an existing source or retrieve TMDB metadata.

<div align="right"><a href="#top">⬆ back to top</a></div>

## <img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Gem%20Stone.png" width="32"/> Features

<table>
<tr>
<td width="33%" valign="top">

<img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Inbox%20Tray.png" width="40"/>

### Library + Input
- Private token-scoped libraries
- Movie + series + per-episode sources
- **Direct Links**
- **DirectStream Playlist**
- **Add Direct Link** per title + episode
- **Add & Play** Vercel form
- **Dashboard** search, filter, sort, pagination
- **Inspect**, update, delete, reuse, rotate token
- Encrypted saved request headers
- Six mobile-first product screens

</td>
<td width="33%" valign="top">

<img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Film%20Projector.png" width="40"/>

### Original Playback
- **DirectStream** original source
- **DirectStream Proxy** byte-range proxy
- `GET`, `HEAD`, `Range`, `206`, `416`
- `Content-Range`, `Content-Length`
- `Accept-Ranges`, `Content-Type`, `Content-Disposition`
- `Cache-Control: private, no-store`
- No transcode / remux / rendition / rehosting
- No `DirectStream Movi`
- No `DirectStream Transcode`
- No app-side full-file buffering claim

</td>
<td width="33%" valign="top">

<img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Optical%20Disk.png" width="40"/>

### DirectStream ZIP
- **Standard ZIP + single-disk ZIP64**
- Packs + per-episode output >4 GiB when safe
- **Stored (`method=0`)**
- **DEFLATE (`method=8`)**
- Individually complete video episodes
- Season / episode discovery
- Season 1 Episodes 1–N examples
- Per-episode title, artwork, source, ranges
- No full-pack read or extraction
- No other episode inflation
- No nested `.zip`, `.rar`, `.7z`
- No separate audio/video merge
- No `fileIdx` / `fileMustInclude`

</td>
</tr>
<tr>
<td width="33%" valign="top">

<img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Sparkles.png" width="40"/>

### Names + 70 Glowing Badges
- Full **Title + Year**
- Cleaned release names
- `DirectStream` + `DirectStream Proxy`
- `DirectStream Playlist`
- `DirectStream ZIP`
- Resolution + aspect + frame tags
- Codec + 10-bit + HDR + AV1 + HEVC + x265 + H.265
- `4K`, `2160p`, `1080p`, `720p`, `480p`
- `DS4k` — 4K downscaled
- `RM4k` — 4K remaster in 1080p
- `BluRay`, `WEB-DL`, `WEBRip`
- `DDP5.1`, `AAC`, `DTS`, `TrueHD`, `Atmos`
- `MULTi`, `Dual Audio`, multi-subtitle hints
- `DS4k`, `RM4k`, case variants + separator variants when explicitly present
- Source-name hints marked **unverified**
- `Not reported` / `Included; languages not reported`
- Badge image: `/brand/badges/<slug>-glow.png`
- Rebuild with `npm run assets:quality`

</td>
<td width="33%" valign="top">

<img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Card%20File%20Box.png" width="40"/>

### TMDB Artwork + Credits
- Movie + **TV series** lookup
- Cleaned release-title query
- Poster + backdrop + logo
- Release year + release info
- **Cast + Crew**
- `cast`, `director`, `writer`
- `app_extras.cast`, `directors`, `writers`, `crew`
- Saved artwork takes priority
- TMDB `image.tmdb.org`, no rehosting
- Generated per-title SVG logo fallback
- Generated poster/background fallback
- Honest `Not reported` when metadata isn’t available
- Existing title artwork supplied by other addons isn’t replaced

</td>
<td width="33%" valign="top">

<img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Shield.png" width="40"/>

### Security + Reliability
- SHA-256 token storage; raw token shown once
- Constant-time token comparison
- `nuvio://`, **not `stremio://`**
- No token-less manifest
- No `idPrefixes`
- SSRF checks on every hop
- Private/loopback/link-local/reserved blocks
- DNS validation + pinning + rebinding protection
- Manual SSRF-checked redirects
- HTTPS → HTTP downgrade blocked
- Cross-origin sensitive-header stripping
- AES-256-GCM + link-ID AAD
- `INSPECT_BODY_CAP_BYTES = 64 * 1024`
- Capped inspection; bounded output streams
- Source-header values never exposed
- Postgres persistence + migrations
- No production memory fallback
- No filesystem persistence

</td>
</tr>
</table>

<div align="right"><a href="#top">⬆ back to top</a></div>

## <img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Travel%20and%20places/Compass.png" width="32"/> How It Works

```mermaid
flowchart LR
    U([👤 User]) -->|authorized URL| V[🌐 Nuvio DirectStream<br/>Vercel / Node]
    V --> I[🔍 Inspect<br/>HEAD + tiny ranged GET]
    I --> D[(🐘 Postgres<br/>encrypted links + metadata)]
    U --> N[🎬 Nuvio]
    N -->|token + catalog + stream| V
    V --> S[📺 Original Source<br/>Direct or Range Proxy]
    V --> Z[🗜️ DirectStream ZIP<br/>scan directory + one episode]
    S --> N
    Z --> N
    V --> T[🖼️ TMDB<br/>poster + logo + credits]
    T --> N
```

```mermaid
sequenceDiagram
    autonumber
    actor You
    participant Addon as Nuvio DirectStream
    participant Nuvio
    participant Source as Authorized Origin
    You->>Addon: Paste URL + Play
    Addon->>Source: SSRF-safe inspection range
    Addon->>Addon: Clean title + TMDB + release tags
    Addon->>Nuvio: nuvio://movie or nuvio://series
    You->>Nuvio: Choose DirectStream / DirectStream ZIP episode
    Nuvio->>Addon: Stream request + Range
    Addon->>Source: Original bytes / selected inner episode ranges
    Source-->>Nuvio: Progressive output + Content-Range
    Nuvio-->>You: Render if supported
```

### DirectStream ZIP details

1. Read ZIP tail + ZIP64 EOCD/locator + central directory using HTTP ranges.
2. Read local headers only for supported inner-video entries.
3. Infer `SxxEyy`, `1x01`, `Episode`, `Season … Episode`, common separators, numbering;
   use natural-name fallback when no explicit episode numbers exist.
4. Emit one series episode per supported inner video.
5. **Stored:** read only the requested inner-episode byte range.
6. **DEFLATE:** inflate only the selected episode; for a range, re-inflate from episode
   start and discard output before `Range.start`. No disk cache/extraction.
7. Return exactly the requested output length + correct `Content-Range`, not another episode.

**DEFLATE honesty:** scattered seeking re-inflates compression prefixes; seeking isn’t efficient
random access. Stored ZIP64 is best. No full-pack downloading, temporary per-episode extraction,
VPS, remux, or full-download-then-play shortcut is added.

Supported inner containers: `.mkv`, `.mp4`, `.m4v`, `.webm`, `.mov`, `.avi`, `.wmv`, `.flv`,
`.ts`, `.m2ts`, `.m2t`, `.mpg`, `.mpeg`. Actual codec/audio/subtitle compatibility is checked by
Nuvio. Container labels don’t prove rendered output.

A short **30-second in-memory ZIP directory cache** avoids repeated scans. It caches only directory
metadata; cache keys are hashed. No media bytes are persisted.

### Supported modes

| Mode | What happens |
|:--|:--|
| **Direct** | Nuvio opens original URL; no bytes pass through DirectStream |
| **DirectStream Proxy** | Deployment reads origin, applies saved server-side headers, forwards Range safely, strips unsafe response headers |
| **Send headers to player** | Explicit opt-in sends `behaviorHints.proxyHeaders.request`; saved values are otherwise hidden |
| **Inspect only** | Stored/tested source doesn’t emit playable output; ZIP series requires playable saved links |
| **DirectStream ZIP** | Supported per-episode output from authorized `.zip`; stored/DEFLATE; standard + single-disk ZIP64; no other pack type |

**DirectStream ZIP `.zip` restrictions:** encrypted entries, multi-disk, other compression,
truncated/corrupt directories, ZIP64 values beyond safe-integer range, nested archives, `.rar`,
`.7z`, `.nzb`, `.torrent`, `.iso`, BDMV, `.zip`, disc images, `.zip` inside `.zip`, videos needing
transcode/remux, video + audio merging, other episode scans, and episode extraction aren’t supported.
A `.zip` isn’t automatically playable; its entries must satisfy these rules.

<div align="right"><a href="#top">⬆ back to top</a></div>

## <img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Toolbox.png" width="32"/> Tech Stack

<div align="center">

<img src="https://skillicons.dev/icons?i=nextjs,react,ts,nodejs,postgres,vercel,githubactions,tailwind&perline=8" alt="Tech stack"/>

| Layer | Tools |
|:--|:--|
| **App** | Next.js 15 App Router · React 19 · TypeScript · Tailwind CSS |
| **Addon** | Nuvio `nuvio://` · movie + series · catalog + meta + stream |
| **Storage** | Postgres · `pg` · repository interface · migrations · AES-256-GCM |
| **Validation** | Zod · SSRF · SHA-256 token · encrypted headers |
| **Playback** | Original source · range-aware proxy · DirectStream ZIP stored/DEFLATE · ZIP64 |
| **Metadata** | TMDB movie + TV · poster + logo + backdrop + cast/crew · generated fallbacks |
| **Release UI** | 70 glowing release-tag badges · title cleanup · language hints |
| **Tests** | Vitest · CI · lint · typecheck · migration · production build |
| **Deploy** | Vercel · Node self-host · PM2 optional |

</div>

<div align="right"><a href="#top">⬆ back to top</a></div>

## <img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Laptop.png" width="32"/> Installation

### 1. Clone + packages

```bash
git clone https://github.com/paatrickjaane/nuvio-directstream.git
cd nuvio-directstream
npm ci
```

### 2. Environment

```bash
npm run gen:key
cp .env.example .env
```

Set at least:

```dotenv
DATABASE_URL=postgresql://…
HEADERS_ENCRYPTION_KEY=base64:…
APP_URL=https://your-app.vercel.app
```

Optional:

```dotenv
TMDB_API_TOKEN=
TMDB_API_KEY=
```

`TMDB_API_TOKEN` = TMDB v4 read access token. `TMDB_API_KEY` = TMDB v3 key alternative.
Use your own `HEADERS_ENCRYPTION_KEY`; don’t use a key shared in chat. Keep it stable if restoring
encrypted saved headers. Never commit real `.env`, keys, tokens, signed URLs, database URLs,
saved-header values, or presigned query credentials.

### 3. Migrate + run

```bash
npm run db:migrate
npm run lint
npm test
npm run build
NODE_ENV=production npm run start
```

### UI preview without Postgres — development only

```bash
DEV_MEMORY_REPOSITORY=1 npm run dev
```

No production memory fallback exists. Production without `DATABASE_URL` returns explicit **503**
diagnostics for data routes; it doesn’t silently switch storage. No filesystem persistence is added.

<div align="right"><a href="#top">⬆ back to top</a></div>

## <img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Gear.png" width="32"/> Configuration

| Variable | Required | Purpose |
|:--|:-:|:--|
| `DATABASE_URL` | Production | Postgres connection string |
| `HEADERS_ENCRYPTION_KEY` | Saved headers | 32-byte key as `base64:…`, 64 hex chars, or plain base64; `npm run gen:key` |
| `APP_URL` | Recommended | Canonical public origin for install, manifest, artwork, callbacks + cookie security |
| `DATABASE_SSL` | Optional | `auto` (default), `require`, `disable`, `no-verify` |
| `PROXY_TIMEOUT_MS` | Optional | Proxy upstream timeout; default `280000` |
| `TMDB_API_TOKEN` | Optional | TMDB v4 read access token |
| `TMDB_API_KEY` | Optional | TMDB v3 API key alternative |
| `DEV_MEMORY_REPOSITORY` | Local only | `1` in development; ignored in production |
| `TEST_DATABASE_URL` | Optional | Postgres repository contract test; CI supplies it |
| `APP_VERSION` | Built in | App version; don’t set a conflicting value |

`.env.example` lists environment names + notes. `HEADERS_ENCRYPTION_KEY` must remain secret + stable
only when restoring encrypted saved headers. If a key/token was shared, revoke + rotate it; shared
presigned URLs should be revoked/expired + replaced.

### Saved request headers

- Sanitized
- Encrypted AES-256-GCM at rest
- Link ID used as additional authenticated data
- Bound to saved link
- Never returned by config API, logs, errors, catalog, meta, or streams
- Applied server-side for inspection + source scanning + output
- Sent to player **only** when explicitly choosing **Send headers to player**
- **Send headers to player** + **Compatibility proxy** are separate modes
- Source `Set-Cookie`, `WWW-Authenticate`, hop-by-hop + unsafe response headers stripped

<div align="right"><a href="#top">⬆ back to top</a></div>

## <img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Scroll.png" width="32"/> Routes + Protocol

### Nuvio install

```text
https://your-host/<token>/manifest.json
nuvio://your-host/<token>/manifest.json
nuvio://your-host/<token>/configure
```

Also: `https://your-host/<token>/configure`

- Token-less `/manifest.json`, wrong/unknown token, unknown route, unknown id:
  identical **404** `{"error":"not_found"}`
- Token in URL path, not query
- `nuvio://`, not `stremio://`
- No `idPrefixes`
- `nuvio://` + `nuvio://movie` + `nuvio://series`
- Movie + series + episode output
- `origin` + `range` + `if-range` + `accept` safe proxy behavior
- CORS + `OPTIONS`
- `Referrer-Policy: no-referrer`
- `X-Content-Type-Options: nosniff`
- `X-Robots-Tag: noindex,nofollow`
- `Cache-Control: private,no-store`

### Addon routes

| Route | Response |
|:--|:--|
| `/<token>/manifest.json` | Manifest + `direct-links`, `directstream-playlist`, `directstream-zip` |
| `/<token>/catalog/movie/direct-links.json` | First page + artwork + full title/year + tags |
| `/<token>/catalog/movie/direct-links/skip=50.json` | `skip` pagination |
| `/<token>/catalog/series/directstream-playlist.json` | Ordered saved episodes |
| `/<token>/catalog/series/directstream-zip.json` | DirectStream ZIP series packs |
| `/<token>/meta/movie/directstream:<linkId>.json` | Honest source metadata + TMDB + tags; no header values |
| `/<token>/meta/series/directstream-playlist.json` | Ordered saved links |
| `/<token>/meta/series/directstream-zip:<linkId>.json` | ZIP episodes + artwork + per-episode titles + matching |
| `/<token>/stream/movie/directstream:<linkId>.json` | Original Direct / Proxy source + hints + badges |
| `/<token>/stream/series/<episodeId>.json` | Attached + ZIP + playlist episode output + Add Direct Link |
| `/<token>/stream/movie/<nuvioTitleId>.json` | Attached + Add Direct Link |
| `/<token>/play/<linkId>` | Optional range-streaming compatibility proxy; requires `proxyEnabled` |
| `/<token>/zip-play/<linkId>/<season>/<episode>` | Selected ZIP episode; `GET`, `HEAD`, Range `206`/`416`, safe output headers |
| `/title-logo/<id>?name=…` | Generated per-title SVG logo fallback |

### Stream output

```json
{
  "name": "Trinity 2026",
  "title": "Trinity 2026",
  "description": "…release tags + audio/subtitle + verified disclaimers…",
  "url": "https://…original-or-token-proxy",
  "audioLanguages": ["Multi-language"],
  "subtitleLanguages": [],
  "qualityTags": ["1080p", "WEB-DL", "MULTi", "AAC", "H.265"],
  "badges": [{ "name": "1080p", "imageURL": "…/brand/badges/1080p-glow.png" }],
  "behaviorHints": { "filename": "Trinity.2026.1080p.mkv", "videoSize": 123 }
}
```

ZIP `.zip` streams instead expose `nuvio://series/directstream-zip:<linkId>`; episodes resolve to
`directstream-zip:<linkId>:<season>:<episode>`. ZIP source fields aren’t replaced by invented
metadata; explicitly reported source-name tags remain **unverified** against inner media/output.

### Add Direct Link

- **`/[token]/configure`** for one source; `.zip` routes to `directstream-zip`
- **Dashboard → Add Direct Link**
- **Add Direct Link** on any movie / series / episode
- **Add Direct Link** per title + episode
- Multiple sources per title/episode
- **Add Direct Link** isn’t replaced if another addon supplies title artwork
- Single-flight **Play**; no duplicate `nuvio://` launches
- No automatically created `_blank` browser tab
- Reuses current tab `_self`; `window.location.assign`
- Attempts `window.close`; **Close tab** + **Open in Nuvio** fallback
- Browser may block `window.close` on user-opened tabs; close manually
- External `nuvio://` needs installed + registered Nuvio handler

### Config API

Cookie or `Authorization: Bearer <token>`.

| Method | Route | Purpose |
|:--|:--|:--|
| `POST` | `/api/libraries` | Create library; returns token once |
| `POST` | `/api/library/session` | Sign in; set session cookie |
| `GET` | `/api/library` | Library identity + stats |
| `GET` | `/api/library/install` | Rehydrate install URL + deep link |
| `POST` | `/api/library/rotate` | Rotate token; return new token once |
| `POST` | `/api/library/logout` | Clear cookie |
| `GET/POST` | `/api/links` | List + add + `reuseExisting` |
| `GET/PATCH/DELETE` | `/api/links/[id]` | Read + update + delete |
| `POST` | `/api/links/[id]/inspect` | Re-inspect |
| `POST` | `/api/test-link` | Inspect without saving |
| `POST` | `/api/title-streams` | Attach to title/episode |
| `GET` | `/api/health` | Version + DB + encryption + TMDB + diagnostics |
| `GET` | `/api/library/install` | Rehydrate install |

See [docs/PROTOCOL-NOTES.md](docs/PROTOCOL-NOTES.md).

<div align="right"><a href="#top">⬆ back to top</a></div>

## <img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Symbols/Counterclockwise%20Arrows%20Button.png" width="32"/> Deployment

### Vercel

1. Import repository.
2. Add `DATABASE_URL`, `HEADERS_ENCRYPTION_KEY`, `APP_URL`.
3. Optional `TMDB_API_TOKEN` / `TMDB_API_KEY`.
4. Run `npm run db:migrate` once with production `DATABASE_URL`.
5. Redeploy.
6. Open `https://your-app.vercel.app/configure`, create library.
7. Add Nuvio `https://your-app.vercel.app/<token>/manifest.json`.
8. Check `/api/health`, version, Postgres, encryption, TMDB.

**Do not share** presigned source URLs, `X-Amz-*`, `X-Amz-Signature`, `X-Amz-Credential`, saved
headers, `HEADERS_ENCRYPTION_KEY`, raw `<token>`, database URLs, `pg_dump`, or repo secrets.
Do not accidentally print them in logs, commands, commits, issues, or AI chats; revoke + rotate
anything shared.

#### Vercel streaming honesty

- Direct playback bypasses Vercel body streaming.
- Compatibility proxy + DirectStream ZIP read/stream bytes through serverless functions.
- Vercel has bandwidth, response-duration, memory, timeout + platform limits.
- Full packs aren’t downloaded; per episode + range doesn’t remove platform limits.
- DEFLATE scattered seeks can re-inflate prefixes + use bandwidth.
- **Stored ZIP64** is best for progressive + efficient seeking.
- Very large source + inner episodes still need source CORS/Range + client/network + renderer support.
- No external VPS added.

### Self-host

```bash
npm ci
npm run db:migrate
npm run build
NODE_ENV=production npm run start
```

Set `APP_URL`; TLS-terminating reverse proxy; preserve `Range`, `Content-Range`, `Content-Length`,
`Accept-Ranges`, streaming + `proxy_buffering off`; `X-Forwarded-Proto`; `X-Forwarded-Host`.
Preserve `DATABASE_URL`, `HEADERS_ENCRYPTION_KEY`, `schema_migrations`, existing data, tokens +
encrypted headers when moving; backup + `pg_dump` / `pg_restore` + restore + verify first.
Don’t restore into an unprepared database; don’t replace DB without preserving key + data.

### Auto-deploy reference

```mermaid
flowchart LR
    P[🧑‍💻 git push main] --> C[🧪 Lint + Test + Migration + Build]
    C --> D[🚀 Vercel / Node deploy]
    D --> H[🩺 /api/health + smoke checks]
```

CI runs `npm ci`, `npm run lint`, `npm run db:migrate`, `npm test`, `npm run build`.
No `git reset --hard`, `git checkout` reset, `git clean`, forced audit upgrades, or `git add -A`
is needed for deployment. No Nuvio app patch is part of this repo.

<div align="right"><a href="#top">⬆ back to top</a></div>

## <img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Card%20Index%20Dividers.png" width="32"/> Project Structure

```text
nuvio-directstream/
├── src/
│   ├── app/
│   │   ├── [token]/
│   │   │   ├── [...path]/            # Nuvio addon
│   │   │   ├── configure/            # Token-scoped Add & Play
│   │   │   │   # /play/[id] handled by [...path] original-source range proxy
│   │   │   └── zip-play/[id]/[season]/[episode]/
│   │   └── title-logo/[id]/          # Generated per-title logo
│   ├── components/                   # Six-screen mobile-first UI + forms
│   └── lib/
│       ├── addon/
│       │   ├── builders.ts           # Full title, tags, artwork, series + streams
│       │   ├── handlers.ts           # Catalog + meta + stream + ZIP routing
│       │   ├── play.ts               # SSRF-safe Range proxy
│       │   ├── zip-play.ts           # Selected ZIP episode output
│       │   └── zip-series.ts         # ZIP series + TMDB + artwork
│       ├── inspect.ts                # Honest inspection incl. ZIP
│       ├── zip-video.ts              # ZIP + ZIP64 + stored/DEFLATE scanner + ranges
│       ├── release-name.ts           # Title + year + release cleanup
│       ├── source-quality-tags.ts    # 70 release-tag badges
│       ├── source-language-hints.ts  # Audio/subtitle hints
│       ├── tmdb.ts                   # Movie + TV + artwork + cast/crew
│       ├── repository/               # Postgres + repository + tests + memory(dev/tests)
│       ├── crypto/headers.ts         # AES-256-GCM + AAD
│       ├── ssrf.ts                   # SSRF + pinned DNS + safe redirects
│       └── http.ts                   # SafeRequest + bounded reads
├── migrations/                       # Postgres migrations + schema_migrations
├── public/brand/badges/              # 70 generated glowing tags
├── scripts/                          # Asset + key + migration helpers
├── tests/                            # Vitest regression + ZIP64 + range + security
└── docs/                             # Protocol + deployment + acceptance
```

## <img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Activities/Puzzle%20Piece.png" width="32"/> Development

```bash
npm run assets
npm run assets:quality
npm run gen:key
npm run db:migrate
npm run lint
npm test
npm run build
```

- No transcode provider output.
- No `DirectStream Movi`, external Movi player, `DirectStream Transcode`, Bunny/Cloudflare output.
- Dormant legacy provider modules/fields aren’t emitted; no provider is called.
- No app-side remux, extraction-to-disk, `.zip` inside `.zip`, or full-download shortcut.
- No `DirectStream Transcode`, `stremio://`, `idPrefixes`.
- Preserve original source + release tags + `Not reported` + verified-tag disclaimers.

<div align="right"><a href="#top">⬆ back to top</a></div>

## <img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Test%20Tube.png" width="32"/> Tests

```bash
npm run lint
npm test
npm run build
```

Coverage includes:

- Token auth + matching-token + safe identical **404**
- Rotation + session + secret-safe output
- AES-256-GCM + tamper + wrong key + AAD + saved-header non-leakage
- SSRF IPv4/IPv6 + DNS + redirect + rebinding + private ranges + header stripping
- SSRF on scan + output hop + every redirect hop
- HEAD + Range + `206` + `Content-Range` + `Content-Length` + `416`
- Full title + year + `Not reported` + unverified release-tag disclaimers
- **70 glowing badges** + source tag aliases + `DS4k` + `RM4k`
- `DirectStream`, `DirectStream Proxy`, `DirectStream Playlist`, per-title + per-episode
- `DirectStream ZIP`: stored + DEFLATE + ZIP64 + `Content-Range` + output byte accuracy
- ZIP64 EOCD + locator + 64-bit fields + per-entry extras + >4 GiB offsets
- ZIP episode matching + ordering + titles + artwork + `SxxEyy` + `1x01` + `Episode` + `Season`
- No `DirectStream Movi`, `DirectStream Transcode`, transcode calls, `stremio://`, `idPrefixes`
- Migration + Postgres + repository + CI + production build

Current local result: **142 passed, 1 skipped**. CI runs with `TEST_DATABASE_URL`, repository tests,
migration + full checks. Real Nuvio + device + actual source playback + TMDB results require separate
manual acceptance; automated checks don’t prove rendered output.

Migrations shipped: `0001_init`, `0002_title_streams`, `0003_tmdb_metadata`, `0004_cloudflare_transcode`.
No migration is required for this README; **`0004_cloudflare_transcode` dormant legacy schema doesn’t
mean transcoding output is emitted.** Keep `schema_migrations`, existing data + backups.

<div align="right"><a href="#top">⬆ back to top</a></div>

## <img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Symbols/Red%20Question%20Mark.png" width="32"/> Troubleshooting

<details>
<summary><b>Bot… no, Nuvio does not answer</b></summary>

- Check `/api/health`.
- Confirm addon installed `nuvio://…`, not `stremio://…`.
- Confirm token + `/<token>/manifest.json`.
- Confirm Nuvio scheme handler + installed app.
- Reopen **DirectStream** + press **Play**.

</details>

<details>
<summary><b>URL saved but nothing plays</b></summary>

- Source must be **original media**, not web page/login/download landing.
- Check origin **Range**, `Content-Range`, `Content-Length`, `Content-Type`, CORS.
- Check codec/container + Nuvio/device decoder + network + source validity.
- Check expired presigned URL + saved headers + `authRequired`.
- **Inspect** again.
- Choose **DirectStream Proxy** if origin needs server-side headers + CORS/Range fixes.
- Existing `.zip` needs supported individual episodes + valid ZIP64 directory.

</details>

<details>
<summary><b>DirectStream ZIP doesn’t list episodes</b></summary>

- `.zip` only; `.rar`, `.7z`, `.nzb`, `.torrent`, `.iso`, BDMV, nested `.zip` aren’t supported.
- Require standard/single-disk ZIP or ZIP64, valid EOCD + central directory + local headers.
- Entries: stored/DEFLATE, individually complete video, no encryption, no other compression.
- Source must allow `Range`, correct `Content-Range`, `Content-Length`, `Accept-Ranges`.
- Check `SxxEyy`, `1x01`, `Episode`, `Season + Episode`, natural names + actual matching.
- No separate audio/video; no remux/transcode; no episodes hidden inside other containers.
- Presigned URL may have expired.
- Fully loaded output doesn’t imply app-level cache or renderer status.

</details>

<details>
<summary><b>DEFLATE seeking is slow</b></summary>

Use **stored ZIP**, not DEFLATE, for efficient arbitrary seeking. DEFLATE range output requires
re-inflation from episode start. No full pack read; no full episode disk cache; no efficient DEFLATE
random access. Full output streams only when requested.

</details>

<details>
<summary><b>Poster/logo/cast not shown</b></summary>

- Configure `TMDB_API_TOKEN` or `TMDB_API_KEY`; **Inspect** again.
- Check cleaned **Title + Year** + TV vs movie matching + `image.tmdb.org`.
- Existing saved/TMDB artwork takes priority.
- Generated per-title logo + artwork fallback if TMDB/source logo is absent.
- Cast/crew are emitted when TMDB supplies them.
- Another addon’s title artwork isn’t replaced.
- Not reported ≠ invented metadata; source-name release tags aren’t verified output.

</details>

<details>
<summary><b>Browser tab wasn’t closed / another tab appeared</b></summary>

DirectStream uses `_self`, no duplicate launch + `window.close` attempts. Browser security can block
`window.close` for user-opened tabs. Use **Close tab** or close manually; no duplicate tabs are created
by DirectStream. A missing `nuvio://` handler can cause browser-side handling. Don’t press **Play**
repeatedly.

</details>

<details>
<summary><b>Buffering speed + logo-reveal progress</b></summary>

Regular Nuvio `OpeningOverlay` logo output + artwork are supplied. But regular buffering speed +
logo-reveal `progress`, and speed display require a **Nuvio app patch**, which this DirectStream-only
task forbids. Nuvio P2P speed uses P2P rebuffer display, not regular streams. Fully loaded output
alone doesn’t prove playback. No claim is made.

</details>

<details>
<summary><b>Migration / database / production proxy</b></summary>

- `DATABASE_URL is not set.`
- `DATABASE_URL` set but DB unreachable; verify SSL + network + schema.
- Run `npm run db:migrate`; check `schema_migrations`.
- `HEADERS_ENCRYPTION_KEY` missing/invalid; restore original key if reading encrypted headers.
- Don’t drop DB; preserve + restore + verify; don’t print secrets.
- Proxy large episodes needs adequate bandwidth + timeout + range + renderer support.
- No `stremio://`, app remux, transcode, rehost, full pack.

</details>

## Contributing

1. Fork.
2. Create a branch.
3. Run `npm run lint`, `npm test`, `npm run build`.
4. Add tests for protocol + ZIP64 + range + metadata + security changes.
5. Bump patch version after every change set + sync package + lock + `APP_VERSION` + header +
   `docs/PROTOCOL-NOTES.md` + `tests/addon.test.ts`.
6. Open pull request.

<img src="https://raw.githubusercontent.com/andreasbm/readme/master/assets/lines/rainbow.png" width="100%"/>

<div align="center">

<img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Animals/Spider.png" width="64"/>

### Nuvio DirectStream

**Original streams. Authorized sources. Private token-scoped library.**

<a href="https://github.com/paatrickjaane/nuvio-directstream"><img src="https://img.shields.io/badge/GitHub-paatrickjaane%2Fnuvio-directstream-26A5E4?style=for-the-badge&logo=github&logoColor=white"/></a>

<sub>⭐ Star this repo if it helps you.</sub>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://capsule-render.vercel.app/api?type=waving&color=0:24243e%2C50:302b63%2C100:0f0c29&height=140&section=footer">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:5b86e5,100:36d1dc&height=140&section=footer" width="100%"/>
</picture>

</div>
