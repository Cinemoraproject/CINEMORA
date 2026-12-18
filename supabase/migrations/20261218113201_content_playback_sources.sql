create table if not exists public.content_playback_sources (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.contents(id) on delete cascade,
  provider text not null check (provider in ('youtube','vimeo','internet_archive','other_approved')),
  source_label text not null,
  source_page_url text not null check (source_page_url ~ '^https://'),
  embed_url text not null check (embed_url ~ '^https://'),
  permission_confirmed boolean not null default false,
  review_status text not null default 'pending' check (review_status in ('pending','approved','rejected')),
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists content_playback_sources_content_idx on public.content_playback_sources(content_id, review_status, is_primary);
alter table public.content_playback_sources enable row level security;
revoke all on public.content_playback_sources from anon, authenticated;
grant select on public.content_playback_sources to anon, authenticated;
grant insert, update, delete on public.content_playback_sources to authenticated;
create policy "Admins manage playback sources" on public.content_playback_sources for all to authenticated using (public.is_cinemora_admin()) with check (public.is_cinemora_admin());
create policy "Public view approved playback for published content" on public.content_playback_sources for select to anon, authenticated using (review_status = 'approved' and permission_confirmed = true and exists (select 1 from public.contents c where c.id = content_playback_sources.content_id and c.status = 'published'));
