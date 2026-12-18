-- Actor & Actress Universe: verified people, licensed portraits, and catalog credits.
create table if not exists public.people (
  id uuid primary key default gen_random_uuid(),
  wikidata_id text not null unique check (wikidata_id ~ '^Q[0-9]+$'),
  slug text not null unique,
  name text not null,
  description text,
  birth_date date,
  death_date date,
  metadata_source_url text not null,
  metadata_license text not null default 'CC0',
  metadata_attribution text not null default 'Wikidata contributors (CC0)',
  status text not null default 'pending' check (status in ('pending', 'published', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.person_assets (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people(id) on delete cascade,
  asset_url text not null,
  source_provider text not null,
  source_page_url text not null,
  creator_name text not null,
  license_code text not null,
  license_url text not null,
  attribution_text text not null,
  review_status text not null default 'pending' check (review_status in ('pending', 'approved', 'rejected')),
  is_primary boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint person_assets_source_http check (source_page_url ~ '^https?://'),
  constraint person_assets_license_http check (license_url ~ '^https?://')
);

create table if not exists public.content_cast (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.contents(id) on delete cascade,
  person_id uuid not null references public.people(id) on delete cascade,
  character_name text,
  credit_order integer not null default 0 check (credit_order >= 0),
  role_type text not null default 'actor' check (role_type in ('actor', 'voice_actor', 'director', 'writer')),
  created_at timestamptz not null default now(),
  unique (content_id, person_id, role_type)
);

create index if not exists people_status_name_idx on public.people(status, name);
create index if not exists person_assets_person_review_idx on public.person_assets(person_id, review_status, is_primary);
create index if not exists content_cast_person_credit_idx on public.content_cast(person_id, credit_order);
create index if not exists content_cast_content_credit_idx on public.content_cast(content_id, credit_order);

alter table public.people enable row level security;
alter table public.person_assets enable row level security;
alter table public.content_cast enable row level security;

create policy "Public view published people"
  on public.people for select to anon, authenticated
  using (status = 'published');

create policy "Admins manage people"
  on public.people for all to authenticated
  using (public.is_cinemora_admin())
  with check (public.is_cinemora_admin());

create policy "Public view approved portraits for published people"
  on public.person_assets for select to anon, authenticated
  using (
    review_status = 'approved'
    and exists (
      select 1 from public.people p
      where p.id = person_assets.person_id and p.status = 'published'
    )
  );

create policy "Admins manage person portraits"
  on public.person_assets for all to authenticated
  using (public.is_cinemora_admin())
  with check (public.is_cinemora_admin());

create policy "Public view credits for published catalog entries"
  on public.content_cast for select to anon, authenticated
  using (
    exists (
      select 1 from public.contents c
      where c.id = content_cast.content_id and c.status = 'published'
    )
    and exists (
      select 1 from public.people p
      where p.id = content_cast.person_id and p.status = 'published'
    )
  );

create policy "Admins manage catalog credits"
  on public.content_cast for all to authenticated
  using (public.is_cinemora_admin())
  with check (public.is_cinemora_admin());

-- Explicit Data API grants are required for newly created public tables.
grant select on public.people, public.person_assets, public.content_cast to anon;
grant select, insert, update, delete on public.people, public.person_assets, public.content_cast to authenticated;
grant all on public.people, public.person_assets, public.content_cast to service_role;
revoke truncate, references, trigger, maintain on public.people, public.person_assets, public.content_cast from anon, authenticated;
