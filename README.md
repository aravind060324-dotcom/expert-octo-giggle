# VendorTrack

Supplier Commitment & Follow-up Management SaaS for small manufacturers.

> Never miss a supplier commitment again.

**Ownership:** Proprietary commercial software. See [LICENSE](./LICENSE). Source is not open for redistribution; `"private": true` in `package.json` prevents accidental npm publish.

## Stack

- Next.js (App Router) + TypeScript
- Tailwind CSS + shadcn/ui
- Supabase (Auth, PostgreSQL, Storage)
- Recharts, Zod
- Vercel (hosting + cron)
- Vitest + Playwright (unit + E2E smoke)

## Docs

| Doc | Purpose |
| --- | --- |
| [docs/problemststement.md](./docs/problemststement.md) | Product requirements |
| [docs/architecture.md](./docs/architecture.md) | System architecture |
| [docs/phasewiseimplementationplan.md](./docs/phasewiseimplementationplan.md) | Build plan |
| [docs/RLS_TEST.md](./docs/RLS_TEST.md) | Tenant isolation & security proof |
| [docs/PILOT_CHECKLIST.md](./docs/PILOT_CHECKLIST.md) | Full MVP E2E / pilot checklist |
| [docs/EDGECASE_TEST_RESULTS.md](./docs/EDGECASE_TEST_RESULTS.md) | Latest edge-case regression results |
| [docs/DEPLOY.md](./docs/DEPLOY.md) | Vercel + Supabase pilot deploy |
| [docs/ui-prompt.md](./docs/ui-prompt.md) | UI definition |
| [docs/edgecases.md](./docs/edgecases.md) | Corner cases |

## Getting started

```bash
cp .env.example .env.local
# Fill Supabase URL, anon key, service role key, CRON_SECRET, email keys

npm install
npx supabase db push   # apply migrations (linked project)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Unauthenticated users go to `/login`.

## Auth smoke path

1. `/register` — create account + company workspace (admin profile)
2. `/login` — session cookie via Supabase SSR
3. `/onboarding` — complete company profile if needed
4. `/dashboard` — KPIs, follow-ups, overdue lists; use sidebar for suppliers, POs, performance, exports

**RLS:** follow [docs/RLS_TEST.md](./docs/RLS_TEST.md). Service-role key must never appear in client bundles or `NEXT_PUBLIC_*` vars.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Local development server |
| `npm run build` | Production build |
| `npm run start` | Run production server |
| `npm run lint` | ESLint |
| `npm test` | Vitest (domain + security guards) |
| `npm run test:e2e` | Playwright smoke (auth pages, redirects, cron 401) |
| `npm run test:e2e:ui` | Playwright UI mode |

Optional authenticated E2E: set `E2E_EMAIL` / `E2E_PASSWORD` for an onboarded user.

## Pilot deploy

See [docs/DEPLOY.md](./docs/DEPLOY.md). Production checklist: [docs/PILOT_CHECKLIST.md](./docs/PILOT_CHECKLIST.md).

## Implementation status

- [x] **Step 0** — Scaffolding
- [x] **Step 1** — Foundation (auth, schema, RLS)
- [x] **Step 2** — Suppliers & purchase orders
- [x] **Step 3** — Follow-ups & notifications
- [x] **Step 4** — Dashboard, performance, export
- [x] **Step 5** — Hardening & pilot deploy readiness
- [x] **Product Phase 2** — Attachments, Excel import, prefs, reports, roles, WhatsApp
- [x] **Product Phase 3** — Risk scoring, drafts, recommendations, assistant
- [ ] **Pilot customer live** — production adoption gate
