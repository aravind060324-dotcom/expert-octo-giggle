# Edge-case test results

**Source:** [`edgecases.md`](./edgecases.md)  
**Date:** 2026-12-02 (re-run)  
**Env:** local unit + Playwright smoke + live browser workflow on `http://127.0.0.1:3000`

## Automated run

| Suite | Result |
| --- | --- |
| `npm test` (Vitest) | **81 passed** / 20 files |
| `npm run test:e2e` (public smoke) | **4 passed**, 1 skipped (no `E2E_EMAIL`/`E2E_PASSWORD`) |
| §17 regression (`lib/domain/edgecases.regression.test.ts`) | **12 passed** |

## Live functional smoke (new org)

Registered **EdgeCase Manufacturing Co** and walked core flows:

| Check | Result |
| --- | --- |
| Register → onboarding → dashboard | **PASS** (empty states; OTD shows `—` not `0%`) |
| Add 2 suppliers | **PASS** |
| Multi-line PO (`PO-EDGE-001`, 2 lines, past commitment, critical) | **PASS** |
| Overdue badge while status not auto-delivered | **PASS** |
| Status → awaiting confirmation | **PASS** |
| Partial receipt (40/100 on line 1) → pending 110, status partially delivered | **PASS** |
| Dashboard KPIs (Overdue 1, Active suppliers 2, Open POs 1, Critical/high 1) | **PASS** |
| Cron without secret → 401; with secret → 200 | **PASS** |
| Phase 2 pages: `/import`, `/reports`, `/settings/notifications`, Documents panel | **PASS** (load) |
| Phase 3: `/insights` risk+recommendations, `/assistant` LLM flag + overdue Q&A | **PASS** |
| Unauthenticated app routes → redirect login | **PASS** |

## §17 High-priority suite

| # | Cases | Result | How verified |
| --- | --- | --- | --- |
| 1 | OD-01 / OD-02 / PO-06 | **PASS** | Unit + live overdue badge with pending qty |
| 2 | PO-03 / REV-05 | **PASS** | Unit + UI copy that original stays immutable |
| 3 | QTY-02 / QTY-09 / QTY-10 | **PASS** | Unit + live partial receipt accumulation |
| 4 | PERF-01 / PERF-02 / PERF-04 | **PASS** | Unit + empty org OTD `—` |
| 5 | FU-04 / FU-09 | **PASS** | Unit tests |
| 6 | NOT-01 / NOT-05 | **PASS** | Unit + cron 401/200 probe |
| 7 | AUTH-03 / SEC-01 / SEC-02 | **PASS*** | Code/RLS; *live two-org probe still manual* |
| 8 | UI-01 / PERF-08 | **PASS** | Dashboard overdue count matched open overdue PO |
| 9 | REV-08 / TZ-02 / OD-06 | **PASS** | Unit IST calendar |
| 10 | CON-03 | **PARTIAL** | Compensating header delete — not one DB txn |

## Issues observed this run

| Severity | Issue |
| --- | --- |
| Medium | Intermittent `InvariantError` on `cookies()` after some PO POSTs (Next.js bug path → 500 blank page; refresh recovered) |
| Low | `Date.now()` prerender warnings from `AppShellLayout` on many routes |
| Low | Dashboard “Today's follow-ups” subtitle showed `2026-12-01 IST` while page date is `02 Dec 2026` |
| Info | Assistant answered “via rules” for overdue Q even with `AI_API_KEY` set (correct facts; LLM polish may not have been used for that path) |
| Gap | Authenticated Playwright path skipped — set `E2E_EMAIL` / `E2E_PASSWORD` to enable |
| Gap | Full RLS two-org probe still needs [`RLS_TEST.md`](./RLS_TEST.md) |

## Catalog status (condensed)

### Pass (domain / code / live enforced)

AUTH-01, AUTH-03–05, AUTH-07†, SUP-01/02/05–07, PO-01–09, PO-13–14, QTY-01–02, QTY-04, QTY-06–10, REV-01–07, DEL-02–08, DEL-01†, OD-01–02, FU-01–07, FU-09†, FU-12, NOT-02–06, PERF-01–08, UI-02–04, UI-06, SEC-01–06†, TZ-01, RBAC-01 (mutate), CON-05 (read joins)

† Previously hardened.

### Partial / remaining gaps

| ID | Gap |
| --- | --- |
| CON-03 | PO create not wrapped in one DB transaction |
| AUTH-02 | No idempotent double-submit guard beyond email uniqueness |
| AUTH-06 | No self-demote / sole-admin guard |
| FU-11 | List shows all org follow-ups; exec scope only on mutate |
| FU-10 | Allow on cancelled PO but no UI warning |
| NOT-07/09 | Cron not per-org try/catch; no cursor pagination |
| UI-05 | CSV export does not mirror every list filter |
| UI-08 | Chart month bucketing not fully IST-local |
| QTY-05 | Cannot add lines after create (header-only edit) |
| PO-12 | No optimistic locking |

### Manual / live still required

| ID | Action |
| --- | --- |
| AUTH-03 live | Two orgs — follow [`RLS_TEST.md`](./RLS_TEST.md) |
| PILOT full path | Invite users, full follow-up complete, CSV set, deactivate supplier |
| AUTH-08 / FU-08 / PO-10 | Deactivated user/owner UX with real auth users |

## Commands

```bash
npm test
npm run test:e2e
# optional signed-in: set E2E_EMAIL / E2E_PASSWORD
```
