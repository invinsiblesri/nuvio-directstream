# Deployment

DirectStream is a standard Next.js App Router application. All addon and API routes use the Node.js
runtime because they need DNS, sockets, and Postgres.

## 1. Prepare the database

Any Postgres 13+ works. Supabase and Neon are the easiest managed options.

### Supabase

1. Create a project.
2. Copy a connection string from **Project Settings → Database → Connection string**.
   - For Vercel/serverless, prefer the **pooler** URL (port 6543) with
     `?pgbouncer=true&connection_limit=1`. Direct connections are fine for a single long-running
     host.
3. Run the migration once from your machine:

   ```bash
   DATABASE_URL="postgresql://postgres.xxx:password@aws-0-region.pooler.supabase.com:6543/postgres" \
     npm run db:migrate
   ```

   On Windows PowerShell:

   ```powershell
   $env:DATABASE_URL="postgresql://…"
   npm run db:migrate
   ```

4. The migration is tracked in `schema_migrations`, so re-running it is safe.

### Self-hosted Postgres

```bash
createdb directstream
DATABASE_URL="postgresql://user:pass@localhost:5432/directstream" npm run db:migrate
```

`DATABASE_SSL=auto` disables TLS for `localhost`, `127.0.0.1`, and `::1`, and requires it otherwise.
Use `DATABASE_SSL=disable` for a trusted local network, or `no-verify` only if your provider uses a
self-signed certificate.

## 2. Generate the header encryption key

```bash
npm run gen:key
```

Copy the printed `HEADERS_ENCRYPTION_KEY=base64:…` into your environment. Keep it stable:

- Changing the key makes every saved request header unreadable.
- Links without saved headers continue to work; affected links can have their headers replaced in
  the UI.
- Store it in your host's secret manager, not in git.

## 3. Deploy to Vercel

1. Push this repository to GitHub.
2. **Vercel → Add New → Project → Import** the repo.
3. Framework preset: **Next.js**. Build command `npm run build`, install `npm install`.
4. Add environment variables for Production (and Preview if you use it):

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | Pooled Postgres URL |
   | `HEADERS_ENCRYPTION_KEY` | `base64:…` from `npm run gen:key` |
   | `APP_URL` | `https://your-project.vercel.app` (or your domain) |
   | `PROXY_TIMEOUT_MS` | optional, default `280000` |

5. Deploy, then open `/configure` and create a library.
6. Check `/dashboard/settings` → **Deployment health**. Database and header encryption should both
   be green.

### Vercel limits that matter

- **Response size / bandwidth:** the compatibility proxy streams every byte through a function.
  Large files can exceed plan limits or time out. Direct mode avoids this entirely because Nuvio
  fetches from the origin.
- **Function duration:** the token catch-all sets `maxDuration = 300`. Plan limits can still stop a
  stream earlier. `PROXY_TIMEOUT_MS` controls the upstream request timeout, not the platform limit.
- **Cold starts:** the first install request may take a second while the function boots.
- **Cron/cleanup:** no scheduled jobs are required. Old `rate_limits` rows are harmless; you can
  delete rows older than a day if desired.

## 4. Self-host (Docker-less)

```bash
npm ci
npm run build
NODE_ENV=production npm run start
```

Set the environment variables in a process manager or `.env` consumed by your runtime. Do **not**
use `DEV_MEMORY_REPOSITORY` in production; it is ignored unless `NODE_ENV=development`.

Place a TLS-terminating reverse proxy (Caddy, nginx, Traefik) in front of the app and set `APP_URL`
to the public HTTPS origin. The app derives install URLs and the `Secure` cookie flag from
`APP_URL`, so a missing or wrong value can produce `http://` install links or a cookie that browsers
reject.

### nginx sketch

```nginx
server {
  listen 443 ssl http2;
  server_name directstream.example.com;

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto https;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_buffering off;          # important for the media proxy
    proxy_read_timeout 300s;
  }
}
```

`proxy_buffering off` matters for range streaming. Without it, some players see stalls or the whole
file buffered into disk.

## 5. Post-deploy checklist

- [ ] `/api/health` returns `200` with `status: "ok"`.
- [ ] `/configure` creates a library and shows the token exactly once.
- [ ] The token is stored only as a hash: `select token_hash from libraries;` is a 64-char hex
      digest, never the token.
- [ ] The install URL opens in Nuvio via **Open in Nuvio** on a real device.
- [ ] A public direct MP4 appears in the **Direct Links** catalog and plays.
- [ ] Rotating the token invalidates the old install URL immediately.
- [ ] A link with saved headers is labeled **Needs proxy** until a playback mode is chosen.
- [ ] Proxy mode works for a small file, including seeking (Range → 206).

## 6. Backup and rotation

- Back up Postgres normally. Tokens are hashes; restoring the database restores access.
- Rotate a library token from **Settings → Rotate token**. Every client using the old install URL
  stops working at once. Re-install Nuvio with the new URL.
- To rotate `HEADERS_ENCRYPTION_KEY`, keep the old key available until every link's headers have
  been re-entered, or accept that saved headers become unusable and replace them.
