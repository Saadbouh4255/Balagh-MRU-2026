# Supabase setup

1. Create a new project at [supabase.com](https://supabase.com). Select a region close to Mauritania and save the database password securely.
2. In **Project Settings → API**, copy the Project URL and publishable key into `frontend/.env.local` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Never put a secret/service-role key in Vite or Git.
3. In **SQL Editor**, run `backend/supabase/migrations/202612090001_initial.sql` in full, once, on a fresh project, then `202612090002_demo_readiness.sql` once. If the first migration has already been executed, **do not rerun it**. If the service-role demo verification returns `permission denied for table reports`, apply `202612090003_service_role_privileges.sql` once; it grants only the trusted `service_role` the required application-table privileges without changing RLS. Apply `202612090004_delete_own_comment.sql` for author-only comment removal (new and existing projects); this creates a narrowly scoped RPC without altering comment data or RLS. Alternatively use a linked Supabase CLI project and run `supabase db push` from `backend/`. The new client delete action requires migration 004 to have been applied.
4. In **Authentication → Providers**, enable email sign-up and confirmation. In **URL Configuration**, set the Site URL to the deployed origin and permit `https://your-domain/profile` and `https://your-domain/reset-password` (and localhost equivalents). Configure SMTP before production.
5. In **Storage**, confirm the `report-images` (5 MiB) and `avatars` (2 MiB) public buckets were created. Policies are created by the migration: read is public, insert/delete require the authenticated user's UUID as the first path segment. Accepted formats: JPEG, PNG, WebP.
6. In **Database → Publications**, confirm `reports`, `notifications`, and `comments` are included in `supabase_realtime` (the migration does this). Realtime subscriptions are scoped to notification owner where appropriate. Avoid enabling unnecessary tables.
7. Register a normal account through the app, verify its email, then retrieve its UUID in **Authentication → Users**. In SQL Editor (a privileged, trusted context), run:

   ```sql
   update public.user_roles
   set role = 'admin'
   where user_id = 'REPLACE-WITH-VERIFIED-USER-UUID';
   ```

   Log out and log back in to refresh the role. Never expose this operation through a public signup form. Additional moderator roles can be assigned through a similarly vetted privileged workflow. User accounts may be disabled only via trusted Supabase administrative tooling (not the browser).
8. In **Table Editor → platform_settings**, set `contact_email` to a real public contact address before advertising the contact page. If changing settings in the admin UI, review them before publishing.
9. For optional fictional data, follow [backend/scripts/demo/README.md](backend/scripts/demo/README.md). Never run the local privileged script from Vercel or put its service key into a `VITE_` variable.

## Security notes

- All application tables have RLS enabled. `has_role()` is a SECURITY DEFINER role check avoiding recursive RLS; `moderate_report()` is the privileged transactional status-change entry point.
- Report owners cannot change moderation columns using direct updates. Column-specific grants further limit sensitive field updates. Status history, notifications, and audit rows are written by database triggers, not regular clients.
- Buckets are **public** so images can be displayed without signed URL renewal. Avoid sensitive imagery. Periodic orphan-file cleanup requires a trusted privileged process, not a browser service-role key.
- Test the full migration and policies on a staging Supabase project before production. Keep database backups and review RLS when extending the schema.
