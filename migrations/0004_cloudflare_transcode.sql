-- Optional external transcode rendition (Cloudflare Stream) per saved link.
-- Playback URLs point at the provider; DirectStream does not store media bytes.
alter table links add column if not exists transcode_provider text;
alter table links add column if not exists transcode_video_id text;
alter table links add column if not exists transcode_status text check (
  transcode_status is null
  or transcode_status in ('queued', 'processing', 'ready', 'error')
);
alter table links add column if not exists transcode_playback_url text;
alter table links add column if not exists transcode_error text;
alter table links add column if not exists transcode_updated_at timestamptz;

create index if not exists links_transcode_status_idx
  on links (transcode_status, transcode_updated_at);
