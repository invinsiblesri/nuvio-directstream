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
  "version": "0.1.10",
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

### External transcode source (optional: Bunny preferred, Cloudflare fallback)

When Bunny Stream (`BUNNY_STREAM_API_KEY` + `BUNNY_VIDEO_LIBRARY_ID`) is configured it is preferred;
otherwise `CLOUDFLARE_STREAM_API_TOKEN` (Stream Write/Edit) + `CLOUDFLARE_ACCOUNT_ID` are used.
Eligible links are copied to the provider in the background. Once the provider reports `ready`, the
stream response includes a second item beside the original:

```json
{
  "name": "DirectStream Transcode",
  "title": "Sintel Trailer (2006)",
  "description": "Bunny Stream · 1080p H.264/AAC · Transcoded",
  "url": "https://<cdn-host>/<video-id>/playlist.m3u8"
}
```

Links with saved request headers are skipped so saved header values are never forwarded to a third
party. The original direct/proxy source is always preserved. For Bunny, direct playlist access in
native apps requires Token Authentication / Block Direct URL File Access to be off in the library
security settings (otherwise playlists return 403).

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
