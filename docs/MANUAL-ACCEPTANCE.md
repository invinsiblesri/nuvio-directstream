# Manual acceptance

This file separates what was actually executed in the build environment from what still needs a
human, a real Nuvio client, or real hosting. The UI/test prompt that defines the six product pages
(Home/Dashboard, Add Direct Link, My Library, Link Details, Settings, Help/Diagnostics) and the
section 12 test list arrived after the first build; the matrix below was re-checked against it.

Build environment: Windows, Node 24.11.1, npm 11.6.4, Chrome headless, development server with
`DEV_MEMORY_REPOSITORY=1` (no real Postgres), 2026-12-08.

## Executed and verified

| Area | Check | Result |
| --- | --- | --- |
| Toolchain | `npm install` | 422 packages installed |
| Static checks | `npx tsc --noEmit` | exit 0 |
| Lint | `npm run lint` | no warnings or errors |
| Tests | `npm test` | 14 files, 123 passed, 1 skipped (optional Postgres test) |
| Build | `npm run build` | production build succeeded, 11 static pages generated |
| CI | GitHub Actions `CI` workflow | `verify` job: migration applied, 124 passed / 0 skipped, 11 static pages |
| Accessibility | axe-core 4.14.1, 8 pages × 1440px and 390px | 0 violations after fixing primary-button contrast, icon-button names, description-list structure, heading order, and landmark labels |
| Postgres migration | `npm run db:migrate` against real PostgreSQL 19.0 | `0001_init.sql` applied; second run skipped it (idempotent) |
| Postgres repository | `TEST_DATABASE_URL=... npx vitest run tests/repository.test.ts` | 8 passed, contract test included—no skip |
| Postgres app persistence | Dev server with `DATABASE_URL` (mode `postgres`) | health `ok`; create library `201`, add link `201 ready`, manifest `200`, catalog contained the link; still present after restarting the server |
| UI — landing | `/` desktop 1440px and mobile 390px | rendered, no horizontal overflow |
| UI — configure | `/configure` desktop/mobile, create-library success state | rendered, token shown once, install panel populated |
| UI — home/dashboard | stats, quick add, recent links, install panel | rendered populated; quick-add form submitted and routed to the new link detail |
| UI — my library | `/dashboard/library` search, status filter, sort, pagination | rendered; sort by name issued the expected API query and reordered results |
| UI — help/diagnostics | `/dashboard/help` health, endpoint check, test-link tool, glossary | health rendered; manifest/catalog check and live URL test succeeded |
| UI — add link | `/dashboard/links/new` desktop/mobile, Paste/Clear, header editor, mode picker | rendered with disabled modes until headers exist; Paste and Clear wired; clipboard API surfaced when available |
| UI — detail | populated link, 404 state, source-URL edit, quick actions | inspection facts, edit form re-inspected on URL change, Open/Copy/Copy playback actions, danger zone, error state |
| UI — settings | identity, install, health, rotate, sign out | rendered; health showed memory preview |
| Real inspection | Added `https://media.w3.org/2010/05/sintel/trailer.mp4` through the running app | `201`, status `ready`, `video/mp4`, 4.17 MB, host `media.w3.org` |
| Session | Create library via UI | httpOnly cookie set; dashboard authenticated |
| Proxy | Range request through handler against local test origin | `206`, `Content-Range`, `Accept-Ranges`, body length 4 |
| Header safety | Proxy response headers | origin `Set-Cookie`/`WWW-Authenticate` stripped |
| 404 parity | Missing/wrong token, unknown route, token-less manifest | identical `{"error":"not_found"}` |
| CORS | Addon OPTIONS/GET | `Access-Control-Allow-Origin: *`, `OPTIONS` 204 for valid token |
| Header vault | Round-trip, tamper, AAD swap, wrong key | automated tests pass; values absent from config/stream responses |

## Automated test coverage

| Requirement | Test file |
| --- | --- |
| Token format/hash/constant-time compare/rotation | `tests/token.test.ts`, `tests/addon.test.ts` |
| Wrong and missing token return identical 404 | `tests/addon.test.ts` |
| SSRF ranges, IPv4-mapped IPv6, decimal/octal/hex, DNS rebinding, pinned lookup, test allowlist disabled outside tests | `tests/ssrf.test.ts` |
| Redirect to private address blocked, max 5 hops, HTTPS→HTTP downgrade | `tests/ssrf.test.ts`, `tests/inspect.test.ts` |
| Header encryption round-trip, tamper, AAD binding, wrong key | `tests/headers-crypto.test.ts` |
| Stored headers never leaked by API/stream/meta/logs | `tests/addon.test.ts`, `tests/headers-crypto.test.ts` |
| Inspection statuses, capped reads, log redaction, missing Content-Length, HEAD fallback | `tests/inspect.test.ts` |
| Duplicate URL, malformed JSON, non-http(s) scheme, malformed link ID, missing DB (503), cross-library access | `tests/api.test.ts` |
| Release naming + TMDB | `tests/release-name.test.ts`; Title+Year cleanup (including DS4K/RM4K/HEVC/10-bit tags), poster/logo/backdrop, cast/crew Nuvio fields; real Postgres migration `0003` |
| External transcode (Bunny preferred / Cloudflare fallback) | `tests/bunny-stream.test.ts`, `tests/cloudflare-stream.test.ts`; fetch/copy-from-URL auth/body, queued→ready lifecycle, ready HLS stream emission, header-link skip; migration `0004` |
| Duplicate paste reuse | `tests/api.test.ts`; `reuseExisting` returns the existing normalized link with `200` and `reused: true` instead of `409` |
| Catalog sort by newest/oldest/name | `tests/repository.test.ts` |
| Proxy Range 206, HEAD, rate limit, header stripping | `tests/proxy.test.ts` |
| Add → catalog → meta → stream integration | `tests/addon.test.ts` |
| Repository behavior | `tests/repository.test.ts` (memory), optional Postgres contract test |

## NOT verified — requires a real environment

These are honest gaps, not claims. Each needs a human with the listed setup.

1. **Real Nuvio install via `nuvio://` deep link.** Only headless Chrome exercised the button and the
   generated URL. Not tested on Android, iOS, Android TV, desktop Nuvio, or a physical device.
2. **Real playback in Nuvio.** The catalog/meta/stream JSON was verified, and a public MP4 was
   inspected, but no Nuvio player opened a stream. Codec/audio/subtitle compatibility is unknown.
3. **Supabase-hosted Postgres specifically.** A real PostgreSQL 19.0 instance (embedded, localhost)
   was migrated, exercised through the repository contract test, and driven end-to-end through the
   app, including persistence across a server restart. Supabase's Supavisor pooler modes and TLS
   settings were not available to test. The same migration and `pg` connection code paths are used.
4. **Vercel deployment.** Not deployed from this environment. Function duration, response-size, and
   bandwidth limits for the proxy are documented but untested.
5. **Large-file proxying.** Range behavior was tested against a 1000-byte local origin. No multi-GB
   or long-duration stream was proxied, and no Vercel cap was hit.
6. **Signed-URL origins requiring cookies.** The proxy forwards saved headers but does not keep an
   origin cookie jar. A cookie-only origin may fail.
7. **HLS/DASH playback.** The inspector classifies manifests, but no real manifest was played and no
   segment rewriting is implemented.
8. **Player honor of `behaviorHints.proxyHeaders`.** The JSON shape and `notWebReady` flag are
   emitted only on explicit opt-in, but no real player was tested with header injection.
9. **Token rotation against an installed Nuvio client.** Rotation logic and hash replacement are
   tested; the client-side effect (old install stopping) was not observed on a device.
10. **Cross-browser/mobile Safari.** UI was checked in Chrome headless at 1440px and 390px only. No
    Firefox, Safari, iOS Safari, or physical touch testing.
11. **Manual screen-reader audit.** Automated axe-core checks pass with zero violations at both
    widths, but no NVDA, JAWS, VoiceOver, or TalkBack session was run. Keyboard-only navigation was
    exercised incidentally, not as a formal script.
12. **Production SSRF hardening under a live DNS-rebinding attack.** Unit tests cover the resolver
    and pinned lookup; no adversarial network test was run against the deployed runtime.
13. **`OPTIONS` preflight from an actual Nuvio client.** Header values were asserted in tests, not
    observed in a browser/client preflight.
14. **Email/recovery flows.** None exist by design. Losing a token means creating a new library or
    rotating from a signed-in device.

## Human acceptance script

Use a staging deployment with a real Postgres database.

1. Open `/configure`; create a library; copy the token into a password manager.
2. Confirm the database stores a 64-character hash, not the token:
   `select id, token_hash, created_at from libraries;`
3. Press **Open in Nuvio** on an Android or iOS device with Nuvio installed.
4. Confirm the addon appears and the **Direct Links** catalog exists.
5. Add a public, authorized MP4 with no headers; confirm status **Ready**.
6. Open it in Nuvio; confirm playback and seeking.
7. Add a URL that needs an `Authorization` header; confirm the **Needs proxy** label.
8. Select **Compatibility proxy**, save, and play; seek forward/back and watch the network panel for
   `206` responses.
9. Re-inspect the link; confirm metadata updates and header values remain hidden in the UI/API.
10. Rotate the token; confirm the old install URL 404s and the new one installs.
11. Open **Help & diagnostics**; run the endpoint check and test an authorized URL.
12. Delete the link; confirm it disappears from the catalog/meta/stream routes.
13. Run `npm run lint`, `npm test`, and `npm run build` on a clean checkout.
