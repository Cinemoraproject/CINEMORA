-- Extend catalog metadata for country/original-language discovery and retain provider provenance.
alter table public.contents
  add column if not exists original_title text,
  add column if not exists origin_country_codes text[] not null default '{}'::text[],
  add column if not exists spoken_languages text[] not null default '{}'::text[],
  add column if not exists metadata_source_url text,
  add column if not exists metadata_license text,
  add column if not exists metadata_attribution text,
  add column if not exists metadata_retrieved_at timestamptz;

-- Artwork licensing is tracked per asset because each Commons file can have different terms.
create table if not exists public.content_assets (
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

create index if not exists content_assets_content_id_idx on public.content_assets(content_id);
create index if not exists content_assets_review_status_idx on public.content_assets(review_status);
create index if not exists content_assets_primary_idx on public.content_assets(content_id, asset_type, is_primary);

alter table public.content_assets enable row level security;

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

drop policy if exists "Admins manage content assets" on public.content_assets;
create policy "Admins manage content assets"
  on public.content_assets for all to authenticated
  using (public.is_cinemora_admin())
  with check (public.is_cinemora_admin());

grant select on public.content_assets to anon;
grant select, insert, update, delete on public.content_assets to authenticated;
grant all on public.content_assets to service_role;
revoke truncate, references, trigger, maintain on public.content_assets from anon, authenticated;
