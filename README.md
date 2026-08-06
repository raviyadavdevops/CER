# Haryana CER Portal

Centralised portal for managing, monitoring and archiving CER (Corporate
Environment Responsibility) projects across Haryana districts.

## Stack

- [TanStack Start](https://tanstack.com/start) (SSR + routing)
- TypeScript
- React
- [Tailwind CSS](https://tailwindcss.com)
- [Supabase](https://supabase.com) (database & auth)

## Getting started

This project uses [Bun](https://bun.sh) as the package manager and task runner.

Install dependencies:

```sh
bun install
```

Start the development server:

```sh
bun run dev
```

The app runs on [http://localhost:8080](http://localhost:8080).

## Other scripts

- `bun run build` — production build
- `bun run preview` — preview the production build locally
- `bun run lint` — run ESLint
- `bun run format` — format with Prettier
- `bun run email:resend` / `bun run email:supabase` — configure Supabase Auth email (SMTP provider, Site URL, redirect allow-list, reset-email template) from `.env`

## Environment variables

Copy [`.env.example`](.env.example) to `.env` and fill it in. The app runtime
needs the Supabase values; the `RESEND_*`, `SUPABASE_ACCESS_TOKEN`, and `APP_*`
vars are used only by local CLI/config scripts. See the reference table in
[DEPLOYMENT.md](DEPLOYMENT.md#environment-variable-reference).

## Deployment

For standing up a fresh environment (new Supabase project, Resend account, and
domain, then deploying to Vercel), follow the step-by-step runbook in
[DEPLOYMENT.md](DEPLOYMENT.md). Switching domains later needs no code changes —
just update `APP_SITE_URL` / `APP_REDIRECT_URLS` and re-run `bun run email:resend`.

Note: progress updates left unreviewed past their deadline are **auto-approved**
by a scheduled database job — see
[Background jobs & auto-approval](DEPLOYMENT.md#background-jobs--auto-approval-important).
