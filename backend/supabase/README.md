# Database

Apply `migrations/202612090001_initial.sql` to a new Supabase project. It creates profiles, roles, categories, reports, private report contacts, images, votes, comments, follows, history, notifications, audit, flags, and platform settings; indexes, triggers, policies, bucket policies, and Realtime entries. Seed rows are **categories and default settings only**.
Apply `migrations/202612090002_demo_readiness.sql` next (or alone if the first migration is already live). It grants explicit REST table privileges under RLS, marks optional demo rows, and permits NULL report coordinates only for privileged imports. Normal client-side report creation still requires a selected location via validation and the strengthened INSERT policy.

Public report coordinates are required, within valid global latitude/longitude bounds. The current reporting UI focuses on Nouakchott but the schema does not restrict cities for future expansion.

Public `public_registration_count()` counts registered profiles without exposing personal records; `public_contributor_count()` separately counts distinct reporters with visible reports. Status changes use `moderate_report()` with a public explanation for rejected reports. Audit logs and notification rows are database-generated.
`create_report()` writes the report and optional private contact atomically, with RLS enforced as the caller.
