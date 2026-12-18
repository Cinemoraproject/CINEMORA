-- Fail-closed automatic publishing for explicitly verified catalog candidates.
-- Existing records default to non-candidate and are never auto-published by this migration.

alter table public.contents
  add column auto_publish_candidate boolean not null default false,
  add column auto_publish_confidence numeric
    check (auto_publish_confidence is null or (auto_publish_confidence >= 0 and auto_publish_confidence <= 100)),
  add column auto_publish_verified_at timestamptz,
  add column auto_publish_hold boolean not null default false,
  add column auto_publish_triggered boolean not null default false;

create table public.content_publish_audit (
  id uuid primary key default gen_random_uuid(),
  content_id uuid references public.contents(id) on delete set null,
  event_type text not null check (event_type in ('auto_published')),
  confidence numeric not null,
  threshold numeric not null,
  reason text not null,
  created_at timestamptz not null default now()
);

alter table public.content_publish_audit enable row level security;
revoke all on public.content_publish_audit from anon;
revoke all on public.content_publish_audit from authenticated;
grant select, insert on public.content_publish_audit to authenticated;
grant all on public.content_publish_audit to service_role;

create policy "Admins can view auto-publish audit"
on public.content_publish_audit
for select
to authenticated
using ((select public.is_cinemora_admin()));

create policy "Admins can insert auto-publish audit"
on public.content_publish_audit
for insert
to authenticated
with check ((select public.is_cinemora_admin()));

create index content_publish_audit_content_created_idx
  on public.content_publish_audit (content_id, created_at desc);

create or replace function public.cinemora_auto_publish_gate()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_enabled boolean;
  v_threshold numeric;
begin
  new.auto_publish_triggered := false;

  -- An admin's explicit unpublish is a durable per-title hold.
  if tg_op = 'UPDATE'
     and old.status = 'published'
     and new.status = 'pending' then
    new.auto_publish_hold := true;
  end if;

  if new.status not in ('pending', 'approved')
     or new.auto_publish_hold
     or not new.auto_publish_candidate
     or new.auto_publish_confidence is null
     or new.auto_publish_verified_at is null then
    return new;
  end if;

  select auto_publish_enabled, auto_publish_min_confidence
    into v_enabled, v_threshold
    from public.cinemora_settings
    where setting_key = 'global';

  if not found or v_enabled is distinct from true then
    return new;
  end if;

  if new.auto_publish_confidence < v_threshold
     or length(trim(coalesce(new.title, ''))) = 0
     or new.content_type not in ('Movie', 'Series', 'Anime', 'Drama', 'TV Show', 'Documentary')
     or new.release_year is null
     or length(trim(coalesce(new.story, ''))) < 80
     or length(trim(coalesce(new.original_language, ''))) = 0
     or length(trim(coalesce(new.metadata_source_url, ''))) = 0
     or length(trim(coalesce(new.metadata_license, ''))) = 0
     or length(trim(coalesce(new.metadata_attribution, ''))) = 0
     or new.metadata_retrieved_at is null then
    return new;
  end if;

  -- Require a primary poster whose review and license evidence are complete.
  if not exists (
    select 1
      from public.content_assets a
     where a.content_id = new.id
       and a.asset_type = 'poster'
       and a.is_primary = true
       and a.review_status = 'approved'
       and length(trim(coalesce(a.source_page_url, ''))) > 0
       and length(trim(coalesce(a.creator_name, ''))) > 0
       and length(trim(coalesce(a.license_code, ''))) > 0
       and length(trim(coalesce(a.license_url, ''))) > 0
       and length(trim(coalesce(a.attribution_text, ''))) > 0
  ) then
    return new;
  end if;

  new.status := 'published';
  new.auto_publish_triggered := true;
  new.updated_at := now();
  return new;
end;
$$;

create trigger contents_auto_publish_gate
before insert or update on public.contents
for each row execute function public.cinemora_auto_publish_gate();

create or replace function public.cinemora_record_auto_publish()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_threshold numeric;
  v_was_published boolean := false;
begin
  if tg_op = 'UPDATE' then
    v_was_published := old.status = 'published';
  end if;

  if new.auto_publish_triggered and not v_was_published then
    select auto_publish_min_confidence
      into v_threshold
      from public.cinemora_settings
      where setting_key = 'global';

    insert into public.content_publish_audit (
      content_id, event_type, confidence, threshold, reason
    ) values (
      new.id,
      'auto_published',
      new.auto_publish_confidence,
      coalesce(v_threshold, 90),
      'Verified catalog metadata and approved, attributed primary poster passed the configured confidence threshold.'
    );
  end if;

  return new;
end;
$$;

create trigger contents_auto_publish_audit
after insert or update on public.contents
for each row execute function public.cinemora_record_auto_publish();

-- Any change to approved artwork identity or license evidence invalidates its approval.
create or replace function public.cinemora_reset_artwork_approval_on_change()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if old.review_status = 'approved'
     and (
       old.content_id is distinct from new.content_id
       or old.asset_type is distinct from new.asset_type
       or old.asset_url is distinct from new.asset_url
       or old.source_page_url is distinct from new.source_page_url
       or old.creator_name is distinct from new.creator_name
       or old.license_code is distinct from new.license_code
       or old.license_url is distinct from new.license_url
       or old.attribution_text is distinct from new.attribution_text
     ) then
    new.review_status := 'pending';
  end if;
  return new;
end;
$$;

create trigger content_assets_reset_approval_on_change
before update on public.content_assets
for each row execute function public.cinemora_reset_artwork_approval_on_change();

create or replace function public.cinemora_recheck_content_after_artwork_change()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE'
     and old.review_status = 'approved'
     and (
       new.review_status is distinct from 'approved'
       or old.is_primary is distinct from new.is_primary
       or old.asset_type is distinct from new.asset_type
       or old.content_id is distinct from new.content_id
     ) then
    -- If the last approved primary poster loses approval, remove the title from public view.
    if old.asset_type = 'poster' and old.is_primary = true
       and not exists (
         select 1 from public.content_assets a
          where a.content_id = old.content_id
            and a.asset_type = 'poster'
            and a.is_primary = true
            and a.review_status = 'approved'
            and length(trim(coalesce(a.source_page_url, ''))) > 0
            and length(trim(coalesce(a.creator_name, ''))) > 0
            and length(trim(coalesce(a.license_code, ''))) > 0
            and length(trim(coalesce(a.license_url, ''))) > 0
            and length(trim(coalesce(a.attribution_text, ''))) > 0
       ) then
      update public.contents
         set status = 'pending', updated_at = now()
       where id = old.content_id and status = 'published';
    end if;
  end if;

  if new.review_status = 'approved'
     and new.asset_type = 'poster'
     and new.is_primary = true
     and length(trim(coalesce(new.source_page_url, ''))) > 0
     and length(trim(coalesce(new.creator_name, ''))) > 0
     and length(trim(coalesce(new.license_code, ''))) > 0
     and length(trim(coalesce(new.license_url, ''))) > 0
     and length(trim(coalesce(new.attribution_text, ''))) > 0 then
    update public.contents
       set updated_at = now()
     where id = new.content_id
       and status in ('pending', 'approved')
       and auto_publish_candidate = true
       and auto_publish_hold = false;
  end if;

  return new;
end;
$$;

create trigger content_assets_auto_publish_recheck
after insert or update on public.content_assets
for each row execute function public.cinemora_recheck_content_after_artwork_change();

create or replace function public.cinemora_process_waiting_auto_publish()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if new.auto_publish_enabled = true
     and old.auto_publish_enabled is distinct from true then
    update public.contents
       set updated_at = now()
     where status in ('pending', 'approved')
       and auto_publish_candidate = true
       and auto_publish_hold = false;
  end if;
  return new;
end;
$$;

create trigger cinemora_settings_auto_publish_on_enable
after update of auto_publish_enabled on public.cinemora_settings
for each row execute function public.cinemora_process_waiting_auto_publish();
