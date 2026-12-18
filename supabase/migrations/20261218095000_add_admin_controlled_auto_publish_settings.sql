-- Admin-controlled Auto-Publish configuration.
-- This setting defaults OFF. Discovery RSS/news items are never catalog candidates.
create table public.cinemora_settings (
  setting_key text primary key check (setting_key = 'global'),
  auto_publish_enabled boolean not null default false,
  auto_publish_min_confidence numeric not null default 90
    check (auto_publish_min_confidence >= 90 and auto_publish_min_confidence <= 100),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

alter table public.cinemora_settings enable row level security;
revoke all on public.cinemora_settings from anon;
revoke all on public.cinemora_settings from authenticated;
grant select, update on public.cinemora_settings to authenticated;
grant all on public.cinemora_settings to service_role;

create policy "Admins can read CINEMORA settings"
on public.cinemora_settings
for select
to authenticated
using ((select public.is_cinemora_admin()));

create policy "Admins can update CINEMORA settings"
on public.cinemora_settings
for update
to authenticated
using ((select public.is_cinemora_admin()))
with check ((select public.is_cinemora_admin()));

insert into public.cinemora_settings (setting_key, auto_publish_enabled, auto_publish_min_confidence)
values ('global', false, 90);
