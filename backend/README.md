# Backend / Supabase

The current backend is **Supabase** (database, Auth, Storage, RLS, RPCs, Realtime).
`supabase/migrations/` holds its schema and security policies; `scripts/demo/`
holds local-only privileged maintenance and demo tools.

**There is no HTTP server in this folder.** Render cannot host a Supabase SQL
migration or replace Supabase by deploying these scripts as a Web Service.
Do not configure `demo:seed` as a Render build, start command, job or cron.
If a Render-hosted API is required later, it must be designed and implemented
with authentication, server-side authorization, its own endpoints and deployment
configuration; never put the service-role key in the frontend.

For local maintenance, run `npm run demo:plan` from the repository root (offline);
see [demo instructions](scripts/demo/README.md) and
[Supabase setup](../SUPABASE_SETUP.md). Sensitive credentials belong only in
the local shell/secret manager, never in Vite variables or Git.
