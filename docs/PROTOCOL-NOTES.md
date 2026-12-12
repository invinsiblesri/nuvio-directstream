# Nuvio protocol notes

Last verified: 2026-12-08. Nuvio speaks the Stremio addon protocol; these notes cover only the parts
DirectStream implements. Where the Nuvio UI differs from Stremio, the behavior below is the one that
was checked against Nuvio's documentation.

## Install URL and deep link

```
manifest:  https://your-host/<token>/manifest.json
deep link: nuvio://your-host/<token>/manifest.json
```

The deep link keeps the host, port, and path and only swaps the scheme. Token-less manifest URLs are
deliberately unsupported: `/manifest.json` returns the same `404` body as an unknown token so token
probing learns nothing.

`behaviorHints.configurable: true` makes Nuvio offer a **Configure** action that opens
`https://your-host/<token>/configure`, not `https://your-host/configure`. The token-scoped page lets
you paste one direct media URL and press **Play**. It saves the link, then returns to Nuvio and tries
to open `nuvio://movie/directstream%3A<linkId>`. Press Play inside Nuvio if playback has not started.

## Manifest

```json
{
  "id": "io.github.invinsiblesri.nuvio-directstream",
  "version": "0.1.25",
  "name": "Nuvio DirectStream",
  "description": "Play authorized direct media links from your own library…",
  "logo": "https://your-host/brand/logo.png",
  "types": ["movie", "series"],
  "resources": ["catalog", "meta", "stream"],
  "catalogs": [
    {
      "type": "movie",
      "id": "direct-links",
      "name": "Direct Links",
      "extra": [{ "name": "skip" }],
      "pageSize": 50
    }
  ],
  "behaviorHints": { "configurable": true }
}
```

- `types` includes `movie` and `series`. DirectStream does not invent or replace existing title
  metadata; it adds source options to Nuvio's existing movie/series/episode pages.
- `idPrefixes` is intentionally omitted so arbitrary Nuvio title ids can request an add-on source.
  `directstream:<id>` remains used only for DirectStream's own Direct Links catalog.
- `pageSize` is 50; `skip` is advertised as the only catalog extra.

## Catalog

```
GET /<token>/catalog/movie/direct-links.json
GET /<token>/catalog/movie/direct-links/skip=50.json
```

The whole extras string is one path segment. Nuvio may URL-encode it, e.g.
`skip%3D50`; the route decodes each segment before parsing, so both forms work. `skip` is clamped to
0–100000 and non-numeric values fall back to 0.

Response:

```json
{
  "metas": [
    {
      "id": "directstream:9f8c8a18-…",
      "type": "movie",
      "name": "Sintel Trailer (2006)",
      "poster": "https://your-host/brand/posters/poster-3.jpg",
      "posterShape": "poster",
      "background": "https://your-host/brand/background.jpg",
      "description": "media.w3.org · Ready · video/mp4 · 4.17 MB"
    }
  ]
}
```

Only metadata lives here. Header values, origin cookies, and signed query strings are never included.

## Meta

```
GET /<token>/meta/movie/directstream:<linkId>.json
```

The metadata description contains the source host, honest status, MIME/size, range support, header
count (never values), playback mode, inspection time, and the explicit caveat that codecs/audio/
subtitles were not inspected.

When TMDB metadata is available, the meta object also emits `poster`, `logo`, `background`,
`releaseInfo`, plus Nuvio-compatible `cast`, `director`, `writer`, and `app_extras` (cast photos/
characters and crew jobs). This metadata applies to DirectStream-provided titles; a stream-only
attachment does not replace metadata/artwork supplied by another addon.

TMDB lookup searches both **movie** and **TV series**. Release-group tags, season/episode markers,
resolution/source/audio/dub tags, and other release noise are removed from query titles; explicitly
reported release tags aren’t turned into verified inner-episode facts. DirectStream ZIP series also
try TMDB for saved `.zip` packs, preferring already-saved artwork and falling back to TMDB poster,
backdrop, logo, description, release year, cast, crew, director, and writer fields when available;
otherwise generated artwork and `Not reported`/unverified output remain honest.

## Stream

Own Direct Links catalog:

```text
GET /<token>/stream/movie/directstream:<linkId>.json
```

Existing Nuvio titles and episodes:

```text
GET /<token>/stream/movie/<nuvioTitleId>.json
GET /<token>/stream/series/<nuvioEpisodeId>.json
```

The own-link route returns the saved stream. Every movie/series request also returns an **Add Direct
Link** source. Attached streams for that exact title/episode are returned before it.

### Per-title and per-episode **Add Direct Link**

An unattached title returns:

```json
{
  "streams": [
    {
      "name": "DirectStream",
      "title": "Add Direct Link",
      "description": "Paste an authorized URL · streamed, not downloaded · movie & series",
      "externalUrl": "https://your-host/<token>/configure?type=movie&id=tt1234567"
    }
  ]
}
```

For series, `type=series` and `id` is Nuvio's episode id (normally `<seriesId>:<season>:<episode>`).
Selecting the source opens a token-scoped **Enter URL + Play** page. Play calls:

```text
POST /api/title-streams
{ "type": "movie" | "series", "id": "<nuvioId>", "url": "https://…" }
```

It uses the same SSRF guard, inspection caps, duplicate reuse, original URL, optional saved headers,
and direct/proxy playback model. `title_streams` stores only an association `(library, type, id,
link_id)`, **not media bytes**. Multiple URLs can be attached to one title/episode. Returning to
Nuvio lists the source; Nuvio itself starts/offers playback, buffers ranges, and checks codecs. No
documented Nuvio addon deep link forces automatic playback.

### Conditional authorized HubDrive / HubCloud source resolution

Regular + per-title + per-episode + edited source URLs first call `resolveHubSourceUrl`. Only on
recognized HubDrive `/file`, `/drive`, `/video`, `/packs`, `/pack`, HubDrive + HubCloud pages does
it inspect **already source-emitted** `hubcloud.php`, `Generate`, `Download Link`, `hubcloud`, simple
non-obfuscated links + emitted mirrors. `hubcloud.php` generated pages may expose source-emitted
Cloudflare R2, `workers.dev`, direct-download, FSL + other mirrors. No ad-gate + obfuscated JS +
`homelander`, `FlareSolverr`, `curl_cffi`, TLS impersonation, `turnstile`, proxy/VPN, hardcoded key,
DRM/auth + source restriction bypass; no unauthorized scraping. Require explicit permission +
provider/site/source terms + copyright + rendered output.

HTML reads are capped `INSPECT_BODY_CAP_BYTES`. Source-emitted candidates incl. output extensions
`.mkv`, `.mp4`, `.m4v`, `.webm`, `.mov`, `.avi`, `.wmv`, `.flv`, `.ts`, `.m2ts`, `.m2t`, `.mpg`,
`.mpeg`, `.zip` are checked independently. With saved/sanitized `Referer`, `User-Agent`, `Origin`,
`Accept`, `Cookie`, `Authorization`, `Range`, other headers when applicable, send `Range: bytes=0-0`.
Require `GET` `206`, `Content-Range`, `Content-Length`, `Content-Type`, `Accept-Ranges`, correct
range totals + output `Content-Disposition`/filename + extension when exposed; verify one output byte,
not full media. `HEAD`, `GET`, `OPTIONS`, `Range`, `416`, `Content-*`, CORS + rendered output + expiry
remain separate verification. Reject `.rar`, `.7z`, `.nzb`, `.torrent`, `.iso`, BDMV, `.m3u8`,
`.mpd`, nested packs, `.zip` inside `.zip`, separate audio/video, incorrectly matching outputs;
actual supported `.zip` output uses **DirectStream ZIP** per-episode scanner + matching + `ZIP64`,
not arbitrary pack expansion.

Unverified + ordinary + unsupported sources pass through unchanged. `safeRequest` SSRF validation
applies every request + redirect + output read; saved headers remain encrypted + server-side + AAD +
not exposed + not printed. Generated output reuses original + proxy + TMDB + artwork + release tag +
`Not reported`, series + per-episode + ordered output + `DirectStream Playlist`, per-title +
per-episode **Add Direct Link**, `DirectStream`, `DirectStream Proxy`, `DirectStream Playlist`,
`DirectStream ZIP`. No full rehost + no full download + no full pack + no transcode/remux + no
`fileIdx`, `fileMustInclude`, `sourceAudioUrl`, app patch. **Send headers to player** conflicts with
proxy. **Public** shared remains read-only + curated private shared content; no shared source secrets.

### Direct mode (default, no saved headers)

```json
{
  "streams": [
    {
      "name": "DirectStream",
      "title": "Sintel Trailer (2006)",
      "description": "video/mp4 · 4.17 MB · Ready",
      "url": "https://media.w3.org/2010/05/sintel/trailer.mp4",
      "behaviorHints": { "filename": "trailer.mp4", "videoSize": 4372373 }
    }
  ]
}
```

### Compatibility proxy mode

`url` becomes `https://your-host/<token>/play/<linkId>`. The proxy:

- requires the token path segment to authenticate;
- decrypts saved headers only in server memory;
- forwards the `Range` header and preserves `206`/`Content-Range`;
- strips origin `Set-Cookie`, `WWW-Authenticate`, and hop-by-hop headers;
- caps how long the upstream request may run.

### DirectStream ZIP series

An authorized saved `.zip` link can expose a **DirectStream ZIP** series. The scanner reads only ZIP
metadata and local headers with HTTP `Range`, including the end-of-central-directory record, central
directory, and per-entry local headers; it never downloads the full archive. Supported packs contain
**individually complete video episodes**, not videos requiring extraction from another container,
separate audio/video merging, disc images, nested archives, or other preparation.

- Inner video extensions include `.mkv`, `.mp4`, `.m4v`, `.webm`, `.mov`, `.avi`, `.wmv`, `.flv`,
  `.ts`, `.m2ts`, `.m2t`, `.mpg`, `.mpeg`; actual codec/container support remains up to Nuvio.
- Entries can use ZIP **stored** (`method=0`) or **DEFLATE** (`method=8`) compression. Encrypted
  entries, other compression methods, multi-disk archives, truncated/corrupt directories, and values
  beyond JavaScript’s safe-integer range aren’t supported.
- Standard ZIP and **single-disk ZIP64** are supported, including ZIP64 EOCD + locator, 64-bit entry
  sizes/offsets, per-entry `0x0001` extra fields, packs larger than 4 GiB, and per-episode sizes/
  offsets larger than 4 GiB. Stored ZIP64 entries provide direct range streaming. The actual pack’s
  ZIP64 directory and an inner stored `.mkv` range were checked read-only.
- Episode matching recognizes `SxxEyy`, `1x01`, `Episode`, `Season … Episode`, common separators,
  and season/episode numbering. Entries without explicit numbering are listed in natural filename
  order only when no explicitly numbered episodes are present. Entries aren’t content-scanned to
  discover episodes hidden inside other containers, and title matching doesn’t invent missing packs.
- Series `name`, full episode `title`, `season`, `episode`, `thumbnail`, `poster`, `background`, and
  optional artwork use source/filename/TMDB fields when supplied; `Not reported` isn’t replaced with
  invented metadata. Release-tag badges and language hints remain **source-name hints, unverified**
  against inner audio, subtitles, video, output, or playback. `DS4k`, `RM4k`, `4K`, `HDR`, `AV1`, and
  similar tags don’t prove those properties.
- Selecting episode ids shown as `directstream-zip:<linkId>:<season>:<episode>`
  returns a separate token-scoped source URL:
  `GET /<token>/zip-play/<linkId>/<season>/<episode>`. The id form is
  `directstream-zip:<linkId>:<season>:<episode>.json` on the addon `stream` route.
- Only that episode’s bytes are read. No full ZIP pack or full episode is written to disk or rehosted;
  no other episodes are inflated. The full pack isn’t downloaded, but streaming an inner episode
  without a byte-range request streams that episode to the client.
- **Stored entries:** requested inner byte ranges map directly to source byte ranges. Full-episode
  requests stream just that stored episode. `Content-Range` totals describe the inner episode, not
  the ZIP archive.
- **DEFLATE entries:** each requested output range is produced by inflating only that episode from
  its compressed data start and discarding output before `Range.start`. This supports ranges and
  `Content-Length`, but repeated scattered seeks re-read compressed prefixes and re-inflate output
  prefixes; seeking isn’t efficient random access. No temporary per-episode cache/extraction is
  created. No full-download or VPS claim is made.
- `GET` and `HEAD`; `Range: bytes=…`; `206` partial responses; `Content-Range`, `Content-Length`,
  `Accept-Ranges: bytes`, `Content-Type`, safe `Content-Disposition`, `416` + `Content-Range:
  bytes */<size>`, `Range`-less `200`; unknown ids/tokens receive the normal token-safe `404`.
- `Content-Type` follows the inner extension. Source `Content-Type`, source body, saved headers, and
  original signed query credentials aren’t forwarded. Saved request headers remain encrypted at rest,
  are decrypted only in server memory for source scanning + episode reads, are applied on every
  upstream hop under SSRF protection, and aren’t exposed to Nuvio or logs. `Cache-Control` is
  `private, no-store`; CORS safety headers are retained. DirectStream creates no cache. Nuvio’s
  independent optional app-level `VodCache`, when enabled, may cache bytes already read progressively;
  an addon cannot disable it. It does not make this scanner read or extract the full pack. Playback
  is progressive; whether a full episode is eventually read depends on what Nuvio requests and whether
  its own cache fills, not on a DirectStream whole-pack download.
- **`.rar`, `.7z`, `.nzb`, `.torrent`, `.iso`, BDMV, `.zip` inside `.zip`, `.zip` entries needing
  transcode/remux, video + audio merging, `fileIdx`, `fileMustInclude`, other episode scans, and
  episode extraction to temporary files aren’t added.** `.zip` does not imply `.rar`/`.7z`, DRM,
  encrypted archive, compressed *individual* video playback, or efficient DEFLATE random seeking.

### No added transcode source

Only the original direct/proxy source and individually renderable ZIP episodes are emitted.
**DirectStream Transcode**, Bunny/Cloudflare output, and any other rendition are not included. Stream
requests do not invoke `ensureTranscode`, enqueue transcoding, or refresh transcoding providers.

### Player headers mode (explicit opt-in)

```json
"behaviorHints": {
  "filename": "protected.mp4",
  "videoSize": 123,
  "notWebReady": true,
  "proxyHeaders": {
    "request": { "authorization": "Bearer …" }
  }
}
```

This is emitted **only** when the user explicitly selects **Send headers to player** for that link.
`notWebReady: true` is required by the protocol whenever `proxyHeaders` is present. The config UI
warns that header values are handed to the player process.

Plain `http://` direct URLs also set `notWebReady: true` because mixed-content web players cannot
load them.

## HTTP headers

Addon routes return:

- `Access-Control-Allow-Origin: *`
- `Access-Control-Allow-Methods: GET, HEAD, OPTIONS`
- `Access-Control-Allow-Headers: *`
- `Referrer-Policy: no-referrer`
- `Cache-Control: private, no-store`
- `Content-Type: application/json; charset=utf-8` (except proxied media)

`OPTIONS` returns `204` for a valid token and the identical `404` for an invalid one. All JSON
responses are non-cacheable so a rotated token cannot leave stale catalog data in a CDN.

## Error parity

Unknown token, missing token, malformed path segment, unknown route, and token-less
`/manifest.json` all return:

```
HTTP/1.1 404
{"error":"not_found"}
```

Hitting a valid token with a valid but deleted link ID also returns that body on meta, stream, and
play routes. Authentication failure is never distinguishable from a missing resource.

## Playback caveats

- The addon cannot force a player to send custom headers. Use **Compatibility proxy** when the
  origin requires them and the player ignores `proxyHeaders`.
- Nuvio does not read the media file to determine codec support. A `ready` status means the origin
  declared a video media type and answered; it is not a guarantee that a device can decode the file.
- HLS/DASH manifests are classified (`possibly_compatible`/`unsupported`) but not rewritten. Segment
  authentication often needs the proxy, and the proxy is designed for progressive media.
