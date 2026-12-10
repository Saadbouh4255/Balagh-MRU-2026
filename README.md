# Balagh MRU | بلاغ

A bilingual (Arabic/French) independent community reporting platform for Nouakchott. **Not an official government service.**

## Features

- Responsive Arabic RTL and French LTR interface; light/dark theme.
- Supabase email authentication, verification, password recovery, protected profiles, and role-aware administration.
- Report submission with validated image upload, interactive OpenStreetMap location picker, discovery filters, detailed report lifecycle, voting, comments, following, flags, and notifications.
- Admin reporting dashboard with Recharts, moderation, categories, analytics/CSV export, settings, and audit history.
- Database constraints, RLS, storage policies, database-generated history/notifications, Realtime subscriptions, and installable PWA manifest.
- No invented **production** reports, usage numbers, authority affiliation, or credentials. Optional demo scenarios are visibly marked as fictional. Missing credentials show a setup message.

## Requirements

Node.js 22+, npm, and a Supabase project. The migration requires Supabase's `auth` and `storage` schemas and the `supabase_realtime` publication.

## Start

```bash
npm ci
# Only if frontend/.env.local does not already exist:
cp -n frontend/.env.example frontend/.env.local
# Fill in VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY
npm run dev
```

The repository is organized as `frontend/` (Vite + React for Vercel) and
`backend/` (Supabase SQL migrations and local-only demo tooling). Root npm
commands delegate to their workspace; `npm run build` creates `frontend/dist`.
The backend is **already hosted by Supabase**. There is no Render web server
or API to deploy; see [backend/README.md](backend/README.md). Do not deploy
the privileged demo importer to Render.

`VITE_MAP_TILE_URL` is optional; empty defaults to public OSM tiles (`https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`). Respect tile-server usage limits for production traffic; use a tile provider if needed. No server-side secret belongs in a `VITE_` variable.

### Private local preview and fictional records

To suppress repetitive demo banners **only on your own development machine**, set
`VITE_PRIVATE_PREVIEW_HIDE_DEMO_NOTICES=true` in `frontend/.env.local` and run `npm run dev`
at `localhost` or `127.0.0.1`. The setting is ignored by production builds and
non-localhost hosts. It changes display only: the original Supabase report tags,
record content, attributions, and licensing links stay intact. Production always
shows fictional-record labels and the report-detail disclosure. Never deploy
illustrative reports as verified incidents; remove them through the documented,
explicit cleanup process before a public launch or retain the public disclosure.

Arabic/French category fields are read directly from Supabase. The curated
`frontend/src/lib/demo-translations.json` catalogue covers only the 60 authored seed
scenarios; it is generated offline with
`node backend/scripts/demo/generate-translations.mjs`. Citizen reports, comments,
and free-form administrative notes are displayed in their original language,
not silently machine-translated. Translation of new user submissions would
require consent, a reviewed translation workflow, and additional storage fields.
Local WebP card thumbnails are built with
`python3 backend/scripts/demo/optimize_thumbnails.py`; the licensed original remains
available on detail pages, alongside its source credit.

### Commands

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Supabase

Follow [SUPABASE_SETUP.md](SUPABASE_SETUP.md) to create the project, apply `backend/supabase/migrations/202612090001_initial.sql` then `202612090002_demo_readiness.sql`, configure Auth, storage, Realtime, and bootstrap an administrator securely. The first migration creates both buckets and seven categories. The second fixes missing API grants observed on a configured project without disabling RLS. No demo rows are inserted automatically. The frontend uses only the publishable key; RLS is the security boundary. `backend/supabase/README.md` documents the schema.

For a clearly marked, realistic 60-report demo with locally hosted licensed photographs and an idempotent, **privileged local-only** import, follow [backend/scripts/demo/README.md](backend/scripts/demo/README.md). A service-role key is required only when you explicitly run the local seeder; it is never put in Vite or this repository.

## Deploy to Vercel

Import the repository in Vercel and set **Root Directory** to `frontend` (do not deploy `backend`). Use the Vite preset, install command `npm ci`, build command `npm run build`, output directory `dist`. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to Vercel environment settings, optionally `VITE_MAP_TILE_URL`; **never** `SUPABASE_SERVICE_ROLE_KEY`. Add the deployment URL to Supabase Auth URL configuration and redirect allow-list (`https://your-domain/reset-password`, `https://your-domain/profile`). `frontend/vercel.json` handles SPA navigation.

## Architecture and design

- `frontend/src/pages/`: public and admin routes.
- `frontend/src/components/`: shared design elements, Leaflet, navigation.
- `frontend/src/app/`: auth state and route protection.
- `frontend/src/lib/`: typed data access helpers and optional Supabase client.
- `frontend/src/i18n/`: Arabic and French dictionary.
- `frontend/src/styles.css`: design tokens, RTL-compatible layouts, responsive treatments and dark theme.
- `backend/supabase/migrations/`: database, RLS, Storage and Realtime definitions.
- `Balagh-MRU-Design-References/`: supplied visual reference.

Language and theme selection is persisted in the browser and synced to an authenticated profile. Report statistics are derived from visible reports; the contributor count uses a privacy-safe total-registration RPC. In-browser image upload displays stage milestones, not byte-level network progress.

## Operational notes and limitations

- The admin user directory intentionally does **not** expose user email addresses or offer browser-based account disabling / role elevation. Use verified privileged Supabase administrative workflows. See administrator setup.
- Map listing now fetches 24 reports per page. For larger deployments, implement viewport/bounds-based clustering rather than interpreting one page as an exhaustive geographic index.
- Public statistics charts summarize the latest 200 non-rejected reports; global summary counters use exact database counts. Admin charts summarize a bounded 200-report sample and label it as such; aggregate endpoints would be needed for exact full-history charts on a large dataset.
- Unauthenticated route redirects, public map tiles/markers and responsive Arabic/French home layouts have been browser-checked; location submission is verified with a mocked (non-publishing) RPC. Authenticated interactions, real touch input, and live admin operations still require authorized accounts. See [IMPLEMENTATION.md](IMPLEMENTATION.md) for a route-by-route admin audit and known limits.
- The `most voted` sort is database-ranked and paginated via `ranked_reports()`. Free-text search uses SQL `ILIKE`; add a full-text index if search traffic grows.
- Public storage buckets hold images. Do not upload sensitive images. Client upload cleanup attempts to remove files after failed report insertion; periodic privileged orphan cleanup is advisable at scale.
- CSV export includes report metadata only. Email notifications and offline submission are not implemented.
- Operational email delivery depends on Supabase Auth email settings; configure a production SMTP provider before launch.

## Troubleshooting

- **Configuration banner**: fill `frontend/.env.local`, restart Vite, confirm public project URL/key.
- **Auth redirect fails**: add the deployment origin and password-reset path to the Auth redirect allow-list.
- **Uploads fail**: apply the migration; verify bucket names and `storage.objects` policies.
- **Empty category select / permission denied**: apply the follow-up migration, which grants table privileges in addition to RLS. Confirm the categories table contains active rows.
- **Empty dashboard**: expected until real reports or the optional demo import are present; check RLS and admin role.
- **Map blank**: confirm browser access to the OSM tile server and tile provider URL.
