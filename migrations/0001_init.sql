-- Nuvio DirectStream initial schema.
-- The raw library token is never stored. Only its SHA-256 hex digest is.
create table libraries (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  rotated_at timestamptz
);

create table links (
  id uuid primary key,
  library_id uuid not null references libraries(id) on delete cascade,
  original_url text not null,
  normalized_url_hash text not null,
  display_name text not null,
  host text not null,
  status text not null default 'unknown' check (
    status in (
      'ready',
      'possibly_compatible',
      'auth_required',
      'unsupported',
      'expired',
      'unreachable',
      'unknown'
    )
  ),
  status_detail text,
  http_status integer,
  inspected_at timestamptz,
  size bigint check (size is null or size >= 0),
  mime text,
  range_supported boolean,
  auth_required boolean,
  filename text,
  final_host text,
  encrypted_headers text,
  header_count integer not null default 0 check (header_count >= 0),
  proxy_enabled boolean not null default false,
  expose_headers boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Duplicate detection is per library. A URL added by one user never blocks
-- another user from adding the same public URL.
create unique index links_library_url_unique
  on links (library_id, normalized_url_hash);

create index links_library_created_idx
  on links (library_id, created_at desc);

create index links_library_status_idx
  on links (library_id, status);

create table rate_limits (
  key text not null,
  window_start timestamptz not null,
  count integer not null default 0 check (count >= 0),
  primary key (key, window_start)
);

create index rate_limits_window_idx on rate_limits (window_start);
