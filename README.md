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

## Environment variables

Supabase connection details are read from the environment. Set the following in
your deployment environment (e.g. Vercel Project Settings → Environment
Variables) or in a local `.env` file:

- `VITE_SUPABASE_URL` / `SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-side only)
