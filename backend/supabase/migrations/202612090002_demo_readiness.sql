-- Apply after 202612090001_initial.sql. The original migration is already live.
-- Supabase's default table grants can differ by project; RLS alone is not a GRANT.
grant usage on schema public to anon, authenticated;
grant select on public.categories, public.report_images, public.votes,
  public.comments, public.report_status_history, public.platform_settings
  to anon, authenticated;
grant select on public.profiles, public.user_roles, public.report_contacts,
  public.report_follows, public.notifications, public.audit_logs, public.report_flags
  to authenticated;
grant insert, update on public.categories, public.platform_settings, public.user_roles
  to authenticated;
grant insert on public.report_images, public.report_contacts, public.votes,
  public.comments, public.report_follows, public.report_flags to authenticated;
grant delete on public.votes, public.report_follows to authenticated;

-- Preserve column-level restrictions on private and moderated data.
revoke insert on public.reports from authenticated;
grant insert (user_id, category_id, title, description, location_name, neighborhood,
  latitude, longitude, primary_image_path) on public.reports to authenticated;
grant update (title, description, location_name, neighborhood, latitude, longitude,
  primary_image_path) on public.reports to authenticated;
grant update (full_name, avatar_path, neighborhood, preferred_language, preferred_theme)
  on public.profiles to authenticated;
grant update (content, deleted_at) on public.comments to authenticated;
grant update (is_read) on public.notifications to authenticated;
grant update (status) on public.report_flags to authenticated;

-- Demo rows are tagged and have stable IDs; genuine reports still require a
-- selected map location. Seeded reports without a verified point use NULL.
alter table public.profiles
  add column if not exists demo_batch text check (demo_batch is null or demo_batch = 'balagh-demo-v1');
alter table public.reports
  add column if not exists demo_batch text check (demo_batch is null or demo_batch = 'balagh-demo-v1');
alter table public.reports alter column latitude drop not null;
alter table public.reports alter column longitude drop not null;
alter table public.reports add constraint reports_coordinates_together
  check ((latitude is null and longitude is null) or
         (latitude is not null and longitude is not null));
create index if not exists reports_demo_batch_idx on public.reports (demo_batch)
  where demo_batch is not null;
grant select (demo_batch) on public.reports to anon, authenticated;

-- Strengthen rather than weaken the original report INSERT policy.
drop policy "Create report as self" on public.reports;
create policy "Create report as self" on public.reports for insert
  with check (
    auth.uid() = user_id
    and latitude is not null and longitude is not null
    and demo_batch is null
    and status = 'new' and priority = 'normal'
    and deleted_at is null and internal_note is null and duplicate_of is null
    and exists (select 1 from public.categories where id = category_id and is_active)
  );
