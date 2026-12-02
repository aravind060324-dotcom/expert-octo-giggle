# Supabase setup

Migrations in `migrations/` define the MVP schema (0001–0002), Phase 2 (0003), and Phase 3 AI tables (0004).

## One-time setup

1. Create a project at [https://supabase.com/dashboard](https://supabase.com/dashboard).
2. Copy API URL, anon key, and service role key into `.env.local` (see `.env.example`).
3. Link the CLI:

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

## Local stack (optional)

```bash
npx supabase start
```

Use local keys printed by the CLI in `.env.local` when developing offline.

## RLS verification

Full matrix and audit sampling: [`docs/RLS_TEST.md`](../docs/RLS_TEST.md).

1. Register two companies (two browsers / profiles).
2. As org A, insert a row into `suppliers` (UI or SQL with org A JWT).
3. As org B, confirm `select * from suppliers` returns only org B rows (empty if none).

Service-role key must never appear in client bundles or `NEXT_PUBLIC_*` vars. Guarded by `npm test`.
