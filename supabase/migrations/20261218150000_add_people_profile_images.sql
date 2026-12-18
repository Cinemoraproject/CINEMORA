alter table public.people
  add column if not exists profile_image_url text,
  add column if not exists profile_image_source_url text,
  add column if not exists profile_image_license text,
  add column if not exists profile_image_attribution text,
  add column if not exists profile_image_review_status text not null default 'pending';

alter table public.people
  drop constraint if exists people_profile_image_review_status_check;

alter table public.people
  add constraint people_profile_image_review_status_check
  check (profile_image_review_status in ('pending', 'approved', 'rejected'));

create index if not exists people_status_slug_idx
  on public.people (status, slug);

create index if not exists content_cast_person_content_idx
  on public.content_cast (person_id, content_id);

comment on column public.people.profile_image_review_status is
  'Profile photo licensing and attribution review state; only approved photos may be displayed publicly.';
