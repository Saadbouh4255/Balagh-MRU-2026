-- Apply after 202612090002_demo_readiness.sql if service_role receives
-- "permission denied for table reports" (or another public application table).
-- PostgreSQL table privileges are required even for roles that bypass RLS.
-- These grants affect ONLY the trusted server-side service_role. They do not
-- change any RLS policy, grant privileges to anon/authenticated, or insert data.
grant usage on schema public to service_role;

-- Read access needed by the local seed, verification, and guarded cleanup.
grant select on
  public.profiles,
  public.user_roles,
  public.categories,
  public.reports,
  public.report_images,
  public.report_contacts,
  public.votes,
  public.comments,
  public.report_follows,
  public.report_status_history,
  public.notifications,
  public.audit_logs,
  public.report_flags,
  public.platform_settings
to service_role;

-- Minimal write access for the local seed script and its demo-only cleanup.
-- Auth Admin API and Storage API retain their own Supabase-managed permissions.
grant update on public.profiles to service_role;
grant insert on public.categories to service_role;
grant insert, delete on public.reports to service_role;
grant insert on
  public.report_images,
  public.report_contacts,
  public.votes,
  public.comments,
  public.report_follows,
  public.notifications,
  public.report_flags
to service_role;
grant insert, update on public.report_status_history to service_role;
