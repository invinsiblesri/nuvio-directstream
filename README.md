<div align="center">

# Nuvio DirectStream

### Your authorized media. Original quality. One private Nuvio addon.

**Movie · Series · Episodes · DirectStream Playlist · DirectStream ZIP**
Range-aware streaming · TMDB artwork + credits · release-tag badges · no rehosting · no transcoding

[Install](#install-in-nuvio) · [Choose a source](#choose-a-source) · [DirectStream ZIP](#directstream-zip) · [Deploy](#deploy) · [Security](#security) · [Limits](#honest-limits)

</div>

![DirectStream landing page](docs/screenshot-landing.png)

> [!NOTE]
> DirectStream only accesses media you **own or are explicitly authorized to use**. It does not
> grant rights, defeat authentication, bypass DRM, remux, transcode, download-then-replay, rehost,
> or replace Nuvio rendering. A recognized tag or artwork match doesn’t prove codec, audio,
> subtitle, rendered output, or playback support.

---

## What you get

| Source | What Nuvio receives | Best when… |
|:--|:--|:--|
| **DirectStream** | Original HTTP/HTTPS source URL | Nuvio can reach + decode it; no saved headers required |
| **DirectStream Proxy** | Token-scoped server proxy preserving original bytes + safe ranges | Source needs saved headers, CORS/Range help, or server-side access |
| **Send headers to player** | Explicitly opt-in `proxyHeaders` | Nuvio supports them; otherwise saved headers aren’t exposed |
| **Inspect only** | Saved + testable source; no playable output | Keep a source without emitting playback |
| **DirectStream Playlist** | Ordered saved sources as series episodes | You want several authorized titles/episodes in one series; not chapters inside one file |
| **DirectStream ZIP** | Supported individual episodes inside `.zip` | Season packs contain complete stored/DEFLATE video entries; no full-pack download |
| **Add Direct Link** | New source attached to current Nuvio movie/series/episode | Add movie, series, episode, per-title, or per-episode sources; multiple per title |

### Saved link rendering

- Full **Title + Year**, cleaned release name, full `name` + `title`
- Original **DirectStream** + **DirectStream Proxy** output, not hidden alternate renditions
- `audioLanguages`, `subtitleLanguages`, `Not reported`, `Included; languages not reported`
- Source-name release hints marked **unverified**, not verified inner-media inspection
- **70 glowing release-tag badges** for explicitly reported/derived source names
- Resolution, codec, HDR, bit depth, source, audio, release, language + related tags when present
- `4K`, `2160p`, `1080p`, `720p`, `480p`, `HEVC`, `x265`, `H.265`, `10-bit`, `AV1`, `HDR`
- `BluRay`, `WEB-DL`, `WEBRip`, `DDP5.1`, `MULTi`, `Dual Audio`, `480p WEB-DL`, and similar tags
- `DS4k` = **4K downscaled**; `RM4k` = **4K remaster in 1080p**
- **Poster + backdrop + logo**, TMDB **movie + TV**, release year, description + `releaseInfo`
- Cast + crew `cast`, `director`, `writer`, `app_extras`, `directors`, `writers`, `crew`
- **TMDB `image.tmdb.org`, no artwork rehosting**; saved artwork wins; generated per-title logo +
  artwork fallbacks when no source/TMDB image exists
- Correct `nuvio://movie` / `nuvio://series` launch; `.zip` uses `directstream-zip`

---

## Choose a source

### Playable originals

Directly link **final original media**, not a web page, login screen, downloader page, HTML player,
or separate video/audio pair. Depending on Nuvio + device support, sources can include final `.mkv`,
`.mp4`, `.m4v`, `.webm`, `.mov`, `.avi`, `.wmv`, `.flv`, `.ts`, `.m2ts`, `.m2t`, `.mpg`, `.mpeg`,
and other original containers Nuvio can decode. High bitrate, `4K`, `DS4k`, `RM4k`, HEVC, AV1,
Dolby Vision, HDR, `10-bit`, unusual audio/subtitles, etc. aren’t universally supported.

Check source reachability, **Range**, `Content-Range`, `Content-Length`, `Content-Type`, CORS,
expiry, authorization + codec/container + client/network. Signed URLs expire; replace or reauthorize.

### Series

Attach `.mkv`, `.mp4`, `.webm`, etc. to actual Nuvio series episodes, use **DirectStream Playlist**
for ordered saved links, or choose **DirectStream ZIP** for supported per-episode packs. **Add
Direct Link** is available per title + per episode; title streams aren’t restricted by `idPrefixes`.
Episode order isn’t inferred from chapters inside a single movie. DirectStream ZIP episode matching
isn’t claiming that arbitrary scanned TV packs match external Nuvio titles.

### `.zip`

A `.zip` season pack isn’t automatically playable. It needs supported individually complete episodes.

| Supported | Not supported |
|:--|:--|
| Standard ZIP + **single-disk ZIP64** | `.rar`, `.7z`, `.nzb`, `.torrent`, `.iso`, BDMV, `.zip` inside `.zip` |
| **Stored `method=0`** + **DEFLATE `method=8`** | Encrypted entries, other compression, multi-disk, truncated/corrupt ZIP |
| ZIP64 EOCD + locator + 64-bit fields + per-entry `0x0001` | ZIP64 values beyond safe-integer range |
| Inner episodes + matching + ordered Season 1 Episodes 1–N output | Separate audio + video, `fileIdx`, `fileMustInclude`, hidden nested-container scans |
| Pack + inner episodes + per-episode output **>4 GiB when safe** | Full pack read, rehost, disk extraction, transcode/remux, full-download-then-play |
| `.mkv`, `.mp4`, `.m4v`, `.webm`, `.mov`, `.avi`, `.wmv`, `.flv`, `.ts`, `.m2ts`, `.m2t`, `.mpg`, `.mpeg` | Actual Nuvio rendering until tested; no universal codec promise |

---

## DirectStream ZIP

### What is scanned

DirectStream reads only necessary ZIP byte ranges:

1. Tail to find **EOCD**; ZIP64 locator + ZIP64 EOCD when required.
2. **Central directory**; per-entry local header for supported inner videos.
3. Selected episode output only.

No full archive, other episode, sample, nested container, or media payload is read just to list
episodes. Nothing is extracted to disk. Original source remains at its authorized origin. No VPS is
added. Cache-Control remains `private, no-store`. Source `Content-Type` isn’t blindly forwarded;
output type follows inner extension. Source headers stay server-side under SSRF on every hop.

### Episode matching + names

Recognized naming includes:

- `SxxEyy`, `S01E01`, `S01.E01`, `S01 E01`, `S01E01`, `Trinity.S01E01…`
- `1x01`
- `Episode`, `Episode 1`, `Episode.01`, `Episode 01`
- `Season`, `Season 1 Episode 1`, `Season.1.Episode.1`, `Season … Episode`
- Common `_`, `.`, `-`, space + folder/file separators when parseable
- Natural filename order **only** when no explicit episode numbers exist
- Unused slots in mixed numbered + unnumbered packs
- Season + episode IDs; duplicate/missing numbers aren’t silently invented as actual metadata

Titles are cleaned where safe; original inner filename + size hints remain honest. `Not reported`
stays `Not reported`. Release tags in pack names aren’t verified against inner streams.

### Range output

- `GET`, `HEAD`, optional `Range`; output honors `Range`; `If-Range` applies to compatibility proxy, not ZIP output
- `Range`-less `200`; partial `206`; unsatisfiable `416`
- `Content-Range`, `Content-Length`, `Accept-Ranges: bytes`
- `Content-Type`, safe inline `Content-Disposition`
- `Content-Range` totals refer to **inner episode**, not ZIP archive
- **Stored:** requested inner byte range maps directly to source range; efficient arbitrary seeking
- **DEFLATE:** output range generated by inflating only selected episode + discarding output before
  `Range.start`; scattered seeks re-inflate prefixes; no efficient random access; no disk cache
- Repeated directory reads reuse **30-second in-memory directory cache**, not media cache
- **Stored ZIP64** is the best large-file source when range + renderer + network are suitable
- DEFLATE seeking + Vercel streaming duration + large-file bandwidth still have real costs

### Source route

```text
/<token>/zip-play/<linkId>/<season>/<episode>
```

Series id:

```text
directstream-zip:<linkId>
directstream-zip:<linkId>:<season>:<episode>
```

### Checked against an actual pack

A read-only check of an authorized **Trinity** `.zip` found **single-disk ZIP64**, ~**4.88 GiB**,
**7 stored `.mkv` episodes**, Season 1 Episodes 1–7, `S01E01`–`S01E07`, Matroska inner video.
A **32-byte range** from Episode 1 returned exactly 32 bytes + Matroska magic. **No full pack,
inner episode, or video content was downloaded.** No presigned URL, credential, inner audio,
subtitle, codec inspection, or Nuvio rendered-output claim is made.

---

## Add & Play + Nuvio connection

### Vercel / Configure route

Open:

```text
https://your-host/<token>/configure
```

1. Paste authorized HTTP/HTTPS URL.
2. Press **Play**.
3. DirectStream inspects + saves + returns to Nuvio.
4. Choose **DirectStream**, **DirectStream Proxy**, or **DirectStream ZIP**.
5. Choose episode / press **Play** in Nuvio if it doesn’t start automatically.

Also available:

- `/[token]/configure`
- **Dashboard → Add Direct Link**
- `/dashboard/links/new`
- **Add Direct Link** on any Nuvio movie / series / episode
- **`nuvio://`**, **not `stremio://`**
- `.zip` returns `nuvio://series/directstream-zip:<id>`
- Other saved media returns `nuvio://movie/directstream:<id>`
- Attached title/episode returns `nuvio://series/<id>` / `nuvio://movie/<id>` targets
- No token-less manifest

### Install in Nuvio

```text
https://your-host/<token>/manifest.json
nuvio://your-host/<token>/manifest.json
```

1. Create library; save token shown **once**.
2. Add manifest URL in Nuvio.
3. Recover install + deep link from `/dashboard`, `/dashboard/settings`, or `/api/library/install`.
4. Rotate token when shared; old token stops working; don’t commit real URLs.

### Tab + launch behavior

- Single-flight **Play**; no duplicate `nuvio://` launches
- Reuses `_self`; `window.location.assign`; **no DirectStream `_blank` tab creation**
- `window.close` attempts + **Close tab** + **Open in Nuvio** fallback
- Browser can block `window.close` on user-opened tabs; close manually
- `nuvio://` requires installed + registered Nuvio handler
- **Poster + logo** shown in Vercel when available; generated per-title logo for ZIP when needed
- **Cannot wire regular Nuvio buffering speed + logo-reveal `progress` + speed display from an
  addon.** Nuvio `OpeningOverlay` exists, but regular `progress` isn’t fed; speed uses P2P rebuffer.
  That requires separate Nuvio app work; DirectStream-only changes can’t guarantee it.
- Fully loaded output doesn’t prove logo rendering + playback until tested in Nuvio

---

## Protocol map

### Nuvio routes

| Route | Purpose |
|:--|:--|
| `/<token>/manifest.json` | Manifest + `direct-links`, `directstream-playlist`, `directstream-zip`; no `idPrefixes` |
| `/<token>/catalog/movie/direct-links.json` | Movie saved links + artwork + full title/year + tags |
| `/<token>/catalog/movie/direct-links/skip=50.json` | `skip` pagination; page size 50 |
| `/<token>/catalog/series/directstream-playlist.json` | Ordered saved series |
| `/<token>/catalog/series/directstream-zip.json` | ZIP packs |
| `/<token>/meta/movie/directstream:<id>.json` | Movie + inspection + TMDB + tags + cast/crew |
| `/<token>/meta/series/directstream-playlist.json` | Ordered episodes |
| `/<token>/meta/series/directstream-zip:<id>.json` | ZIP episodes + matching + titles + artwork + tags |
| `/<token>/meta/series/<id>.json` / `/<token>/meta/movie/<id>.json` | Existing titles + Add Direct Link |
| `/<token>/stream/movie/directstream:<id>.json` | Original + proxy + hints + badges |
| `/<token>/stream/series/directstream-zip:<id>:<season>:<episode>.json` | Selected ZIP episode source |
| `/<token>/stream/series/directstream-playlist:1:<episode>.json` | Ordered playlist episode |
| `/<token>/stream/movie/<nuvioTitleId>.json` / `/<token>/stream/series/<episodeId>.json` | Attached + Add Direct Link |
| `/<token>/play/<id>` | `proxyEnabled` original-source range proxy; `GET`, `HEAD`, `OPTIONS`, `Range`, `206`, `Content-Range`, `Content-Length`, `Accept-Ranges`, `416`, `HEAD` |
| `/<token>/zip-play/<id>/<season>/<episode>` | Selected ZIP output + `GET`, `HEAD`, `OPTIONS`, range + safe headers + `416` |
| `/title-logo/<id>?name=…` | Generated per-title SVG logo; no token in generated ZIP logo URL for series metadata token scope |

Safe responses: CORS + `OPTIONS`, `Referrer-Policy: no-referrer`, `Cache-Control: private, no-store`,
`X-Content-Type-Options: nosniff`, `X-Robots-Tag: noindex,nofollow`, safe header allowlists,
`Content-Range`, `Content-Length`, `Accept-Ranges`, `Content-Type`, `Content-Disposition`.
Unknown/missing/wrong token + unknown route + `/manifest.json` + `/[token]/manifest.json` token
failure returns identical **404 `{"error":"not_found"}`**. No `Set-Cookie`, `WWW-Authenticate`,
hop-by-hop, source-secret, arbitrary response header leakage.

### Config API

Cookie **or** `Authorization: Bearer <token>`.

```text
POST   /api/libraries
POST   /api/library/session
GET    /api/library
GET    /api/library/install
POST   /api/library/rotate
POST   /api/library/logout

GET/POST       /api/links
GET/PATCH/DELETE /api/links/[id]
POST   /api/links/[id]/inspect
POST   /api/test-link
POST   /api/title-streams
GET    /api/health

GET    /[token]/configure
GET    /[token]/catalog…
GET    /[token]/meta…
GET    /[token]/stream…
```

`POST /api/links` + `POST /api/title-streams` accept authorized URLs; saved headers are encrypted;
`reuseExisting`, normalized URL reuse, inspection + metadata enrichment are supported.
`POST /api/links` `reuseExisting: true` returns `reused` + existing link.
Add title streams uses `{ type: "movie" | "series", id, url }`; per-episode id normally
`<seriesId>:<season>:<episode>`. Add title streams aren’t rendered if inspect-only; source count
can exceed one; **Add Direct Link** remains when no source exists.

Details: [Protocol notes](docs/PROTOCOL-NOTES.md)

---

## TMDB + release-tag details

### Metadata

Set `TMDB_API_TOKEN` (TMDB v4 read access token) or `TMDB_API_KEY` (TMDB v3 key).

- Search `/search/movie`, fallback `/search/tv`
- Movie + TV `name` + `title`, `poster`, `backdrop`, `logo`, `releaseInfo`, release year
- **Cast + crew** `cast`, `director`, `writer`, `app_extras`, `directors`, `writers`, `crew`
- TMDB titles cleaned of release-group + `SxxEyy` + `1x01` + `Episode` + `Season` + season +
  resolution + source + audio + dub + quality + other release noise when recognized
- Saved `.zip` + `.mkv` + `.mp4` + `.webm` + title streams use TMDB when matching
- Saved link `displayName` + `filename` + `originalUrl` + source-name hints are checked
- `findTmdbMovieMetadata`, `app_extras`, `poster`, `logo`, `background`, `releaseInfo`, `releaseYear`
- Existing links can refresh title + artwork + metadata with **Inspect**
- Press **Inspect** to clear an earlier failed/cached lookup where applicable; don’t assume
  unrelated existing title artwork can be replaced
- No credentials printed; no artwork rehosted; no invented match

### Release tags

`SOURCE_QUALITY_TAGS` + generated `public/brand/badges/*-glow.png`; **70** total. Rebuild
`npm run assets:quality`. Explicitly reported names can include:

**Video:** `4320p`, `8K`, `2160p`, `4K`, `1440p`, `1080p`, `720p`, `576p`, `480p`, `360p`,
`240p`, `HD`, `FHD`, `UHD`, `SD`, `DS4k`, `RM4k`, `Remux`, `HDR`, `HDR10`, `HDR10+`,
`Dolby Vision`, `HLG`, `SDR`, `10-bit`, `12-bit`, `8-bit`, `H.265`, `x265`, `HEVC`, `H.264`,
`x264`, `AVC`, `AV1`, `VP9`, `VP8`, `XviD`, `DivX`, `MPEG-2`, `MPEG-4`
**Source:** `BluRay`, `Blu-ray`, `WEB-DL`, `WEBRip`, `WEB`, `BRRip`, `BDRip`, `DVD`, `HDTV`,
`HDRip`, `Proper`, `Repack`, `Extended`, `Remastered`, `IMAX`, `3D`, `Hardsub`, `Criterion`,
`Director’s Cut`, `Unrated`, `FHD`, `UHD`, `Remux`
**Audio:** `AAC`, `AC3`, `E-AC3`, `DD5.1`, `DDP5.1`, `DTS`, `DTS-HD`, `TrueHD`, `Atmos`, `FLAC`,
`Opus`, `MP3`, `PCM`, `MULTi`, `Dual Audio`, `MULTi-SUBS`, `Multi-language`, `Audio`, `Subtitles`
when actually supported by emitted tags; only explicitly reported tags are rendered.

`DS4k`, `RM4k`, `4K`, `HDR`, `Dolby Vision`, `AV1`, `HEVC`, `x265`, `H.265`, `10-bit`, `MULTi`,
`Dual Audio`, `480p`, `WEB-DL`, etc. are **names/release hints**, not proof of rendered output.

---

## Security model

- **Token:** 32-byte URL-safe generated token; raw shown once; only SHA-256 stored; constant-time
  compare; token rotation invalidates old install; `<token>` is secret; `nuvio://` token scope
- **No token-less `/manifest.json`**; unknown + wrong + missing + invalid return safe `404`
- **SSRF:** HTTP/HTTPS only; reject URLs containing usernames + passwords; DNS resolve +
  validate **every address**; pin safe target; block private, loopback, link-local, CGNAT, multicast,
  reserved, cloud-metadata + non-public ranges; reject DNS rebinding; block private IPv4/IPv6 +
  mapped forms + decimal/octal/hex tricks; reject insecure downgrade; blocked source + unknown
  token aren’t confused; every output + inspection + scan + redirect hop rechecked
- **Redirects:** manual max 5; revalidate origin + DNS + scheme + target; strip sensitive
  cross-origin `auth`, `token`, `secret`, `key`, `cookie` + related headers; no arbitrary
  `Content-Length`, `Host`, `Set-Cookie`, `WWW-Authenticate`, hop-by-hop forwarding
- **Headers:** sanitize; AES-256-GCM; link ID additional authenticated data; encrypted at rest;
  key `HEADERS_ENCRYPTION_KEY`; no plaintext saved-header values in config API, output, logs,
  errors, catalog, meta, source, commits, or chat; no accidental secret printing
- **Rate limits** + honest diagnostics + redacted logs + `INSPECT_BODY_CAP_BYTES = 64 * 1024`
- **No full-file inspection:** HEAD + tiny ranged GET only when needed; no accidental full download
- **No DRM / auth bypass / piracy / rehosting / provider passthrough secret exposure**
- **No remote command** features in Nuvio DirectStream

---

## Data + protocol details

### Persistence

**Postgres only** in production; `DATABASE_URL`; generated `<token>` + link metadata + encrypted
headers + title streams + release/artwork fields + `schema_migrations`; token SHA-256; repository
abstraction; no production memory fallback; no filesystem persistence; no production secret
fallback; `.env` never committed.

`MemoryRepository` only tests + explicit development `DEV_MEMORY_REPOSITORY=1`; hard-disabled
production. Production without `DATABASE_URL` returns **503** diagnostics; no silent memory mode.

### Migrations

```bash
npm run db:migrate
```

Migrations: `0001_init`, `0002_title_streams`, `0003_tmdb_metadata`, `0004_cloudflare_transcode`.
No README change requires migration. `0004_cloudflare_transcode` dormant legacy schema **doesn’t
mean transcode output**; **DirectStream Transcode not emitted**; Bunny/Cloudflare providers aren’t
called. Preserve `schema_migrations`, applied migration ledger + existing data + backups.

### Movie + series output

- `nuvio://`, no `stremio://`
- `types: ["movie","series"]`
- `resources: ["catalog","meta","stream"]`
- No `idPrefixes`
- No `DirectStream Movi`, external Movi, `DirectStream Transcode`, Bunny, Cloudflare, extra output
- No app patch; only Nuvio DirectStream repo
- `DirectStream` + `DirectStream Proxy` + `DirectStream Playlist` + `DirectStream ZIP`
- Original source only; no `sourceAudioUrl`, no `fileIdx`, no `fileMustInclude`
- **Title + Year**, release tags + verified/unverified distinction, `Not reported`

---

## Development

```bash
npm ci
npm run gen:key
npm run db:migrate
npm run lint
npm test
npm run build
```

Useful:

```bash
npm run assets
npm run assets:quality
npm run db:migrate
npm run lint
npm test
npm run build
```

Repo:

```text
src/app/[token]/[...path]/        Nuvio token routes + play proxy
src/app/[token]/configure/        Add & Play
src/app/[token]/zip-play/[id]/[season]/[episode]/
src/app/title-logo/[id]/          generated per-title logo
src/components/                   six-screen mobile-first UI + forms
src/lib/addon/builders.ts         name/title + artwork + release output
src/lib/addon/handlers.ts         catalog + meta + stream + ZIP + per-title routes
src/lib/addon/play.ts             SSRF-safe range proxy
src/lib/addon/zip-play.ts         per-episode ZIP output
src/lib/addon/zip-series.ts       ZIP series + TMDB + artwork
src/lib/zip-video.ts              ZIP + ZIP64 + stored/DEFLATE + ranges + cache
src/lib/release-name.ts           title/year + release cleanup
src/lib/source-quality-tags.ts    70 badges
src/lib/source-language-hints.ts  audio/subtitle hints
src/lib/tmdb.ts                   movie + TV + artwork + cast/crew
src/lib/repository/               Postgres + repository + migrations support
src/lib/crypto/headers.ts         encryption + AAD
src/lib/ssrf.ts                   SSRF + pinned DNS + safe redirects
migrations/                       Postgres migrations
public/brand/badges/              70 generated badge PNGs
tests/                            ZIP64 + range + rendering + security + protocol tests
docs/                             protocol + deployment + acceptance + troubleshooting
```

---

## Deploy

### Vercel

1. Import repo.
2. Add `DATABASE_URL`, `HEADERS_ENCRYPTION_KEY`, `APP_URL`.
3. Optional `TMDB_API_TOKEN` / `TMDB_API_KEY`.
4. `npm run db:migrate` once against production Postgres.
5. Redeploy.
6. `GET /api/health`; check version + Postgres + encryption + TMDB + diagnostics.
7. Create library `/configure`; add `nuvio://` + `https://…/<token>/manifest.json`.
8. Test original + proxy + artwork + ZIP64 + range + per-episode + TMDB + playlist + title sources.

Environment:

```dotenv
DATABASE_URL=
HEADERS_ENCRYPTION_KEY=
APP_URL=https://your-app.vercel.app
TMDB_API_TOKEN=
TMDB_API_KEY=
DATABASE_SSL=auto
PROXY_TIMEOUT_MS=280000
TEST_DATABASE_URL=
DEV_MEMORY_REPOSITORY=
```

- `DATABASE_SSL`: `auto`, `require`, `disable`, `no-verify`
- `PROXY_TIMEOUT_MS`: default `280000`
- `APP_VERSION`: built in; don’t set conflicting override
- Vercel response-duration, bandwidth, memory, timeout, platform streaming limits remain
- Direct original avoids Vercel body proxy; **proxy + ZIP read source + output through serverless**
- Full pack not read, but per-episode + range doesn’t eliminate platform/network/client limits
- No VPS added; separate hosting only if origin CORS/Range, extraction, transcode, cache, or client
  capability needs it, which isn’t implemented here

### Self-host

```bash
npm ci
npm run db:migrate
npm run build
NODE_ENV=production npm run start
```

Set `APP_URL` + TLS-terminating reverse proxy. Preserve `Range`, `Content-Range`, `Content-Length`,
`Accept-Ranges`, `Content-Type`, streaming; `proxy_buffering off`; `X-Forwarded-Proto`;
`X-Forwarded-Host`. `PM2` optional. Keep DB + key + tokens + encrypted headers + applied migrations
+ data stable; `pg_dump` / `pg_restore` backup + restore + verify; don’t print secrets; don’t reset
or replace DB unprepared. No `git checkout`, `git reset`, `git clean`, `git add -A`, forced audit
upgrade, `stremio://`, Nuvio app patch.

---

## Tests + CI

**Current checked result: 142 passed, 1 skipped**; CI runs `TEST_DATABASE_URL`, migration,
repository contract, full tests + build. Without `TEST_DATABASE_URL`, repository test can skip;
GitHub Actions supplies PostgreSQL. `TEST_DATABASE_URL` local optional. No unrun check is called
passing. CI runs `npm ci`, `npm run lint`, `npm run db:migrate`, `npm test`, `npm run build`.
Production health + rendered Nuvio + actual source + actual TMDB results are separate checks.

Coverage includes token + safe `404`, matching-token, CORS + `OPTIONS`, `HEAD`, `Range`, `206`,
`416`, `Content-Range`, `Content-Length`, `Accept-Ranges`, `Content-Type`, `Content-Disposition`,
encryption + tamper + AAD + wrong key + non-leakage, SSRF + redirect + header strip, inspection +
caps + honest status, full title + `Not reported`, 70 badges + release aliases + language hints,
playlist + per-title + per-episode + title streams + ordering + source routing, original-only
rendering + no `DirectStream Movi` + no `DirectStream Transcode`, **ZIP stored + DEFLATE + ZIP64 +
64-bit fields + `SxxEyy` + `1x01` + `Episode` + `Season` + artwork + output-byte accuracy +
Content-Range + Content-Length**, TMDB movie + TV + artwork + cast/crew + generated logo,
no `stremio://`, no `idPrefixes`, migration + build.

---

## Honest limits

- Source can’t grant rights, defeat DRM, expose protected media, repair expired/private URLs, or
  guarantee source uptime + bandwidth + CORS + Range + encoding + authorization + container +
  codec + subtitle + audio support.
- Original quality is preserved when emitted; **rendered output** depends on Nuvio + device + source
  + network + display + DRM/OS + engine + hardware. No universal `4K`, `DS4k`, `RM4k`, HDR, Dolby
  Vision, `AV1`, HEVC, `10-bit`, high-bitrate, audio/subtitle, watch-party, auto-play, `DS4k`,
  `RM4k`, `Dolby Vision`, `HDR`, `4K`, `MULTi`, `2160p`, `1080p`, `720p`, `HEVC`, `x265`, `AV1`
  claims. `DS4k` + `RM4k` tags don’t prove 4K rendering + original `DS4k` source + remaster output.
- Inspection checks HTTP + range + source-name hints, not inner codecs, actual tracks, contents,
  episode truth, rendered output, watch party + device. ZIP scanning checks container directory,
  not inner codec + audio/subtitle + playback.
- `.zip` only for individually stored/DEFLATE complete supported inner videos; no `.rar`, `.7z`,
  `.nzb`, `.torrent`, `.iso`, BDMV, `.zip`, nested pack, encrypted, multi-disk, other method,
  corrupt/truncated, separate audio/video, `fileIdx`, `fileMustInclude`, `fileMustInclude`,
  transcode/remux, archive extraction-to-disk, full pack. `.zip` doesn’t imply arbitrary `.zip`
  inside `.zip`, `.rar`, `.7z`, compressed inner video, `.mkv`, `.mp4` rendering guarantee.
- DEFLATE not efficient random access; stored ZIP64 best. No full episode + full pack disk cache.
- Compatibility proxy + ZIP output aren’t local unlimited streaming; Vercel + Node timeouts +
  platform + source + output limits apply. No hosting change + no VPS.
- HLS/DASH classified but not rewritten + fully validated; no `DirectStream Transcode`, `.zip`
  conversion, `DirectStream Movi`. No source ordering + auto-play + watch-party verification claim.
- TMDB requires credentials + accurate title/year + type + source match; no invented metadata;
  generated artwork isn’t TMDB artwork; existing other-addon artwork isn’t replaced. `Not reported`
  means no verified/source/TMDB value, not failed rendering.
- Browser `window.close` can be blocked; no guaranteed external app handler + close. Regular
  buffering speed + logo reveal need Nuvio app patch. No Nuvio app change.
- Real device + real Nuvio + real source + watch-party + screenshot + production manual acceptance
  still required. Current automated + read-only checks aren’t real Nuvio rendering.

### Release tags quick reference

| Tag | Meaning as rendered source hint |
|:--|:--|
| `4K`, `2160p`, `1080p`, `720p`, `480p` | Resolution named in source; output not verified |
| `HEVC`, `x265`, `H.265`, `H.264`, `x264`, `AVC`, `AV1` | Codec named; renderer support separate |
| `10-bit`, `12-bit`, `8-bit`, `HDR`, `HDR10`, `HDR10+`, `Dolby Vision`, `HLG` | Color/depth named; actual output separate |
| `BluRay`, `WEB-DL`, `WEBRip`, `Remux`, `Proper`, `Repack`, `Extended`, `Remastered`, `IMAX` | Release/source named; not verified disc/source fidelity |
| `DDP5.1`, `DD5.1`, `AAC`, `DTS`, `DTS-HD`, `TrueHD`, `Atmos`, `FLAC`, `PCM`, `MP3`, `E-AC3`, `AC3` | Audio named; actual tracks separate |
| `MULTi`, `Dual Audio`, `MULTi-SUBS`, `Multi-language`, `English`, `Tamil`, etc. | Language named; actual tracks + languages separate; `Not reported` if absent |
| `DS4k`, `RM4k` | `DS4k` 4K downscaled; `RM4k` 4K remaster in 1080p; tag only |
| `480p WEB-DL`, `MULTi`, `AAC5.1`, `H.265`, `Trinity`, `Oggy` | Source release hints when explicitly present; not inner verification |

---

## FAQ

**Can it play my `.zip` season pack?**
Only supported single-disk standard/ZIP64 `.zip` containing individually complete **stored** or
**DEFLATE** `.mkv` / `.mp4` / `.webm` / other supported inner videos with valid matching. It won’t
open `.rar`, `.7z`, `.iso`, BDMV, nested packs, encrypted/multi-disk packs, separate audio/video,
or episodes needing remux/transcode. Full pack isn’t downloaded. Paste final per-episode `.mkv` /
`.mp4` URLs or attach episodes to Nuvio when no supported `.zip` path exists.

**Will DEFLATE seeking work?**
Ranges are supported, but scattered seeks re-inflate output prefixes from episode start; not
efficient random access. Use stored ZIP for efficient arbitrary seeking if source + renderer permit.

**Will my codec/audio/subtitle tracks work?**
DirectStream doesn’t transcode or remux. Nuvio + hardware/OS + source + tracks + container decide;
`MULTi`, `Dual Audio`, `DDP5.1`, `HDR`, `DS4k`, `RM4k`, `4K`, `HEVC`, `AV1`, `10-bit` don’t
guarantee rendered tracks. Subtitles aren’t injected; separate audio isn’t merged.

**Will TMDB logo + poster + cast/crew work?**
When credentials + matching title + type + source + TMDB `image.tmdb.org` + Nuvio rendering work,
yes. Saved artwork + TMDB + generated logo + generated artwork fallbacks are output when available;
`Not reported` isn’t invented. Trinity test checked source scanning + read-only inner range; actual
Nuvio rendering + exact TMDB result + screenshots remain manual checks.

**Can Nuvio close my browser tab + show buffering speed + fill logo on buffering?**
DirectStream supplies logo + artwork + progressive ranges + single-flight + close attempts. Browser
`window.close` can be blocked; no duplicate tabs are created. Regular buffering speed + logo reveal
`progress` + speed display need Nuvio app patch; P2P speed isn’t regular streaming. DirectStream
can’t control Nuvio `VodCache`, buffering thresholds, `OpeningOverlay`, renderer + app settings.

**Can it cache or pre-extract just my episode?**
Only short in-memory ZIP directory cache. No media rehosting, temporary extraction, per-episode disk
cache, full pack, full episode cache. DEFLATE streams output without saving; Nuvio’s separate app
`VodCache`, if enabled, may cache read bytes independently; DirectStream can’t disable it.

**Is `stremio://` supported?** No. Use `nuvio://`.
**Is `DirectStream Movi` added?** No.
**Is `DirectStream Transcode` added?** No.
**Is another source rendition added?** No.
**Is an external VPS required?** No for supported stored/DEFLATE per-episode ZIP + range output;
separate delivery/hosting only if source CORS/Range + extraction/remux/transcoding/cache/client
capability + network needs it, not implemented.
**Is `idPrefixes` set?** No.
**Is anything downloaded in full or rehosted?** No full-pack + no rehosting; selected output +
requested ranges + stored/DEFLATE individual episode output are streamed when requested. Full inner
episode output can occur when no `Range` is requested or a range covers the episode; full-pack
output isn’t added.
**What if my stream only downloads instead of buffers + plays?** Check source + `Range` + response
headers + expiry + codec + Nuvio `VodCache` + renderer + network + actual Nuvio test; no guarantee
from scanning alone. No Nuvio app patch is made.
**What if no title + year + logo + cast/crew + matching + artwork?** Check TMDB key + source name +
year + type + matching + `image.tmdb.org` + generated fallback + source/TMDB saved artwork; `Not
reported`. Press **Inspect**; no invented data.
**What if my source has `DS4k`, `RM4k`, `480p WEB-DL`, `Dual Audio`, `[CN & Nick Dub]`, `Oggy and
the Cockroaches`, Season 1, `S01E01`, `S01E02`, …?** Release name + inner episode checks can show
source hints + per-episode output when pack entries match; actual rendered output + languages +
`CN & Nick Dub` aren’t inferred beyond explicitly supported hints; no missing `S01E01` / `S01E02`
episode is invented.
**What if my ZIP64 `Trinity` pack has 7 stored `.mkv`, ~4.88 GiB, S01E01–S01E07, E1–E7, Matroska,
MULTi, AAC, H.265, 1080p, WEB-DL, NF, 4kHdHub.Com?** Supported stored ZIP64 per-episode scanning +
range output; rendered codec + audio + output still require Nuvio; no `MULTi` output merge.
**Which migrations + env + scripts + repo files + app version + docs + tests + version bump?** See
above + [Protocol](docs/PROTOCOL-NOTES.md) + [Deployment](docs/DEPLOYMENT.md); version fields
must sync package + lock + `APP_VERSION` + header + protocol + test + change set.

---

## Contributing

1. Fork + branch.
2. Add tests for protocol + matching + ranges + ZIP64 + metadata + rendering + security + inspection.
3. Run `npm run lint`, `npm test`, `npm run build`.
4. Update protocol + deployment + honest limits.
5. Bump patch version + sync package + lock + `APP_VERSION` + header + protocol + test + change set.
6. No Nuvio app patch; no `stremio://`; no `idPrefixes`; no `DirectStream Movi`; no
   `DirectStream Transcode`; no transcoding; no rehosting; no full pack; no `.rar` / `.7z` / `.zip`
   inside `.zip`; no `fileIdx` / `fileMustInclude`; no production memory; no filesystem persistence.
7. Never commit keys, tokens, raw presigned URLs, source-header values, secrets + private config.

---

## Security reporting + license

See [SECURITY.md](SECURITY.md). Do not paste secrets, presigned query credentials, `X-Amz-*`,
`X-Amz-Signature`, `X-Amz-Credential`, source-header values, raw `<token>`, database URLs, keys +
repo secrets + saved-header data into issues/chat. Revoke + rotate anything shared. Report
vulnerabilities through authorized secure channel.

**MIT © 2026**. See [LICENSE](LICENSE). Original Nuvio DirectStream project; not affiliated with
Nuvio or Stremio; no `stremio://`.

<div align="right"><a href="#top">⬆ back to top</a></div>
