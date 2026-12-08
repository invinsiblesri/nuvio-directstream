-- Per-title and per-episode sources on existing Nuvio movie/series pages.
-- The original URL remains in links; title_streams only associates it with a
-- Nuvio content id. Nothing here downloads, copies, or rehosts media.
create table title_streams (
  id uuid primary key,
  library_id uuid not null references libraries(id) on delete cascade,
  target_type text not null check (target_type in ('movie', 'series')),
  target_id text not null check (length(target_id) between 1 and 512),
  link_id uuid not null references links(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (length(trim(target_id)) > 0)
);

create unique index title_streams_target_link_unique
  on title_streams (library_id, target_type, target_id, link_id);

create index title_streams_target_idx
  on title_streams (library_id, target_type, target_id, created_at);
