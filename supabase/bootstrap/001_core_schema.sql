-- CINEMORA core schema bootstrap
-- Apply ONLY to a brand-new Supabase project.
-- Do not run this on the existing production database. Production is managed by
-- the incremental migrations in supabase/migrations/.

begin;

create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'admin' check (role in ('admin', 'super_admin')),
  active boolean default true,
  created_at timestamptz default now()
);

create table public.contents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  content_type text not null check (content_type in ('Movie', 'Series', 'Anime', 'Drama', 'TV Show', 'Documentary')),
  category text,
  release_year integer,
  genre text,
  rating numeric,
  poster_url text,
  backdrop_url text,
  story text,
  trailer_url text,
  director text,
  cast_members text[] default '{}'::text[],
  runtime text,
  language text default 'English',
  status text not null default 'pending' check (status in ('pending', 'approved', 'published', 'rejected')),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  external_id text,
  metadata_source text,
  original_language text,
  release_date date,
  popularity numeric,
  auto_discovered boolean default false,
  last_synced_at timestamptz,
  original_title text,
  origin_country_codes text[] not null default '{}'::text[],
  spoken_languages text[] not null default '{}'::text[],
  metadata_source_url text,
  metadata_license text,
  metadata_attribution text,
  metadata_retrieved_at timestamptz
);

create table public.series_seasons (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.contents(id) on delete cascade,
  season_number integer not null check (season_number > 0),
  title text,
  release_year integer,
  status text not null default 'pending' check (status in ('pending', 'approved', 'published', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (content_id, season_number)
);

create table public.series_episodes (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.series_seasons(id) on delete cascade,
  episode_number integer not null check (episode_number > 0),
  title text not null,
  description text,
  thumbnail_url text,
  trailer_url text,
  runtime text,
  release_date date,
  status text not null default 'pending' check (status in ('pending', 'approved', 'published', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (season_id, episode_number)
);


create table public.content_assets (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.contents(id) on delete cascade,
  asset_type text not null check (asset_type in ('poster', 'backdrop', 'still', 'logo')),
  asset_url text not null,
  source_provider text,
  source_page_url text,
  creator_name text,
  license_code text,
  license_url text,
  attribution_text text,
  review_status text not null default 'pending' check (review_status in ('pending', 'approved', 'rejected')),
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.discovery_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  feed_url text not null unique,
  source_type text not null default 'rss',
  category text not null check (category in ('Movies', 'Series', 'Anime', 'Drama', 'TV Shows', 'Documentary')),
  is_active boolean not null default false,
  last_checked_at timestamptz,
  last_error text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.discovered_items (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references public.discovery_sources(id) on delete set null,
  external_guid text,
  title text not null,
  content_url text,
  description text,
  image_url text,
  published_at timestamptz,
  category text,
  content_type text,
  status text not null default 'new' check (status in ('new', 'imported', 'ignored', 'failed')),
  discovered_at timestamptz default now(),
  created_at timestamptz default now(),
  classification text default 'pending' check (classification in ('pending', 'movie', 'series', 'anime', 'drama', 'tv_show', 'documentary', 'news', 'unknown')),
  confidence_score numeric default 0 check (confidence_score >= 0 and confidence_score <= 100),
  is_catalog_candidate boolean default false,
  filter_reason text,
  filtered_at timestamptz,
  review_status text default 'pending' check (review_status in ('pending', 'approved', 'rejected')),
  reviewed_at timestamptz,
  metadata_json jsonb default '{}'::jsonb,
  unique (source_id, external_guid)
);

create index contents_created_at_idx on public.contents (created_at desc);
create index contents_status_idx on public.contents (status);
create index contents_type_idx on public.contents (content_type);
create index contents_origin_country_codes_gin_idx on public.contents using gin (origin_country_codes);
create index contents_spoken_languages_gin_idx on public.contents using gin (spoken_languages);
create unique index contents_external_source_unique
  on public.contents (metadata_source, external_id)
  where external_id is not null and metadata_source is not null;

create index series_seasons_content_id_idx on public.series_seasons (content_id);
create index series_episodes_season_id_idx on public.series_episodes (season_id);
create index discovery_sources_active_idx on public.discovery_sources (is_active);
create index discovered_items_status_idx on public.discovered_items (status);
create index discovered_items_classification_idx on public.discovered_items (classification);
create index discovered_items_candidate_idx on public.discovered_items (is_catalog_candidate);
create index discovered_items_review_status_idx on public.discovered_items (review_status);
create index discovered_items_published_idx on public.discovered_items (published_at desc);
create index content_assets_content_id_idx on public.content_assets (content_id);
create index content_assets_review_status_idx on public.content_assets (review_status);
create index content_assets_primary_idx on public.content_assets (content_id, asset_type, is_primary);

create or replace function public.is_cinemora_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
      and active = true
  );
$function$;

revoke execute on function public.is_cinemora_admin() from public, anon;
grant execute on function public.is_cinemora_admin() to authenticated, service_role;

alter table public.admin_users enable row level security;
alter table public.contents enable row level security;
alter table public.series_seasons enable row level security;
alter table public.series_episodes enable row level security;
alter table public.discovery_sources enable row level security;
alter table public.discovered_items enable row level security;
alter table public.content_assets enable row level security;

drop policy if exists "Admins view admin users" on public.admin_users;
create policy "Admins view admin users"
  on public.admin_users for select to authenticated
  using (user_id = (select auth.uid()) or public.is_cinemora_admin());

drop policy if exists "Public can view published content" on public.contents;
create policy "Public can view published content"
  on public.contents for select to anon
  using (status = 'published');

create policy "Admin can view all contents"
  on public.contents for select to authenticated
  using (public.is_cinemora_admin());
create policy "Admin can insert contents"
  on public.contents for insert to authenticated
  with check (public.is_cinemora_admin());
create policy "Admin can update contents"
  on public.contents for update to authenticated
  using (public.is_cinemora_admin())
  with check (public.is_cinemora_admin());
create policy "Admin can delete contents"
  on public.contents for delete to authenticated
  using (public.is_cinemora_admin());

create policy "Public view published series seasons"
  on public.series_seasons for select to anon
  using (
    status = 'published'
    and exists (
      select 1 from public.contents c
      where c.id = series_seasons.content_id and c.status = 'published'
    )
  );
create policy "Admins manage series seasons"
  on public.series_seasons for all to authenticated
  using (public.is_cinemora_admin())
  with check (public.is_cinemora_admin());

create policy "Public view published series episodes"
  on public.series_episodes for select to anon
  using (
    status = 'published'
    and exists (
      select 1
      from public.series_seasons s
      join public.contents c on c.id = s.content_id
      where s.id = series_episodes.season_id
        and s.status = 'published'
        and c.status = 'published'
    )
  );
create policy "Admins manage series episodes"
  on public.series_episodes for all to authenticated
  using (public.is_cinemora_admin())
  with check (public.is_cinemora_admin());


drop policy if exists "Public view approved assets for published content" on public.content_assets;
create policy "Public view approved assets for published content"
  on public.content_assets for select to anon
  using (
    review_status = 'approved'
    and exists (
      select 1 from public.contents c
      where c.id = content_assets.content_id and c.status = 'published'
    )
  );
create policy "Admins manage content assets"
  on public.content_assets for all to authenticated
  using (public.is_cinemora_admin())
  with check (public.is_cinemora_admin());

-- Discovery tables are intentionally service-role-only. Admin browser requests
-- go through the authenticated content-pipeline Edge Function.
-- No anon/authenticated policies are created for these tables.

grant usage on schema public to anon, authenticated, service_role;
grant select on public.admin_users to authenticated;
grant select on public.contents to anon;
grant select, insert, update, delete on public.contents to authenticated;
grant select on public.series_seasons, public.series_episodes to anon;
grant select, insert, update, delete on public.series_seasons, public.series_episodes to authenticated;
grant all on public.discovery_sources, public.discovered_items to service_role;
grant select on public.content_assets to anon;
grant select, insert, update, delete on public.content_assets to authenticated;
grant all on public.content_assets to service_role;

revoke all on public.discovery_sources, public.discovered_items from anon, authenticated;
revoke truncate, references, trigger on public.content_assets from anon, authenticated;
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;

insert into public.discovery_sources (name, feed_url, source_type, category, is_active)
values
  ('Anime Corner', 'https://animecorner.me/feed/', 'rss', 'Anime', true),
  ('Variety Film', 'https://variety.com/v/film/feed/', 'rss', 'Movies', true),
  ('Variety TV', 'https://variety.com/v/tv/feed/', 'rss', 'TV Shows', true)
on conflict (feed_url) do nothing;

commit;
