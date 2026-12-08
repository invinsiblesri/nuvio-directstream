-- TMDB artwork references and compact release naming. Stores URLs only; media
-- bytes remain on the authorized origin. Existing links remain valid.
alter table links add column if not exists poster_url text;
alter table links add column if not exists logo_url text;
alter table links add column if not exists background_url text;
alter table links add column if not exists release_year integer;

alter table links
  add constraint links_release_year_reasonable
  check (release_year is null or release_year between 1880 and 2200)
  not valid;
