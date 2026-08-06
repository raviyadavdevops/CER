# Deployment guide

How to stand up the Haryana CER Portal in a **completely fresh environment** —
new Supabase project, new Resend account, new domain. Nothing in the app code
needs to change for a new environment; it's all configuration.

> Copy `.env.example` to `.env` first and fill values in as you go. `.env` is
> gitignored — never commit real secrets.

## Prerequisites

- [Bun](https://bun.sh)
- [Supabase CLI](https://supabase.com/docs/guides/cli)
- Node.js (used by the `email:*` config scripts)
- Accounts: Supabase, Resend, Vercel

```bash
bun install
```

---

## 1. New Supabase project

1. Create a project at [supabase.com](https://supabase.com). Note the **project ref** (the 20-char id in the URL).
2. **Settings → API** — copy into `.env`:
   - Project URL → `SUPABASE_URL` and `VITE_SUPABASE_URL`
   - publishable / anon key → `SUPABASE_PUBLISHABLE_KEY` and `VITE_SUPABASE_PUBLISHABLE_KEY`
   - service_role (secret) key → `SUPABASE_SERVICE_ROLE_KEY` (server-only — never expose to the client)
   - project ref → `SUPABASE_PROJECT_ID` and `VITE_SUPABASE_PROJECT_ID`
3. **Account → Access Tokens** — generate a token (starts with `sbp_`) → `SUPABASE_ACCESS_TOKEN`.
4. Point the CLI config at the new project: set `project_id` in `supabase/config.toml` to your ref.
5. Link and push the schema (all migrations in `supabase/migrations/`):
   ```bash
   supabase link --project-ref <your-ref>
   supabase db push
   ```
   The CLI authenticates with `SUPABASE_ACCESS_TOKEN` (export it or keep it in `.env`).
6. (Only if you change the schema) regenerate types:
   ```bash
   supabase gen types typescript --linked --schema public > src/integrations/supabase/types.ts
   ```

## 2. Bootstrap admin

New signups land **pending** with no access; an admin approves them. Seed the
first admin **before** signing up so there's an approver:

- **Option A** (fresh clone) — edit the seed in
  `supabase/migrations/20260803100100_account_approval_flow.sql`, replacing
  `ravidv2000@gmail.com` with your admin email, then `supabase db push`.
- **Option B** (already pushed) — run in the Supabase SQL editor:
  ```sql
  insert into private.admin_bootstrap_emails (email)
  values ('you@example.com') on conflict do nothing;
  ```

That email auto-approves as `admin` + `government` on signup. Others sign up and
you approve them under **Administration → Access Requests**.

## 3. New Resend (transactional email)

1. Create a [Resend](https://resend.com) account.
2. **Verify your sending domain** (add the DNS records Resend shows). For quick
   testing you can use `onboarding@resend.dev`, which only delivers to your own inbox.
3. Create an **API key**.
4. In `.env`: `RESEND_API_KEY`, `RESEND_FROM` (a sender on the verified domain,
   e.g. `no-reply@yourdomain`), `RESEND_FROM_NAME`.

## 4. Auth URLs + email config

Set your app origin in `.env` (keep localhost for local dev):

```bash
APP_SITE_URL=https://your-domain
APP_REDIRECT_URLS=https://your-domain/**,http://127.0.0.1:5273/**,http://localhost:5273/**
```

Push email + URL config to Supabase in one shot:

```bash
bun run email:resend
```

This sets: Supabase Auth SMTP → Resend, the **Site URL**, the redirect
**allow-list**, and the password-reset **email template** (which links back to
`/reset-password` on whichever origin the request came from).

To fall back to Supabase's built-in (rate-limited) mailer: `bun run email:supabase`.

## 5. Deploy to Vercel

1. Import the repo into Vercel.
2. **Settings → Environment Variables** (Production + Preview) — add the app
   runtime vars only (see the table below): the `SUPABASE_*` and
   `VITE_SUPABASE_*` values. Do **not** add `SUPABASE_ACCESS_TOKEN`, `RESEND_*`,
   or `APP_*` — those are used only by local scripts/CLI.
3. Install/build just work: `.npmrc` (`legacy-peer-deps`) lets Vercel's
   `npm install` resolve, and `bun run build` emits `.vercel/output` via the
   nitro Vercel preset, which Vercel detects automatically.
4. **Settings → Domains** — add your domain and point DNS.
5. Make sure `APP_SITE_URL` / `APP_REDIRECT_URLS` in `.env` match the live
   domain, then re-run `bun run email:resend`.

## 6. Verify

1. Open the site → **Create account** with your bootstrap admin email.
2. Confirm the email (delivered via Resend) → sign in → you land in the portal
   with the **Administration** section.
3. Test **Forgot your password?** from the live domain — the link should return
   you to the live site's `/reset-password`.

---

## Switching domains later

No code changes. In `.env` update `APP_SITE_URL` and add the new origin to
`APP_REDIRECT_URLS`, run `bun run email:resend`, and add the domain in Vercel.
The app derives redirect URLs from `window.location.origin` at runtime, so links
always match wherever it's hosted.

> Security note: don't use a broad `https://*.vercel.app/**` in the allow-list —
> it lets a reset be redirected to any Vercel site (token-capture risk). List
> your specific domain(s).

## Background jobs & auto-approval (important)

Progress-update review has a **deadline-based auto-approval** so a project isn't
blocked forever if an officer never reviews an update. This runs in the database,
not the app.

- **Defined in:** `supabase/migrations/20260723083727_4f3831ab-...sql`.
- **Review deadline:** on insert, `public.tg_updates_set_review_deadline` stamps
  each progress update with `review_deadline = created_at + review_period_days`,
  read from `public.departments.review_period_days` (default **7 days**, per department).
- **The job:** `private.run_auto_approvals()` runs on a **pg_cron** schedule named
  `cer_auto_approvals`, **every 15 minutes** (`*/15 * * * *`). It finds progress
  updates that are still `pending`, past their `review_deadline`, with **no
  objection or info-request** raised, and flips them to `auto_approved`
  ("Reviewed – No Objection (automatic)"), logs a review row, and notifies the business.
- **Knock-on effect:** an approved/auto-approved **"Project Closed"** update
  completes the project (migration `20260807130000_...sql`), so an unreviewed
  closeout will **auto-complete** the project once its review deadline passes.

To require explicit human approval instead (disable auto-approval), unschedule the
cron job in the Supabase SQL editor:

```sql
select cron.unschedule('cer_auto_approvals');
-- re-enable:
select cron.schedule('cer_auto_approvals', '*/15 * * * *', 'select private.run_auto_approvals();');
```

Adjust the review window per department via `public.departments.review_period_days`.

## Environment variable reference

| Variable                                                                                       | Used by                             | Set on Vercel? |
| ---------------------------------------------------------------------------------------------- | ----------------------------------- | -------------- |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_PROJECT_ID` | App (SSR / server functions)        | ✅             |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`               | App (client bundle, build-time)     | ✅             |
| `SUPABASE_ACCESS_TOKEN`                                                                        | Supabase CLI + `email:*` scripts    | ❌ local only  |
| `RESEND_API_KEY`, `RESEND_FROM`, `RESEND_FROM_NAME`                                            | `email:resend` (sets Supabase SMTP) | ❌ local only  |
| `APP_SITE_URL`, `APP_REDIRECT_URLS`                                                            | `email:*` scripts                   | ❌ local only  |

The app never calls Resend directly — Resend is wired in as Supabase's SMTP
provider, so only the config script needs the Resend key.
