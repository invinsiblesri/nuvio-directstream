# Nuvio DirectStream

**Shared read-only + private token-scoped Nuvio addon for authorized original streams · movie + series + episodes · TMDB · release tags · Range · ZIP64**

Original source only. No rehosting, transcoding, remuxing, DRM/authentication bypass, full-pack
downloading, `stremio://`, `DirectStream Movi`, `DirectStream Transcode`, or `idPrefixes`. Rendered
output depends on Nuvio, source, network, hardware, codecs, audio/subtitles, containers + expiry.

---

## 🚀 Add to Nuvio: one shared read-only manifest URL

**Everyone can use this one public URL.** Add it in Nuvio **Settings → Addons → Add addon**. No token
value, private login, replacement, `<token>`, `nuvio://` addon link, self-hosted variant, or second
URL is needed for the shared read-only catalog.

```text
https://nuvio-directstream.vercel.app/public/manifest.json
```

- `public` means **read-only shared access**, not a secret; safe `404`; no token-less `/manifest.json`
- Shared catalog only; sources aren’t added, injected, edited, removed, re-inspected, or replaced by
  anyone using `public`; `Add Direct Link` is hidden; shared sources are curated separately
- Deployment owner can curate shared sources with separate private `PUBLIC_SHARED_ADMIN_TOKEN`;
  `public` can’t access it; value isn’t printed; owner can’t rotate away `public` token
- No shared private saved-header values; source + header + token secrets aren’t printed; presigned
  source URLs require authorization + aren’t automatically added; expiry + source permission apply
- Shared rendering uses token-scoped `/public/...`; private users retain own generated
  `/<token>/manifest.json`, `/[token]/configure`, `Dashboard → Install in Nuvio`, token rotation;
  private generated raw token isn’t printed here
- `nuvio://`, **not `stremio://`.** No `stremio://`; no `idPrefixes`; production app
  `https://nuvio-directstream.vercel.app`; self-hosted public URL uses own origin + `/public`

---

## Features

| Area | Included |
|:--|:--|
| **Streams** | `DirectStream`, `DirectStream Proxy`, original output, safe range streaming, `Content-Range`, `Content-Length`, `Content-Type`, `Content-Disposition`, `Accept-Ranges`, `GET`, `HEAD`, `OPTIONS`, `Range`, `206`, `416`, `If-Range` proxy, `no-store`, CORS |
| **Nuvio** | Movie + series + episodes; per-title + per-episode **Add Direct Link** for private libraries; hidden for `public`; multiple sources; **DirectStream Playlist**; **DirectStream ZIP**; `nuvio://movie`, `nuvio://series` |
| **Saved links** | Shared `public` read-only; private inspect/update/delete/reuse/recheck/name; encrypted saved request headers; hidden values; explicit **Send headers to player**; **Inspect only**; `public` can’t expose saved headers; proxy conflicts |
| **Names** | Full **Title + Year**, cleaned release name, `name`, `title`, `description`, `releaseInfo`, `Not reported`, honest diagnostics |
| **Artwork** | TMDB movie + TV + cartoon matching; `poster`, `logo`, `background`; release year; `image.tmdb.org`; saved artwork first; generated per-title logo + generated artwork fallbacks; `/title-logo/[id]?name=…` |
| **Credits** | `cast`, `director`, `writer`, `app_extras`, `directors`, `writers`, `crew`; `Cast + Crew`; `Director`, `Writer`, `Screenplay`, `Story`, `Teleplay`, `Producer`, `Editor`, `Composer`, etc. when TMDB has them |
| **70 badges** | Glowing `public/brand/badges/*-glow.png`; `qualityTags`, `badges`, source + release hints; `Not reported`; **unverified** tag disclaimer; `npm run assets:quality` |
| **UI** | Six mobile-first screens; Add & Play; responsive; preview + artwork; search/filter/sort/pagination; health; diagnostics; single-flight `_self`; no DirectStream `_blank`; `window.close` + reopen + manual-close attempts |
| **Catalog** | `direct-links`, `directstream-playlist`, `directstream-zip`; `PAGE_SIZE=50`; `skip`; `nuvio://`; `types=["movie","series"]`; `resources=["catalog","meta","stream"]` |

### Release tags

Explicitly present tags incl. `4K`, `2160p`, `1080p`, `720p`, `480p`, `4320p`, `8K`, `HEVC`,
`x265`, `H.265`, `H.264`, `x264`, `AVC`, `AV1`, `VP9`, `10-bit`, `12-bit`, `8-bit`, `HDR`, `HDR10`,
`HDR10+`, `Dolby Vision`, `HLG`, `SDR`, `BluRay`, `WEB-DL`, `WEBRip`, `Remux`, `DDP5.1`, `DD5.1`,
`AAC`, `AC3`, `E-AC3`, `DTS`, `DTS-HD`, `TrueHD`, `Atmos`, `FLAC`, `Opus`, `MP3`, `PCM`, `MULTi`,
`Dual Audio`, `MULTi-SUBS`, `Multi-language`, `DS4k`, `RM4k`, `Extended`, `Remastered`, `Proper`,
`Repack`, `IMAX`, `3D`, `Hardsub`, `Criterion`, `Director’s Cut`, `Unrated`. Aliases + `DS4K` +
`RM4K` only when explicitly present.

**`DS4k`** = 4K downscaled. **`RM4k`** = 4K remaster in 1080p. `audioLanguages` /
`subtitleLanguages`, `English`, `Tamil`, `Multi-language`, `Not reported`, `Subtitles: Not
reported`, `Audio languages: Not reported`, `Quality tags: Not reported`, `Subtitles: Included;
languages not reported`. Source names + generated + TMDB artwork + tags aren’t verified rendered
output. Actual tracks + track languages aren’t inferred.

---

## Sources

### Playable originals

Final authorized `.mkv`, `.mp4`, `.m4v`, `.webm`, `.mov`, `.avi`, `.wmv`, `.flv`, `.ts`, `.m2ts`,
`.m2t`, `.mpg`, `.mpeg`, other Nuvio-decodable original containers. Not web pages, HTML players,
login/download pages, expired or unauthorized sources, DRM, or separate video + audio. Check
origin + `Range`, `Content-Range`, `Content-Length`, `Content-Type`, CORS + rendering.

### Unsupported

`.rar`, `.7z`, `.nzb`, `.torrent`, `.iso`, BDMV, `.zip` inside `.zip`, nested packs, `.zip`
without supported individual videos, encrypted, multi-disk, other compression, truncated/corrupt,
transcode/remux, `fileIdx`, `fileMustInclude`, `sourceAudioUrl`, `.rar`, `.7z`, `.nzb`, `.torrent`,
`.iso`, BDMV. `.zip`, `.rar`, `.7z`, `.nzb`, `.torrent`, `.iso`, BDMV distinctions preserved.
No full download + no rehosting + no `fileIdx` + no `fileMustInclude`.

### Conditional authorized HubDrive / HubCloud

`src/lib/hub-source.ts` can resolve **already exposed** `hubcloud.php`, `Generate`, `Download Link`,
HubDrive + HubCloud targets into emitted authorized direct output + supported `.zip`, then reuse
current streaming + TMDB + episode matching + artwork + release-tag rendering. Require permission +
site/provider/source terms + copyright + rendered output; no advertised matching proves rights.
**HubDrive** `/file`, `/drive`, `/video`, `/packs`, `/pack`, **HubCloud** `hubcloud.php`, generated
pages + emitted mirrors are considered only when matching source-exposed links are already in HTML.

**Supported output:** `.mkv`, `.mp4`, `.m4v`, `.webm`, `.mov`, `.avi`, `.wmv`, `.flv`, `.ts`,
`.m2ts`, `.m2t`, `.mpg`, `.mpeg`, `.zip`. Unsupported outputs incl. `.rar`, `.7z`, `.nzb`,
`.torrent`, `.iso`, BDMV, nested packs, separate audio/video, transcode/remux, `fileIdx`,
`fileMustInclude`, `sourceAudioUrl`, `.m3u8`, `.mpd` aren’t considered. `.zip` uses existing
**DirectStream ZIP** stored + DEFLATE + single-disk ZIP64 per-episode scanning + matching.

**Adapter probes** source-emitted candidates incl. Cloudflare R2, `workers.dev`, direct-download,
FSL + other emitted mirrors only when independently verified. Send `Range: bytes=0-0`; require
`206`, `Content-Range`, `Content-Length`, `Content-Type`, `Accept-Ranges`, correct range totals +
filename + extension; read only one output byte, no full pack + no full episode + no rehosting +
no disk extraction. `Content-Disposition`, `Range`, `HEAD`, `416`, CORS + rendered output + expiry
remain separate checks. `Content-Length`, `Content-Range`, `Content-Type`, `Content-Disposition`,
`Accept-Ranges`, `Range`, `HEAD`, `GET`, `OPTIONS`, `206`, `416` are supported by DirectStream
where applicable. No arbitrary HubCloud HTML pack scan + no source-ordering changes + no invented
episodes + no `Not reported` alteration.

**No anti-adblock**, ad-gate + obfuscated JS + `homelander`, `FlareSolverr`, `curl_cffi`, TLS
impersonation, `turnstile`, hardcoded key/proxy/cookie/token, `render_proxy`, `proxy_manager`,
residential/VPN/proxy bypass, DRM/auth/source restriction bypass. Saved `Referer`, `User-Agent`,
`Origin`, `Accept`, `Cookie`, `Authorization`, `Range`, other sanitized headers remain encrypted +
server-side + SSRF + safe redirect + no exposure + no printing when applicable; **Send headers to
player** conflicts with proxy + can’t make DRM/auth work.

**HTML reads capped `INSPECT_BODY_CAP_BYTES`; per-title + per-episode Add Direct Link + original
`DirectStream`, `DirectStream Proxy`, `DirectStream Playlist`, `DirectStream ZIP`, TMDB + generated
artwork + series + episode + ordered output + `Not reported`, 70 release-tag + other explicitly
present release-tag rendering retained.** Ordinary + unverified + unsupported sources untouched;
actual renderer + codec + audio + subtitle + HDR + container + rendered output remain separate.
No app patch.

Inspected `4khdhub.one` sample exposes HubDrive→HubCloud but **not `hubcloud.php`**; no generated
output; `greenmotors` `/homelander` ad-gate can’t be bypassed. Referenced AGPL `mlmx` isn’t copied;
MIT licensing + hardcoded proxy/key + piracy can’t be reused. Secure shared `public` read-only +
private `PUBLIC_SHARED_ADMIN_TOKEN` curating retained; `public` can’t add/edit/delete/re-inspect/
test/rotate/inject + no shared secret value printed.

### `.zip` episode matching

```text
SxxEyy
S01E01 S01E02 S01E03 S01E04 S01E05 S01E06 S01E07
S01E01 S01.E01 S01 E01
1x01 1x02 1x03 1x04 1x05 1x06 1x07
Episode Episode1 Episode.01 Episode 01 Episode.1 Episode 1
Season Season1 Season.1 Season 1 Season 1 Episode 1 Season.1.Episode.1
S01.E01 Trinity.S01E01
```

Matching recognizes `SxxEyy`, `1x01`, `Episode`, `Season`, `Season … Episode`, `S01E01`, `S01E02`,
common `_`, `.`, `-`, space + folder/file separators; season + episode ordering; natural-name
fallback when no explicit numbering; unused slots in mixed packs; duplicate/missing handling. No
invented episodes; no hidden nested-container scans; no arbitrary external matching claim. Actual
rendered output + exact title matching checked separately.

---

## DirectStream ZIP

### Supported packs

- `.zip`; **standard ZIP** + **single-disk ZIP64**; no `.rar`, `.7z`, `.nzb`, `.torrent`, `.iso`
- **Stored `method=0`** + **DEFLATE `method=8`**; individually complete supported inner videos
- ZIP `SxxEyy`, `1x01`, `Episode`, `Season` + matching + ordered output + per-episode title +
  artwork + `Not reported` + release-tag hints + TMDB + generated artwork when available
- **ZIP64 EOCD** + locator + `0x0001` per-entry extra + 64-bit sizes/offsets + fields +
  `0xffffffff` + `0xffff`; pack + per-episode output >4 GiB when safe + supported + platform;
  reject ZIP64 values beyond safe integer; no multi-disk + no truncated + no encrypted
- `.mkv`, `.mp4`, `.m4v`, `.webm`, `.mov`, `.avi`, `.wmv`, `.flv`, `.ts`, `.m2ts`, `.m2t`, `.mpg`,
  `.mpeg`; no `.mkv`,`.mp4`,`.webm`,`.avi` rendering guarantee + no other inner + no nested

### Streaming

**Read only** ZIP tail + EOCD + ZIP64 + central directory + local headers + selected output. No
full pack read; no full pack disk cache; no full episode cache; no other episode inflated; no
disk extraction; no `.zip`, `.rar`, `.7z`, `.nzb`, `.torrent`, `.iso`, BDMV; no remux/transcode;
no rehosting; no full download; no VPS; no app patch.

| Entry | `Range` output |
|:--|:--|
| **Stored** | Requested inner byte range maps directly to source range; efficient arbitrary seeking if Nuvio + source + network + renderer permit; **Stored ZIP64** best |
| **DEFLATE** | Only selected episode; re-inflate from episode start; discard output before `Range.start`; output only requested range; scattered seeks re-inflate prefixes; no efficient random access |
| Both | `Range`-less `200`; `206`; `416 Content-Range: bytes */<size>`; `Content-Range`, `Content-Length`, `Accept-Ranges`, `Content-Type`, `Content-Disposition`, `HEAD`, `GET`, `OPTIONS`; output totals = inner episode; correct `Content-Length`, `Content-Range`; `If-Range` not claimed for ZIP |

Full inner-episode output can occur when no `Range` or full range requested; **full-pack output
isn’t added.** Source `Content-Type`, source body, source `Content-Type`, source secrets, presigned
query + original signed query aren’t forwarded. Safe output `Content-Disposition`. `Content-Type`
follows inner extension. `Cache-Control: private, no-store`. `Content-Range`, `Content-Length`,
`Accept-Ranges`. Source saved headers remain server-side + encrypted + SSRF-checked + token-scoped
on every hop + output read + redirect. **30-second in-memory directory cache** only; no media;
hashed key; no `memory` persistence.

### Routes + ids

```text
GET /<token>/catalog/series/directstream-zip.json
GET /<token>/meta/series/directstream-zip:<id>.json
GET /<token>/stream/series/directstream-zip:<id>:<season>:<episode>.json
GET /<token>/zip-play/<id>/<season>/<episode>

directstream-zip:<id>
directstream-zip:<id>:<season>:<episode>
nuvio://series/directstream-zip:<id>
```

### Checked sample

Read-only authorized **Trinity** `.zip`; no presigned URL + no full pack/inner-media download:

```text
single-disk ZIP64 · ~4.88 GiB · 7 stored .mkv · Season 1 · Episodes 1–7
S01E01–S01E07 · Trinity S01E01…S01E07 · Matroska
32-byte output range + Matroska magic
```

Rendered Nuvio + codec + audio + subtitle + actual output + inner truth + TMDB + matching checked
separately. No full rendered-output claim.

---

## How it works

```mermaid
flowchart LR
    U[User] --> A[Nuvio DirectStream]
    A --> I[SSRF-safe inspection]
    I --> D[(Postgres + encrypted metadata)]
    A --> T[TMDB movie + TV]
    A --> N[Nuvio]
    N -->|manifest + catalog + meta + stream| A
    A --> S[Original + Range output]
    A --> Z[DirectStream ZIP per-episode]
    T --> N
    S --> N
    Z --> N
```

1. Create private library; generate token; SHA-256 token storage; token rotation; `httpOnly` session;
   `Authorization: Bearer`.
2. Paste authorized URL; inspect HEAD + tiny ranged GET only when needed; classify honestly;
   sanitize; encrypt headers; inspect; reuse; match title + year + type.
3. Render `nuvio://` + full `name`,`title`,`description`, `poster`, `logo`, `background`,
   `releaseInfo`, `badges`, `qualityTags`, `audioLanguages`, `subtitleLanguages`, `app_extras`,
   `cast`, `director`, `writer`, `crew` when available; `Not reported`.
4. Stream original; proxy safe ranges; ZIP list + stream individual episode only. No hidden output.

---

## Routes + protocol

### Nuvio

```text
/<token>/manifest.json
/<token>/configure
/<token>/catalog/movie/direct-links.json
/<token>/catalog/movie/direct-links/skip=50.json
/<token>/catalog/series/directstream-playlist.json
/<token>/catalog/series/directstream-zip.json
/<token>/meta/movie/directstream:<id>.json
/<token>/meta/movie/<nuvioTitleId>.json
/<token>/meta/series/directstream-playlist.json
/<token>/meta/series/directstream-zip:<id>.json
/<token>/meta/series/<episodeId>.json
/<token>/stream/movie/directstream:<id>.json
/<token>/stream/movie/<nuvioTitleId>.json
/<token>/stream/series/<episodeId>.json
/<token>/stream/series/directstream-playlist:1:<episode>.json
/<token>/stream/series/directstream-zip:<id>:<season>:<episode>.json
/<token>/play/<id>
/<token>/zip-play/<id>/<season>/<episode>
```

`.zip` uses `nuvio://series/directstream-zip:<id>`; other saved media uses
`nuvio://movie/directstream:<id>`. `DirectStream Playlist` ids `directstream-playlist:1:<episode>`.
**Add Direct Link** per title + episode; attached + rendered first; no `idPrefixes`; no `stremio://`.
Safe identical `404`, `Cache-Control: private, no-store`, `Referrer-Policy: no-referrer`,
`X-Content-Type-Options: nosniff`, `X-Robots-Tag: noindex,nofollow`, `ADDON_CORS`, `OPTIONS`.
**Compatibility proxy:** `Range`, `If-Range`, `Accept`, `Content-Range`, `Content-Length`,
`Content-Type`, `Content-Disposition`, `Accept-Ranges`, `ETag`, `Last-Modified`, `no-store`, safe
header filtering; `Set-Cookie`, `WWW-Authenticate`, source-secret + arbitrary + hop-by-hop strip;
`POST /play` not offered; `GET`, `HEAD`, `OPTIONS`.

### Config API

```text
POST   /api/libraries
POST   /api/library/session
GET    /api/library
GET    /api/library/install
POST   /api/library/rotate
POST   /api/library/logout

GET/POST          /api/links
GET/PATCH/DELETE  /api/links/[id]
POST              /api/links/[id]/inspect
POST              /api/test-link
POST              /api/title-streams
GET               /api/health
```

Cookie or `Authorization: Bearer <token>`. `POST /api/links` `{url,displayName,headers,
proxyEnabled,exposeHeaders,reuseExisting}`. `reuseExisting` returns `reused`. `POST /api/title-streams`
`{type:"movie"|"series",id,url}`. `GET /api/health`. Full protocol:
[docs/PROTOCOL-NOTES.md](docs/PROTOCOL-NOTES.md).

---

## Tech stack

- **App:** Next.js 15 · React 19 · TypeScript · Tailwind
- **Data:** Postgres · `pg` · repository · migrations · AES-256-GCM + AAD · encrypted headers
- **Validation:** Zod · SSRF · DNS pin + safe redirects · `safeRequest` · `INSPECT_BODY_CAP_BYTES =
  64 * 1024` · bounded reads + output
- **Metadata:** TMDB · release-name · `source-quality-tags` · `source-language-hints`
- **Media:** original range + proxy · **DirectStream ZIP stored + DEFLATE + ZIP64** · no transcode
- **Tests:** Vitest · lint · typecheck · migration · build · CI

---

## Quick start

```bash
git clone https://github.com/paatrickjaane/nuvio-directstream.git
cd nuvio-directstream
npm ci
npm run gen:key
cp .env.example .env       # Windows: copy .env.example .env
# DATABASE_URL + HEADERS_ENCRYPTION_KEY + APP_URL + optional TMDB key/token
npm run db:migrate
npm run dev
npm run lint
npm test
npm run build
```

### Environment

```dotenv
DATABASE_URL=
HEADERS_ENCRYPTION_KEY=
APP_URL=https://nuvio-directstream.vercel.app
TMDB_API_TOKEN=
TMDB_API_KEY=
PUBLIC_SHARED_ADMIN_TOKEN=   # optional private owner token; not public
DATABASE_SSL=auto
PROXY_TIMEOUT_MS=280000
TEST_DATABASE_URL=
DEV_MEMORY_REPOSITORY=
```

- **Node 20.19+**; Node 22 LTS; Postgres; generated key `npm run gen:key`
- `HEADERS_ENCRYPTION_KEY`: `base64:…`, 64 hex, plain base64; secret; stable when restoring
  encrypted data; don’t share + don’t print; don’t commit `.env`
- `DATABASE_SSL`: `auto`, `require`, `disable`, `no-verify`
- `PROXY_TIMEOUT_MS`; `APP_URL`; `TMDB_API_TOKEN`; `TMDB_API_KEY`; `TEST_DATABASE_URL`
- `DEV_MEMORY_REPOSITORY=1` **development only**; no production memory + no filesystem + no
  production memory fallback + no `DATABASE_URL` no DB
- No key, DB URL, raw token, presigned URL, source-header value, `X-Amz-*`, `X-Amz-Signature`,
  `X-Amz-Credential`, `X-Amz-Date`, `X-Amz-Expires`, `X-Amz-SignedHeaders`, repo secret printing
- Revoke + rotate shared secrets + presigned URLs

---

## Deploy

### Vercel

1. Import repo.
2. `DATABASE_URL`, `HEADERS_ENCRYPTION_KEY`, `APP_URL`.
3. Optional `TMDB_API_TOKEN` / `TMDB_API_KEY`.
4. `npm run db:migrate`.
5. Redeploy.
6. `GET /api/health`.
7. Add **the same generated token-scoped manifest URL shown above**; replace `<token>`.
8. Test movie + series + episode + ZIP64 + playlist + per-title + range + rendering + TMDB + artwork
   + logo + tags + proxy + `HEAD`,`416`,`Content-Range`,`Content-Length`,`Accept-Ranges`,`Content-Type`.

### Self-host

```bash
npm ci
npm run db:migrate
npm run build
NODE_ENV=production npm run start
```

Set `APP_URL`, TLS reverse proxy, `proxy_buffering off`, `X-Forwarded-Proto`, `X-Forwarded-Host`;
preserve `Range`, `Content-Range`, `Content-Length`, `Accept-Ranges`, `Content-Type`, streaming.
Backup `pg_dump` + restore `pg_restore` + verify; preserve DB + key + token + encrypted headers +
migrations + applied `schema_migrations` + data. No reset + no forced audit + no `git checkout`, no
`git reset`, no `git clean`, no `git add -A`, no DB replace unprepared. `PM2` optional.

### Honest platform limits

Vercel + Node + source + output + response + duration + timeout + memory + bandwidth + large-file +
seeking + range + `Content-Range` + `Content-Length` + renderer + Nuvio + app cache + network +
client + source + output + OS + display + hardware + codec + audio + subtitle + full output +
container + platform limits. Full pack not read; per-episode + range doesn’t erase platform
restrictions. Direct original doesn’t touch Vercel streaming; proxy + ZIP do. DEFLATE re-inflation
+ source reads + scattered seeks cost. No VPS added. No app patch.

---

## Security

- **SSRF every hop:** public + validated DNS + pinned + rechecked + re-resolved + every hop +
  inspection + scan + output + redirect; HTTP/HTTPS; reject username/password; reject private +
  loopback + link-local + CGNAT + reserved + multicast + metadata + private IPv4/IPv6 + mapped +
  ambiguous numeric + DNS rebinding + mixed DNS + private + insecure downgrade; max 5; sensitive
  cross-origin strip; no accidental secret output; no arbitrary reads
- **Honest inspection:** `unsupported`, `unknown`, `expired`, `auth_required`, `unreachable`,
  `possibly_compatible`, `ready`, `Not reported`; inspection doesn’t verify inner output + actual
  codec + audio/subtitle + contents + rendered output
- **Saved headers:** sanitized; encrypted; server-side; link-ID AAD; no leak; only explicit
  **Send headers to player** output; no proxy + player-header conflict
- **Token + output safety:** `no-store`, `no-referrer`, safe `404`, no token query + no secrets,
  `Content-Disposition`, safe CORS + response headers + rate limiting

---

## Persistence + migrations + dormant legacy

**No production memory. No filesystem.** `Postgres`. `schema_migrations`. Migrations
`0001_init`, `0002_title_streams`, `0003_tmdb_metadata`, `0004_cloudflare_transcode`.
`0004_cloudflare_transcode` **dormant legacy**; no output; no provider; no `ensureTranscode`,
`enqueueTranscode`, `refreshTranscode`. No `DirectStream Transcode`. No README migration. CI
`npm ci`, lint, `npm run db:migrate`, `npm test`, `npm run build`. **Current checked result: 142
passed, 1 skipped.** Real-device + Nuvio + source + rendered output + TMDB + watch-party + actual
output + screenshots + production manual acceptance separate. No test not run called passed.

---

## Honest limits

- No universal rendered `4K`, `DS4k`, `RM4k`, `Dolby Vision`, HDR, `AV1`, HEVC, `10-bit`, `MULTi`,
  `Dual Audio`, `480p`, `WEB-DL`, `1080p`, `2160p`, `720p`, `HEVC`, `x265`, `H.265`, `VP9`,
  `DTS`, `TrueHD`, `Atmos`, original bitrate, audio/subtitle + output + watch-party + auto-play
- `.zip` not `.rar`, `.7z`, `.nzb`, `.torrent`, `.iso`, BDMV, `.zip`, `.zip` inside `.zip`,
  nested + encrypted + multi-disk + invalid + separate + `fileIdx` + `fileMustInclude` + remux +
  transcode + extraction + cache + full pack + full episode; `.mkv`, `.mp4`, `.webm`, `.avi`, `.zip`
  conversion not added; `.zip`, `.rar`, `.7z`, `.nzb`, `.torrent`, `.iso`, BDMV not bundled
- DEFLATE not efficient random access; re-inflation; stored ZIP64 best; no efficient random access
  unless stored + source + renderer + network + Nuvio permit; no disk cache
- Browser `window.close` can be blocked; no duplicate tabs created; close manually; no `nuvio://`
  handler no app launch; no `stremio://`
- Nuvio `VodCache`, `OpeningOverlay`, `CacheDataSource`, renderer + app cache independent; regular
  **buffering speed + logo reveal + `progress` + speed** need Nuvio app patch; P2P speed not
  regular; no app change
- TMDB generated + saved + matching + `Not reported` + verified-tag disclaimers; no invented data
- HLS/DASH not rewritten + validated; no `DirectStream Movi`; no `DirectStream Transcode`; no
  `idPrefixes`; no `stremio://`; no Nuvio app patch; no rendered `Not reported` contradiction

---

## Docs + contributing + license

- [Protocol notes](docs/PROTOCOL-NOTES.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)
- [Manual acceptance](docs/MANUAL-ACCEPTANCE.md)
- [Security](SECURITY.md)
- [License](LICENSE)

Contribute: fork + branch + tests + accurate docs + `npm run lint`, `npm test`, `npm run build`;
**bump patch version** + sync package + lock + `APP_VERSION` + header + `docs/PROTOCOL-NOTES` +
`tests/addon` + change set. Never commit secrets + raw presigned URLs + token + key + source-header
value. **MIT © 2026.** Not affiliated with Nuvio or Stremio.
