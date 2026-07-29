# Department Login Role

Adds a third role, `department`, that reviews progress updates for projects mapped to its department. Mirrors the SEAC dashboard layout but has no approval / assignment / budget powers.

## Data model changes

1. Extend `app_role` enum with `'department'`.
2. New enum `cer_department` (Forest, PHED, Health, Education, Irrigation, Public Works, Renewable Energy, Rural Development, Urban Local Bodies, Environment, Agriculture, Women & Child Development).
3. New table `departments(id, code cer_department unique, name, description)` — seeded on migration.
4. `profiles.department_id uuid null → departments.id` for department users.
5. `projects.owning_department cer_department null` (derived once from category on backfill; editable by SEAC only).
6. Category → department map (SQL function `public.department_for_category(cer_category)`).
7. `progress_updates` extensions:
   - `review_deadline timestamptz` (default `created_at + interval '7 days'`)
   - `auto_approved bool default false`
   - keep existing `verification_status` — add value `'objection_raised'` and `'info_requested'` already exists.
8. New table `progress_update_reviews(id, update_id, department_id, reviewer_user_id, action ['objection','info_request','comment','auto_approved'], title, comments, response_deadline, created_at)` + media join `progress_update_review_media`.
9. New table `progress_update_responses(id, update_id, business_user_id, message, created_at)` + media join, for business replies to objections / info requests.
10. `project_activity` feed table (was proposed earlier; add now) recording all events for the department timeline.
11. `pg_cron` job every 15 min: for updates still `pending` whose `review_deadline < now()` and owning department has taken no review action, mark `verification_status = 'approved'`, `auto_approved = true`, insert `progress_update_reviews` row with action `auto_approved`, and add an activity entry + notifications.

## RLS

- `has_role(uid,'department')` and `is_department_member(uid, dept)` helpers in `private` schema.
- Department users can `SELECT` projects where `owning_department = their dept`; `SELECT` progress_updates on those projects; `INSERT` reviews / activity for those updates only. Explicitly deny approve/assign/budget mutations (no policies granted).
- Business proponents get `SELECT`/`INSERT` on their own responses.
- SEAC keeps existing full-write powers.

## Auth / signup

- `/auth`: role select gains "Department Login" option; when picked, show a Department dropdown (from `departments` table). `handle_new_user` trigger stores the chosen role and links `profiles.department_id`.

## Routes & UI

- `_authenticated/route.tsx` sidebar: role-aware nav. Department users see: Dashboard, Projects (department-scoped), Review Queue, Timeline, Objections, Notifications. Hide SEAC-only entries (Assign, Approve, Archive, New Project).
- New `_authenticated/dashboard.tsx` branch `DeptDashboard`:
  - Summary cards: Total Dept Projects, Active, Under Review, Pending Progress Reviews, Near Deadline (≤14 d), Delayed (past expected_completion & not completed), Recently Completed (30 d). Each card links to a pre-filtered projects list.
  - Two charts: projects by district (dept-scoped) and by status.
  - Work queues panel: Needs Review, Objections Raised, Information Requested, Auto-Approvals Due Today, Recently Reviewed.
- Projects list (`projects/index.tsx`) filters by owning department for department role; columns include Business Proponent, Current Progress, Last Update, Assigned Date, Expected Completion, Status.
- Project detail (`projects/$code.tsx`):
  - Hide SEAC action panel (Approve / Raise Objection / Reject / Request Modifications) for department role.
  - Add **Department Review** panel on each pending progress update with 3 actions:
    1. Raise Objection (title, comments, docs, photos)
    2. Request More Information (question, attachments, response deadline)
    3. (no manual approve — countdown badge showing auto-approval timer)
  - Show business response thread beneath each objection / info request.
- New `_authenticated/review-queue.tsx` — table of pending updates for the dept, sorted by review_deadline; row-level Raise Objection / Request Info actions in a dialog.
- Notifications page: group by project and type (already partly grouped), add dept-relevant types and business-side "objection raised / info requested / auto-approved / comment added" entries.

## Notifications (grouped)

Emit into existing `notifications` with a `group_key = project_id || type` so the notifications page collapses. Types added: `dept_update_pending`, `dept_business_responded`, `dept_info_submitted`, `dept_review_expiring`, `dept_project_near_deadline`, `biz_objection_raised`, `biz_info_requested`, `biz_auto_approved`, `biz_dept_comment`.

## Auto-approval job

`pg_cron` every 15 min runs a SECURITY DEFINER function `private.run_auto_approvals()` that:
- Finds `progress_updates` with status `pending` and `review_deadline < now()`.
- Sets status `approved`, `auto_approved = true`.
- Inserts a review row (`action='auto_approved'`), activity entry, and grouped notification to the business.
Configurable review period: `departments.review_period_days` (default 7); `review_deadline` computed from that on insert via trigger.

## Technical notes

- `cer_department` values map to `cer_category` via `department_for_category(category)`; backfill sets `projects.owning_department` from existing categories.
- Storage: reuse `project-media` bucket; extend RLS to grant department users read on media of projects in their department, write for review attachments under `reviews/{update_id}/…`.
- All new tables get standard `GRANT` block + RLS + `updated_at` trigger.
- Frontend: reuse existing `useAuth` — add `department` to `AppRole` and expose `departmentId`/`departmentCode`.
- Sidebar & dashboards re-use existing `Tile` / `Card` components for visual consistency.

## Out of scope (deferred, matches earlier deferrals)

- Cross-department reassignment UI, PDF export of audit trail, per-department analytics beyond the dashboard cards, department-to-department comments.

Reply "go" to build, or tell me what to adjust (department list, review period default, category→department mapping, etc.).
