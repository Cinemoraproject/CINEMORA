create index if not exists contents_origin_country_codes_gin_idx
  on public.contents using gin (origin_country_codes);
create index if not exists contents_spoken_languages_gin_idx
  on public.contents using gin (spoken_languages);
