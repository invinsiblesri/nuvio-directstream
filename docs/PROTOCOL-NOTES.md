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
  "version": "0.1.0",
  "name": "Nuvio DirectStream",
  "description": "Play authorized direct media links from your own library…",
  "logo": "https://your-host/brand/logo.png",
  "types": ["movie"],
  "idPrefixes": ["directstream:"],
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

- `types` is limited to `movie`. DirectStream does not invent episodes or series metadata.
- `idPrefixes` prevents the addon from receiving unrelated catalog IDs from other addons.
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

## Stream

```
GET /<token>/stream/movie/directstream:<linkId>.json
```

One stream is returned: the saved link.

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
