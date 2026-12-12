<div align="center">

<img src="docs/directstream-sticker.svg" width="300" alt="Animated Nuvio DirectStream sticker"/>

# Nuvio DirectStream

**Authorized original streams for Nuvio · movie + series + episodes · TMDB · release tags · Range · ZIP64 · no transcoding**

[Add manifest](#-must-add-the-manifest-url) · [Features](#features) · [Sources](#sources) · [DirectStream ZIP](#directstream-zip) · [Install](#quick-start) · [Deploy](#deploy-to-vercel) · [Security](#security) · [Limits](#honest-limits)

</div>

![DirectStream landing page](docs/screenshot-landing.png)

> [!IMPORTANT]
> Only authorized media. **Original streams only.** No rehosting, transcode, remux, DRM/auth
> bypass, full-pack downloading, `stremio://`, `DirectStream Movi`, `DirectStream Transcode`, or
> `idPrefixes`. Rendered output depends on Nuvio + source + network + hardware + codecs.

---

## 🚀 Must add the manifest URL

In Nuvio, open **Settings → Addons → Add addon** and add this **manifest URL**, replacing
**`<token>`** with **your private token**.

### Production

```text
https://nuvio-directstream.vercel.app/<token>/manifest.json
```

Matching Nuvio deep link:

```text
nuvio://nuvio-directstream.vercel.app/<token>/manifest.json
```

**Must-add format**

```text
https://your-host/<token>/manifest.json
nuvio://your-host/<token>/manifest.json
```

### Connect

```text
App:       https://nuvio-directstream.vercel.app
Configure: https://nuvio-directstream.vercel.app/<token>/configure
Dashboard: https://nuvio-directstream.vercel.app/dashboard
```

1. Open `https://nuvio-directstream.vercel.app/configure`, or `/[token]/configure`.
2. **Create library** or sign in.
3. Copy **Install URL** from **Dashboard → Install in Nuvio** or `/dashboard/settings`.
4. Paste `https://nuvio-directstream.vercel.app/<token>/manifest.json` into Nuvio.
5. Add authorized sources; reopen Nuvio + press **Play**.

**No token-less `/manifest.json`.** Unknown + missing + wrong + rotated token + unknown route returns
safe `404`. Keep `<token>`, presigned URLs + saved headers private. **Rotate token** if shared;
old Nuvio installs stop working. Don’t commit real URLs or secrets.

Nuvio **Configure** opens `https://your-host/<token>/configure`; paste URL + **Play**. `.zip` uses
`nuvio://series/directstream-zip:<id>`; other saved media uses `nuvio://movie/directstream:<id>`.
No `stremio://`.

---

## Features

| Feature | What works |
|:--|:--|
| **Original playback** | `DirectStream`; `DirectStream Proxy`; original bytes; safe `Range` / `206` / `416`; `Content-Range`, `Content-Length`, `Accept-Ranges`, `Content-Type`, `Content-Disposition`; `GET`, `HEAD`, `OPTIONS`; no rendition |
| **Movie + series** | Nuvio titles; series episodes; per-episode sources; per-title + per-episode **Add Direct Link**; multiple sources; `nuvio://movie` + `nuvio://series` |
| **DirectStream Playlist** | Ordered saved authorized links as series episodes; not chapters inside one movie; `DirectStream Playlist` |
| **DirectStream ZIP** | Supported per-episode output; stored + DEFLATE; standard + single-disk ZIP64; no full-pack read; no extraction |
| **Names + tags** | Full **Title + Year**; `name` + `title`; **70 glowing release-tag badges**; `Not reported`; source tags marked **unverified**; `4K`, `2160p`, `1080p`, `720p`, `HEVC`, `x265`, `H.265`, `10-bit`, `AV1`, `HDR`, `BluRay`, `WEB-DL`, `WEBRip`, `DDP5.1`, `MULTi`, `DS4k`, `RM4k`, `480p`, etc. when explicitly present |
| **TMDB** | Movie + **TV series + cartoon** matching; **poster**, **logo**, backdrop; title + year + `releaseInfo`; **cast + crew**; `app_extras`; `director`; `writer`; `crew`; saved + TMDB + generated fallbacks |
| **UI** | Six mobile-first screens; Add & Play; responsive; poster + logo; single-flight; no duplicate launches; `_self`; `window.close` attempts; Close / Open fallback; honest diagnostics |
| **Proxy headers** | Sanitized; AES-256-GCM at rest; server-side; link-ID AAD; never returned; **Send headers to player** separate explicit opt-in; **Inspect only** |

**`DS4k`** = 4K downscaled. **`RM4k`** = 4K remaster in 1080p. A tag doesn’t prove rendered output.

---

## Sources

### Playable originals

Final authorized **`.mkv`, `.mp4`, `.m4v`, `.webm`, `.mov`, `.avi`, `.wmv`, `.flv`, `.ts`,
`.m2ts`, `.m2t`, `.mpg`, `.mpeg`**, other Nuvio-decodable originals; not HTML/login/download pages,
not web pages, not separate video + audio, not DRM, not transcode-needed sources.

- **Direct** original URL
- **DirectStream Proxy** server fetch + original output + range + safe response headers + saved
  server-side headers
- Source HTTP/HTTPS; reachable; CORS; valid **Range**, `Content-Range`, `Content-Length`,
  `Content-Type`; enough bandwidth + authorization + expiry + renderer + codec + audio/subtitle +
  container support

### Series + episodes

Attach individual episodes, use **DirectStream Playlist**, or use **DirectStream ZIP**. Episode ids
normally `<seriesId>:<season>:<episode>`. No chapters invented. No automatic play + watch-party
claim. No app remux + no separate `sourceAudioUrl` + no `fileIdx` + no `fileMustInclude`.

### Not supported packs

`.rar`, `.7z`, `.nzb`, `.torrent`, `.iso`, BDMV, `.zip` inside `.zip`, nested packs, `.zip` not
containing supported individual videos, encrypted, multi-disk, other compression, truncated/corrupt,
separate audio/video, transcode/remux, `.rar`, `.7z`, `.nzb`, `.torrent`, `.iso`, BDMV.

---

## DirectStream ZIP

### Conditions

An authorized `.zip` must contain **individually complete supported inner videos**.

- **Standard ZIP** + **single-disk ZIP64**
- **Stored `method=0`** + **DEFLATE `method=8`**
- Unencrypted; valid local + central directory + ZIP64 EOCD/locator + `0x0001` extras
- ZIP64 64-bit sizes/offsets; >4 GiB pack + per-episode when safe; source HTTP **Range**
- No ZIP64 values beyond safe integer; no multi-disk; no other method; no nested + no encrypted
- No `.rar`, `.7z`, `.iso`, `.nzb`, `.torrent`, BDMV, `.zip`, `.zip` inside `.zip`
- No separate audio + video; no `fileIdx`, `fileMustInclude`, transcode, remux, disk extraction,
  full pack, rehosting, temporary per-episode cache

### Matching + output

- `SxxEyy`, `S01E01`, `S01.E01`, `S01 E01`, `S01E01`, `1x01`
- `Episode`, `Episode 1`, `Episode.01`, `Episode 01`
- `Season`, `Season 1 Episode 1`, `Season.1.Episode.1`, `Season … Episode`
- Common `_`, `.`, `-`, space + folder/file separators; Season + Episode ordering
- `S01E01`, `S01E02`, `S01E03`, `S01E04`, `S01E05`, `S01E06`, `S01E07`, `SxxEyy`
- `1x01`, `1x02`, `1x03`, `1x04`, `1x05`, `1x06`, `1x07`
- Natural-name fallback when no explicit numbering; unused slots in mixed packs; no invented
  episodes; duplicate + missing honestly handled; `Not reported` preserved

Per-episode `title`, `name`, ordered `season`, `episode`, `thumbnail`, `poster`, `background`,
`logo`, `releaseInfo`, source/release hints, TMDB + generated artwork where available. Output path:

```text
/<token>/meta/series/directstream-zip:<linkId>.json
/<token>/stream/series/directstream-zip:<linkId>:<season>:<episode>.json
/<token>/zip-play/<linkId>/<season>/<episode>

directstream-zip:<linkId>
directstream-zip:<linkId>:<season>:<episode>
```

### Streaming mechanics

**Read only** ZIP tail + EOCD + ZIP64 + central directory + local headers + **selected output**.

| Entry | Range behavior |
|:--|:--|
| **Stored** | Requested inner-episode byte range maps directly to source range; efficient arbitrary seeking if source + Nuvio + network permit |
| **DEFLATE** | Output range inflates only selected episode + discards output before `Range.start`; scattered seeks re-inflate prefixes; no efficient random access |
| Both | `Range`-less `200`; partial `206`; `416`; `Content-Range`, `Content-Length`, `Accept-Ranges`, `Content-Type`, safe `Content-Disposition`, `HEAD`; output totals = inner episode; `Content-Type` follows inner extension |

- Full inner-episode output doesn’t mean full pack; no full pack read; no full episode disk cache;
  no other episode inflation; no VPS; **stored ZIP64** best
- Short **30-second in-memory ZIP directory cache** only; hashed key; no media persistence
- `If-Range` applies to compatibility proxy; ZIP output uses `Range`
- `no-store`, CORS, safe output headers; source `Content-Type`, source body + original signed query
  aren’t forwarded; saved headers server-side + SSRF-checked on every hop + redirect + output read
- **Stored + DEFLATE per-episode output isn’t rendered Nuvio verification**

### Checked sample

An authorized **Trinity** `.zip`, checked **read-only**:

```text
ZIP format:        single-disk ZIP64
Pack size:         ~4.88 GiB
Inner episodes:    7 stored .mkv
Season:            1
Episodes:          1–7
Matching:          S01E01–S01E07 / Trinity S01E01–S01E07
Inner container:   Matroska
Check output:      32-byte range + Matroska magic
Full pack read:    no
Full episode read: no
```

No inner codec + audio + subtitle + rendered output + presigned URL + actual Nuvio test claimed.
Release names can include `1080p`, `WEB-DL`, `MULTi`, `AAC`, `H.265`, `NF`, etc. only when present;
actual output isn’t inferred.

---

## TMDB + release tags

### TMDB setup

```dotenv
TMDB_API_TOKEN=   # TMDB v4 read access token
TMDB_API_KEY=     # TMDB v3 alternative
```

- Cleaned **Title + Year** query; release-group + `SxxEyy` + `1x01` + `Episode` + `Season` +
  resolution + source + audio + dub + quality + other recognized release noise removed where
  recognized; `S01`, `S01E01`, `480p`, `1080p`, `WEB-DL`, `Dual Audio`, `[CN & Nick Dub]`, etc.
  aren’t queried as title noise when recognized
- **Poster + logo + backdrop + artwork**; `image.tmdb.org`, no artwork rehosting
- `releaseYear`, `releaseInfo`, `description`, movie + TV `name`, `title`
- **Cast + crew**; `cast`, `director`, `writer`, `app_extras`, `directors`, `writers`, `crew`;
  Director, Writer, Screenplay, Story, Teleplay, Producer, Editor, Composer, etc. when TMDB has them
- **`Oggy and the Cockroaches`, `Trinity`, `Dual Audio`, `MULTi`, `[CN & Nick Dub]`, `CN Dub`,
  `Nick Dub`, Season 1** aren’t invented; actual `CN & Nick Dub` output requires source/TMDB/rendered
  verification
- Saved artwork first; TMDB second; generated `/title-logo/[id]?name=…`, generated poster +
  background + **generated per-title SVG logo** fallback; generated artwork isn’t TMDB
- **Inspect** re-checks + refreshes; clear prior failed cache where applicable; don’t replace other
  addon title artwork; `Not reported` means no verified value, not rendered failure

### Release tag inventory

**70 total** generated `public/brand/badges/*-glow.png`. Rebuild `npm run assets:quality`.
Explicitly present tags can include `4320p`, `8K`, `4K`, `2160p`, `1440p`, `1080p`, `720p`, `480p`,
`576p`, `360p`, `240p`, `HD`, `FHD`, `UHD`, `SD`, `DS4k`, `RM4k`, `Remux`, `BluRay`, `WEB-DL`,
`WEBRip`, `WEB`, `HDR`, `HDR10`, `HDR10+`, `Dolby Vision`, `HLG`, `SDR`, `10-bit`, `12-bit`,
`8-bit`, `HEVC`, `x265`, `H.265`, `H.264`, `x264`, `AVC`, `AV1`, `VP9`, `VP8`, `XviD`, `DivX`,
`MPEG-2`, `MPEG-4`, `AAC`, `AC3`, `E-AC3`, `DD5.1`, `DDP5.1`, `DTS`, `DTS-HD`, `TrueHD`, `Atmos`,
`FLAC`, `Opus`, `MP3`, `PCM`, `MULTi`, `Dual Audio`, `Multi-language`, `Extended`, `Remastered`,
`Proper`, `Repack`, `IMAX`, `3D`, `Hardsub`, `Criterion`, `Director’s Cut`, `Unrated`.

Audio/subtitle language hints include `English`, `Tamil`, `Multi-language`, etc. **`Not reported`**,
**`Subtitles: Not reported`**, **`Audio languages: Not reported`**, **`Quality tags: Not reported`**,
**`Subtitles: Included; languages not reported`**, **`Subtitles: Included; languages not
reported`** + verified-tag disclaimers. `MULTi-SUBS` doesn’t mean rendered multi-subtitle output.
No tag proves actual rendered audio/subtitles/video + `MULTi`, `Dual Audio`, `4K`, `DS4k`, `RM4k`,
HDR, `AV1`, HEVC, `10-bit`, high bitrate + `Dolby Vision` output.

---

## Protocol

```text
nuvio://
types: movie + series
resources: catalog + meta + stream
nuvio://movie/directstream:<id>
nuvio://series/directstream-zip:<id>:<season>:<episode>
nuvio://series/directstream-playlist:1:<episode>
no stremio://
no idPrefixes
no DirectStream Movi
no DirectStream Transcode
```

### Nuvio routes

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

Catalogs `direct-links`, `directstream-playlist`, `directstream-zip`; `PAGE_SIZE=50`; `skip`.
Source output `description`, `badges`, `qualityTags`, `audioLanguages`, `subtitleLanguages`,
`behaviorHints`, `filename`, `videoSize`, optional `proxyHeaders`. Compatibility proxy `If-Range`,
`Range`, `Accept`, safe `Content-*`, `ETag`, `Last-Modified`, `Cache-Control`, CORS. `POST /play`
not offered; `GET`, `HEAD`, `OPTIONS` only.

### Config API

```text
POST   /api/libraries
POST   /api/library/session
GET    /api/library
GET    /api/library/install
POST   /api/library/rotate
POST   /api/library/logout
GET/POST         /api/links
GET/PATCH/DELETE /api/links/[id]
POST   /api/links/[id]/inspect
POST   /api/test-link
POST   /api/title-streams
GET    /api/health
```

Cookie **or** `Authorization: Bearer <token>`. `POST /api/links` accepts `{ url }`, `displayName`,
headers, `proxyEnabled`, `exposeHeaders`, `reuseExisting`; `POST /api/title-streams` accepts
`{ type: "movie" | "series", id, url }`. `reuseExisting` returns `reused`. **Add Direct Link** per
title + episode; saved headers aren’t returned. Full shapes: [docs/PROTOCOL-NOTES.md](docs/PROTOCOL-NOTES.md).

---

## Quick start

```bash
git clone https://github.com/paatrickjaane/nuvio-directstream.git
cd nuvio-directstream
npm ci
npm run gen:key                 # HEADERS_ENCRYPTION_KEY=...
cp .env.example .env            # Windows: copy .env.example .env
# DATABASE_URL + generated key + APP_URL + optional TMDB_API_TOKEN/TMDB_API_KEY
npm run db:migrate
npm run dev
```

### Environment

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
- `HEADERS_ENCRYPTION_KEY`: generated 32-byte `base64:…`, 64 hex, or plain base64; secret + stable
  when restoring encrypted data; don’t share chat/shared key
- `DEV_MEMORY_REPOSITORY=1` **development only**; production hard-disabled
- No production memory + no filesystem + no `.env` commit + no secret printing

```bash
npm run lint
npm test
npm run build
```

---

## Deploy to Vercel

1. Import repo.
2. `DATABASE_URL`, `HEADERS_ENCRYPTION_KEY`, `APP_URL`; optional TMDB key/token.
3. `APP_URL=https://nuvio-directstream.vercel.app` or your actual origin.
4. `npm run db:migrate`.
5. Redeploy.
6. `GET /api/health`; version + Postgres + encryption + TMDB.
7. **Add `https://nuvio-directstream.vercel.app/<token>/manifest.json`.**
8. `nuvio://nuvio-directstream.vercel.app/<token>/manifest.json`.
9. Test sources + per-episode + playlist + title + artwork + TMDB + release tags + proxy + ZIP64 +
   Range + `HEAD` + `416` + `Content-*` + `Content-Range` + `Content-Length` + `Accept-Ranges`.
10. Check **DirectStream ZIP** + **Add Direct Link** + per-episode + actual rendering in Nuvio.

### Platform honesty

Vercel bandwidth + duration + memory + timeout + response + source + renderer + network + client +
platform size + large-file + seeking limits remain. Full pack isn’t read, but per-episode + range
doesn’t erase them. Direct original doesn’t touch Vercel streaming; **Proxy + ZIP output does**.
DEFLATE scattered seeks + source re-reads + re-inflation cost. **Stored ZIP64** best. No external
VPS added. Source CORS + Range + expiry + saved headers + Nuvio app cache + renderer checked.

### Self-host

```bash
npm ci
npm run db:migrate
npm run build
NODE_ENV=production npm run start
```

Set `APP_URL` + TLS reverse proxy + `proxy_buffering off`; preserve `Range`, `Content-Range`,
`Content-Length`, `Accept-Ranges`, `Content-Type`, streaming; `X-Forwarded-Proto`;
`X-Forwarded-Host`. Preserve `DATABASE_URL`, `HEADERS_ENCRYPTION_KEY`, token + encrypted header +
`schema_migrations` + data + applied migration; `pg_dump` + `pg_restore` + verify; `PM2` optional;
no `git checkout`, `git reset`, `git clean`, `git add -A`, force audit upgrade.

---

## Security

- **SSRF every hop:** DNS resolve + validate + pin + recheck; private + loopback + link-local +
  CGNAT + multicast + reserved + metadata + private IPv4/IPv6 + mapped + ambiguous numeric + DNS
  rebinding + mixed DNS + private targets blocked; HTTP/HTTPS only; username/password in URL
  rejected; manual safe redirects max 5 + revalidation; HTTPS→HTTP blocked; sensitive
  cross-origin header stripping; safe response header allowlist; timeouts; no accidental secret logs
- **Bounded inspection:** HEAD + tiny ranged GET only when needed; `INSPECT_BODY_CAP_BYTES =
  64 * 1024`; no full-file inspection; honest `unsupported`, `unknown`, `expired`, `auth_required`,
  `unreachable`, `possibly_compatible`, `ready`, `Not reported`
- **Tokens:** generated 32-byte; SHA-256; constant-time; raw once; safe `404`; rate limits; token
  rotation; no token query + no secret output; `Cache-Control: private, no-store`; `no-referrer`;
  `nosniff`; `noindex,nofollow`
- **Saved headers:** encrypted AES-256-GCM + AAD + link ID; no config + stream + log + error leak;
  server-side source reads + scans + output; **only explicitly enabled Send headers to player**
  sends request headers to Nuvio; saved-header values otherwise hidden; no arbitrary header forward
- **Content safety:** original source + no rehosting + no secret in docs + no DRM bypass + no
  authentication bypass + no access expansion

---

## Persistence + migrations

**Postgres production**; `DATABASE_URL`; repository interface; no memory in production; no
filesystem; encrypted saved headers + links + token hash + title streams + TMDB + release fields;
no source media. No production secret fallback. `schema_migrations`. `npm run db:migrate`.

Shipped `0001_init`, `0002_title_streams`, `0003_tmdb_metadata`, `0004_cloudflare_transcode`.
**No README migration.** `0004_cloudflare_transcode` dormant legacy schema doesn’t emit output.
No Bunny/Cloudflare + no `ensureTranscode`, `enqueueTranscode`, `refreshTranscode`. Keep backups +
key + token + encrypted data + applied migration + DB + `schema_migrations`. No `DATABASE_URL`:
production data routes return honest `503`, not memory; production build can render.

---

## Honest limits

- Original **rendered output**, codecs, audio/subtitles, HDR, `Dolby Vision`, `4K`, `DS4k`, `RM4k`,
  `RM4K`, `DS4K`, `HEVC`, `x265`, `H.265`, `AV1`, `10-bit`, high bitrate, `MULTi`, `Dual Audio`,
  `480p`, `WEB-DL`, `1080p`, `2160p`, unusual containers/audio, screenshots + real Nuvio + device
  + watch party + auto-play + source + TMDB + actual output all require real testing; no universal
  rendering + source ordering + output claim
- Inspection doesn’t read inner codecs/audio/subtitles; release tags aren’t verified output; `Not
  reported` isn’t invented; source tag + generated artwork + generated logo + TMDB matching don’t
  prove content + rendering + source fidelity; `DS4k`, `RM4k`, `Dual Audio`, `MULTi`, `[CN & Nick
  Dub]`, `CN`, `Nick`, `Dub`, `Oggy and the Cockroaches`, Season 1 sample hints aren’t verified
- `.zip` only supported per-episode stored/DEFLATE + matching + container directory; no `.rar`,
  `.7z`, `.nzb`, `.torrent`, `.iso`, BDMV, `.zip`, nested, encrypted, multi-disk, other method,
  truncated/corrupt, separate audio/video, remux, transcode, `fileIdx`, `fileMustInclude`, disk
  extraction, full pack + full episode cache. No `.mkv`, `.mp4`, `.webm`, `.avi` universal output
- DEFLATE no efficient random access; scattered ranges re-inflate prefixes. Stored best. No
  full-file conversion + no output quality improvement + no DRM
- Nuvio app **`VodCache`** + `OpeningOverlay` + renderer + app settings independent; addon can’t
  disable app cache. Regular **buffering speed + logo reveal `progress` + speed display need
  Nuvio app patch**; P2P speed isn’t regular speed; app `OpeningOverlay` logo reveal `progress`
  isn’t fed for regular output. **No Nuvio app patch**
- Browser `window.close` can be blocked; no duplicate tabs created; close manually; external
  `nuvio://` needs Nuvio + registered scheme; don’t press Play repeatedly
- HLS/DASH not rewritten + fully validated; `DirectStream Transcode` not emitted. Final output +
  title matching + artwork + rendered output + `nuvio://` + `stremio://` prohibited vs supported
  distinctions preserved. No `DirectStream Movi`

---

## Docs + contributing

- [Protocol](docs/PROTOCOL-NOTES.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)
- [Manual acceptance](docs/MANUAL-ACCEPTANCE.md)
- [Security](SECURITY.md)
- [License](LICENSE)

1. Fork + branch.
2. Add tests + docs for actual changes.
3. `npm run lint`, `npm test`, `npm run build`.
4. **Bump patch version** + sync package + lock + `APP_VERSION` + header +
   `docs/PROTOCOL-NOTES` + `tests/addon` + change set.
5. Never commit secrets + raw presigned URLs + source-header values + key + DB + token.
6. Revoke + rotate anything shared.

**MIT © 2026.** Nuvio DirectStream. Not affiliated with Nuvio or Stremio. **Use `nuvio://`, not
`stremio://`.**
