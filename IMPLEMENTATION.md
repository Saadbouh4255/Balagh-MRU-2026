# Implementation checklist
- [x] Inspect reference board and preserve existing files
- [x] Define routes, Supabase schema, role model, and design tokens
- [x] Build public report, profile, authentication, map, statistics, and notification flows
- [x] Build moderation, categories, dashboard, analytics, settings, and audit views
- [x] Run typecheck, lint, tests, and build
- [ ] Confirm migrations and exercise authenticated end-to-end flows with authorized accounts in staging

Security model: RLS owns authorization; a SECURITY DEFINER role-check function avoids recursive role policies. Admin bootstrap is manual SQL through the Supabase SQL editor, never the browser. Public reports exclude soft-deleted and rejected records. Locale defaults to Arabic; preference is stored locally and synced to the profile when authenticated.

The local project has a configured Supabase client; **no authorized admin login or account credentials were supplied**. Guest redirects, public read-only queries, map tiles, and production/private-preview disclosure were checked in browsers. SQL role checks and RLS were inspected, **not** exercised with a citizen and admin session against the live database. Account disabling and privileged role changes intentionally remain trusted Supabase operations.

## Verification and admin audit (2026-12-09)

Status labels below describe what was actually checked, not a promise of live behavior. No real report, category, setting, role, flag, comment, or status was modified.

| Route/feature | Implemented and inspected | Browser / test evidence | Still required with an authorized administrator |
| --- | --- | --- | --- |
| `/admin` access, navigation and responsive sidebar | `Guard` checks a user and role; moderation routes accept moderator/admin; `user_roles`, RLS, and `has_role` provide server authorization. Mobile navigation scrolls with text labels. | Guest redirects to `/login` on all nine admin routes; citizen/strict-moderator route tests and SQL-policy inspection pass. | Sign in as existing moderator/admin and ordinary citizen to verify actual role resolution, live RLS denials, keyboard access and mobile sidebar. |
| `/admin` dashboard and `/admin/analytics` | Exact status/total/user counters; charts, resolution metrics, recent activity and CSV are a **recent 200-report sample**. Date/category filters apply to counts and sample; charts have loading and error states. | Source/test inspection only; no private dashboard data viewed. | Verify live totals, filters, sample charts, CSV encoding, empty and failed-query states. Reports beyond the sample are not represented in charts or CSV. |
| `/admin/reports` | Server-paginated table (15 per page), debounced search, status/category filters, localized labels, loading/empty/error states, detail links. Sorted newest by default; no interactive sort control. | Guest redirect only; read/write behavior not live-tested. | Check pages, search and filters on real admin data in Arabic/French. |
| `/admin/reports/:id` | Detail, private contact, priority/status/notes/duplicate RPC (`moderate_report` checks moderator role on server), flag review/dismiss, save feedback. SQL audit/history/notification triggers inspected. | Guest redirect and SQL authorization inspection only; **no moderation mutation attempted**. | Inspect an existing report and, with approval and a safe staging/test record, test status, priority, rejection reason, flag review, history and notifications. |
| `/admin/users` and `/admin/users/:id` | Admin-only directory, server-side name search and 20-row pagination; details show role and up to 100 recent reports. No browser role elevation, emails or account disabling. | Guest/strict-role route tests; no private profile data viewed. | Check searching/pagination and profile details with an existing admin. User-detail report list has no pagination beyond 100 and must not be treated as a full history. |
| `/admin/categories` | Admin-only bilingual create/edit/active toggle, loading/error and success feedback; admin RLS checked in migration. | Guest/strict-role route tests; no write attempted. | Verify create/edit/disable in approved staging; check empty/error cases. |
| `/admin/settings` | Admin-only limited settings form and update; admin RLS checked in migration. Sequential updates are not atomic if multiple fields are changed. | Guest/strict-role route tests; no write attempted. | Confirm loaded JSON values and approved updates with an existing admin; account for partial update failures. |
| `/admin/audit-logs` | Moderator/admin read policy, 20-row pagination, detail links, loading/empty/error states. | Guest redirect and SQL inspection only. | Check ordering, linked reports and page navigation as moderator/admin. |
| Comments and notifications | Report comments have author controls and a moderator update RLS policy; notification page handles account notices. Bell leads to `/notifications`. There is **no dedicated admin comment queue or notification broadcast UI**. | Code/SQL inspection only; no real moderation action or notification delivery tested. | Decide whether a comment-moderation queue is needed; verify trigger delivery and moderation policies with authorized accounts. |

Public/UI checks: home at 360, 390, 768, 1024 and 1440 px in Arabic RTL and French LTR had no horizontal overflow. The statistics cards overlap the hero by 10 px on mobile, 18 px otherwise. The map showed four stored-coordinate markers among the first 24 reports (20 have no coordinates); tiles loaded, and the zoom control changed map zoom from 6 to 7. This verifies the **current page**, not exhaustive geographic coverage. Map/form synchronization and a non-publishing mocked submit are tested; touch interaction and an authenticated real submission still need an authorized device/session.

Private localhost development (with `VITE_PRIVATE_PREVIEW_HIDE_DEMO_NOTICES=true`) hides repetitive banners but retains licensed photo credits and database demo metadata. A production build with the **same flag set** visibly retains the demo banner, badge, and photo credit on a seeded report detail. Do not present fictional data publicly as verified incidents.
