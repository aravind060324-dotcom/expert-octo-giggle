# MVP E2E / Pilot checklist

Manual (or Playwright-assisted) workflow covering Step 5.1. Mark each item after verification on the target environment.

**Environment:** ___________ **Date:** ___________ **Tester:** ___________

## Workflow

| # | Step | Pass |
| --- | --- | --- |
| 1 | Register company → complete onboarding → land on dashboard | ☐ |
| 2 | Admin invites manager + executive; both can sign in | ☐ |
| 3 | Add ≥2 suppliers (active); deactivate one and confirm status | ☐ |
| 4 | Create multi-line PO (≥2 lines); original commitment set once | ☐ |
| 5 | Confirm PO → revise commitment (reason required; original unchanged; revision history) → create follow-up → complete with outcome → partial delivery → full delivery | ☐ |
| 6 | Past-dated open PO shows **overdue** (badge/list); status not auto-delivered | ☐ |
| 7 | Dashboard KPIs and Performance page match known deliveries / OTD helpers | ☐ |
| 8 | Notifications appear for key events; cron dry-run creates reminders; second identical run creates **zero** duplicates; cron without secret → 401 | ☐ |
| 9 | CSV exports (open / overdue / upcoming / performance / follow-ups / monthly) download with correct org-scoped rows | ☐ |
| 10 | Cross-tenant: Org B cannot read Org A suppliers, POs, follow-ups, exports ([`RLS_TEST.md`](./RLS_TEST.md)) | ☐ |

## UX bar

| Check | Pass |
| --- | --- |
| Loading state visible when navigating between primary pages | ☐ |
| Empty states (no suppliers / POs / follow-ups / notifications) show clear CTAs | ☐ |
| Form validation messages on invalid submit | ☐ |
| Overdue / critical POs visually distinct | ☐ |
| Sidebar usable on tablet / narrow viewport | ☐ |
| Tables scroll horizontally on small screens without breaking layout | ☐ |

## Exit criteria (problem statement)

| Criterion | Pass |
| --- | --- |
| Company can register and create workspace | ☐ |
| Users manage suppliers | ☐ |
| Multi-line POs with traceable commitments | ☐ |
| Original + revised commitments preserved | ☐ |
| Follow-ups and outcomes recorded | ☐ |
| Overdue POs identified automatically | ☐ |
| Pending/overdue follow-ups visible | ☐ |
| Partial deliveries tracked correctly | ☐ |
| Supplier performance from history | ☐ |
| Manager dashboard available | ☐ |
| Company data isolated | ☐ |
| Deployed and usable by a pilot customer | ☐ |

## Automated helpers

```bash
npm test                 # domain + security unit tests
npm run test:e2e         # Playwright smoke (auth pages, redirects, cron 401)
```

Optional full UI path: set `E2E_EMAIL` / `E2E_PASSWORD` for an existing workspace user (see `e2e/authenticated-smoke.spec.ts`).
