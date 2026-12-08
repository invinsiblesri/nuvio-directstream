# Troubleshooting

Start with **Dashboard → Settings → Deployment health** and `GET /api/health`. It reports the
database, encryption key, runtime, and proxy timeout without leaking secrets.

## "The database is not configured" (503)

`DATABASE_URL` is missing or empty in the running process.

1. Add it to the host's environment (Vercel: Project → Settings → Environment Variables).
2. Apply the schema once: `npm run db:migrate`.
3. Redeploy or restart so the new variable is loaded.

A production build never falls back to memory. In development you can preview the UI with
`DEV_MEMORY_REPOSITORY=1 npm run dev`, but that data disappears on restart and must not be used for
real libraries.

## "The database did not answer"

`/api/health` shows `configured: true, reachable: false`.

- Verify the host, port, database name, and password.
- Serverless hosts usually need the pooled connection string (Supabase port 6543, Neon pooler).
- If the provider requires TLS, keep `DATABASE_SSL=auto` or `require`. Use `no-verify` only when the
  certificate is self-signed and you trust the network.
- Check IP allow-lists or "network restrictions" in the database dashboard.
- Run `npm run db:migrate` from a machine that can reach the database.

## "Request headers cannot be saved" / encryption key missing

`HEADERS_ENCRYPTION_KEY` is absent or not exactly 32 bytes.

```bash
npm run gen:key
```

Paste the whole output (`base64:…`) into the environment. Links without headers still work.
If you changed the key, restore the old one or re-enter the headers for affected links. The UI shows
**Stored headers unreadable** from the stream route in that case.

## Install URL returns 404 in Nuvio

- The token path must be exact: `https://host/<43-char-token>/manifest.json`.
- Unknown, missing, and rotated tokens all return the same 404 by design.
- Check that `APP_URL` (if set) matches the host you are actually using. A mismatch produces install
  URLs for the wrong origin.
- Try the manifest URL in a browser. You should see JSON, never an HTML login page.
- If you rotated the token, re-install Nuvio with the new URL from Settings.

## Catalog is empty in Nuvio but links exist in the dashboard

- Nuvio caches addon responses. Remove and re-add the addon, or restart the client.
- Confirm the link is saved (not merely tested) and appears on `/dashboard`.
- Check the token in the install URL belongs to the same library you are editing.
- `GET /<token>/catalog/movie/direct-links.json` in a browser should show the `metas` array.

## "Needs proxy" badge

The link has saved request headers, but neither the compatibility proxy nor player-header mode is
enabled. Nuvio would fetch the URL without those headers and fail. Open the link and choose:

- **Compatibility proxy** — this server forwards the request with headers.
- **Send headers to player** — Nuvio receives the header values and must honor them.
- Remove the headers if the origin is actually public.

## Proxy returns 429

The library hit the proxy rate limit (1000 requests per 5 minutes, per library). Wait for
`Retry-After`, or use direct playback. A player that opens many range requests can consume the
budget quickly.

## Proxy returns 502 / playback stalls on Vercel

- The upstream origin timed out, refused the request, or the file is too large for the hosting
  plan's response limits.
- Try direct mode. This is the primary supported mode.
- Self-host if you need large-file proxying; configure `proxy_buffering off` in nginx.
- If the origin requires a cookie set by a previous response, DirectStream does not maintain an
  origin session. Use a bearer/API token instead.

## Playback fails although the link says "Ready"

`ready` means the origin declared a video media type and responded. It does not prove the device can
decode the codec. Check `mime`, container, audio codec, and whether the file is fragmented/streamable.
Re-inspect after any origin change.

## Link status "Expired" or "Unreachable"

- **Expired:** HTTP 404/410. Signed URLs often expire; add a freshly signed URL.
- **Unreachable:** DNS/TLS/timeout failure. Verify the host is public and online.
- **Auth required:** HTTP 401/403. Save the required header and select a playback mode.
- **Unsupported:** the origin returned HTML or a non-media content type. This is usually a player
  page, not a direct file.

## SSRF block on a legitimate URL

Private, loopback, link-local, CGNAT, multicast, and reserved addresses are intentionally blocked,
including redirects that land on them. If your media is on a LAN, expose it through a public HTTPS
endpoint; do not weaken the guard. The test-only allowlist cannot be enabled in production.

If a public URL is blocked:

- Confirm it resolves to a public unicast address.
- Remove decimal/octal/hex IP forms; use a normal hostname.
- Smaller CDNs occasionally rotate to a private address in an internal redirect; use the final public
  origin URL instead.

## "Sign in again" after a restart or rotation

- Rotating the token invalidates the old cookie on that device. Sign in with the new token.
- Clearing cookies signs you out. The library and links are unaffected.
- Multiple browsers can be signed in with the same token; rotation affects all of them.

## Health says "In-memory preview (development only)"

You started `npm run dev` with `DEV_MEMORY_REPOSITORY=1` and no `DATABASE_URL`. This is local-only
and data is lost when the process exits. Set `DATABASE_URL` and run the migration for real data.

## Still stuck

Open an issue with:

- the failing route or button;
- the exact status code and response body (never include your token or header values);
- `/api/health` output with `DATABASE_URL` redacted;
- whether the deployment is Vercel or self-hosted.
