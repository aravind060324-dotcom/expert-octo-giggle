# VendorTrack — Phase-Wise Implementation Plan

Detailed implementation plan derived from [`architecture.md`](./architecture.md) and scoped by [`problemststement.md`](./problemststement.md).

> **Rule:** Complete and verify each phase before starting the next. Do not build Phase 2 or Phase 3 product features until a real pilot uses the MVP.

---

## 0. Plan Overview

### Product roadmap (macro)

| Product phase | Goal | When |
| --- | --- | --- |
| **MVP (Phase 1)** | Deployable multi-tenant SaaS for daily supplier follow-ups | Build first — this plan’s Steps 0–5 |
| **Business enhancements (Phase 2)** | WhatsApp, Excel import, attachments, richer roles/reports | After pilot validation |
| **AI & automation (Phase 3)** | Risk scoring, auto recommendations, AI assistant | After paid usage signals |

### MVP engineering steps (micro)

| Step | Name | Outcome |
| --- | --- | --- |
| 0 | Prerequisites & scaffolding | Repo, tooling, env, empty app shell |
| 1 | Foundation | Auth, org, roles, full schema, RLS |
| 2 | Suppliers & purchase orders | Supplier CRUD, PO lifecycle, deliveries, revisions |
| 3 | Follow-ups & notifications | Tasks, history, in-app + email cron |
| 4 | Dashboard, performance, export | KPIs, reports, search, CSV |
| 5 | Hardening & pilot launch | E2E tests, security proof, Vercel production |

### Working method (every task group)

Before coding each module, document briefly:

1. Database changes  
2. Business logic  
3. Files / components to create  
4. Security considerations  
5. How it will be tested  

Then implement → test → only then advance.

---

## Step 0 — Prerequisites & Scaffolding

**Goal:** Runnable Next.js app with shared conventions, no business features yet.

### Tasks

| ID | Task | Details |
| --- | --- | --- |
| 0.1 | Create Next.js + TypeScript project | App Router, ESLint, absolute imports |
| 0.2 | Install stack | Tailwind, shadcn/ui, Supabase SSR clients, Zod, Recharts (later use) |
| 0.3 | Folder skeleton | Match architecture §5.1 (`app/`, `components/`, `lib/`, `supabase/migrations/`) |
| 0.4 | Env template | `.env.example` with Supabase URL/anon/service role, email, cron secret |
| 0.5 | Supabase project | Create project; link CLI; confirm local or remote migration workflow |
| 0.6 | Base layout shell | Root layout + placeholder `(auth)` and `(app)` route groups |
| 0.7 | Domain stubs | Empty `lib/domain/{po-status,overdue,quantities,performance}.ts` with exported types |
| 0.8 | Git hygiene | `.gitignore` for env secrets; never commit service-role key |

### Deliverables

- App boots locally (`npm run dev`)
- shadcn button/input available
- Documented env vars
- Empty authenticated layout placeholder (sidebar stub OK)

### Exit criteria

- [ ] TypeScript builds clean
- [ ] No secrets in repo
- [ ] Folder structure matches architecture

### Out of scope

Business tables, auth UI beyond placeholders, dashboard data.

---

## Step 1 — Project Foundation

**Goal:** Secure multi-tenant workspace: register → create org → land in empty app with RLS protecting all tables.

### 1.1 Database schema (all MVP tables)

Create migrations for:

| Table | Minimum columns / notes |
| --- | --- |
| `organizations` | id, name, address, industry, contact, timezone (default IST), timestamps |
| `profiles` | id (= auth.users), organization_id, full_name, role, timestamps |
| `suppliers` | org, name, contact, email, phone, address, category, payment_terms, status, notes |
| `supplier_contacts` | org, supplier_id, name, email, phone (schema ready; light UI later) |
| `purchase_orders` | org, supplier_id, po_number, po_date, original/current commitment dates, priority, owner_id, status, notes |
| `purchase_order_items` | org, po_id, material, part_number, description, qty ordered/received, uom, unit_price |
| `commitment_revisions` | org, po_id, previous_date, new_date, reason, changed_by, created_at |
| `delivery_updates` | org, po_id, dispatch_date, receipt_date, remarks, created_by, created_at |
| `follow_up_tasks` | org, supplier_id, po_id?, follow_up_at, assignee, method, purpose, outcome, next_follow_up_at, status, remarks |
| `notifications` | org, user_id, type, title, body, entity refs, dedupe_key, read_at, created_at |
| `audit_logs` | org, actor_id, action, entity_type, entity_id, before/after JSON, created_at |

Also:

- Enums / check constraints for roles, PO status, priority, follow-up method/outcome  
- Indexes from architecture §6.4  
- FKs with `organization_id` on every tenant table  

### 1.2 Row Level Security

| Task | Details |
| --- | --- |
| Enable RLS | All tenant tables |
| Membership helper | SQL function: current user’s `organization_id` |
| Policies | SELECT/INSERT/UPDATE/DELETE scoped to same org |
| Role gates | Admin-only for user invite / org settings where applicable |
| Storage | Bucket path prefix `/{organization_id}/…` (policies even if upload UI is later) |

### 1.3 Auth & onboarding UX

| Page | Behavior |
| --- | --- |
| Register | Create auth user → create org → profile role=`admin` → onboarding |
| Login | Session cookie; redirect to dashboard or onboarding if incomplete |
| Onboarding | Company name, address, industry, contact |
| Middleware | Protect `(app)/*`; redirect unauthenticated users |

### 1.4 User management & settings (MVP-thin)

| Task | Details |
| --- | --- |
| Users page | Admin lists profiles; add/invite user; assign role |
| Settings page | Edit organization profile |
| Audit | Log org updates and role changes |

### 1.5 App shell

- Left sidebar nav (links can 404 stubs until later steps)
- Top header: org name, notification bell stub, user menu, logout
- Loading / empty / error primitives

### Files to create (indicative)

```text
supabase/migrations/0001_init.sql
lib/supabase/{client,server,admin}.ts
app/(auth)/{login,register,onboarding}/page.tsx
app/(app)/layout.tsx
app/(app)/users/page.tsx
app/(app)/settings/page.tsx
lib/validations/{auth,organization,user}.ts
middleware.ts
```

### Tests

| Test | Expected |
| --- | --- |
| Register + onboard | Org + admin profile exist |
| Cross-tenant read | User A cannot SELECT org B suppliers/POs |
| Role gate | Non-admin cannot invite users |
| Service role | Not present in any client bundle |

### Exit criteria

- [ ] All tables migrated with RLS on
- [ ] Auth + onboarding + users + settings usable
- [ ] Documented RLS test results
- [ ] Shell navigable

**Do not start Step 2 until cross-tenant isolation is proven.**

---

## Step 2 — Suppliers & Purchase Orders

**Goal:** Procurement can manage suppliers and full PO delivery accountability (line items, status, revisions, partial receipts).

### 2.1 Domain logic first

Implement and unit-test pure helpers:

| Module | Functions |
| --- | --- |
| `quantities.ts` | `pendingQuantity`, `poPendingQuantity`, `isFullyDelivered` |
| `overdue.ts` | `isOverdue(po, today)` |
| `po-status.ts` | Allowed transitions; never auto-deliver on date pass |

### 2.2 Supplier management

| Task | Details |
| --- | --- |
| Directory page | Table: search, filter by category/status, pagination |
| Create / edit | Zod-validated form; soft deactivate |
| Detail page | Header info; linked POs list (read-only until POs exist); placeholder for performance |
| Server actions | create / update / deactivate; audit on changes |

### 2.3 Purchase order management

| Task | Details |
| --- | --- |
| PO list | Filters: status, supplier, priority, owner, date range; overdue badge |
| Create PO | Header + dynamic line items; set original = current commitment date once |
| Edit PO | Editable fields; **block overwrite of original_committed_delivery_date** |
| Assign owner | From org profiles |
| Status transitions | Guided control using `po-status` rules |
| Cancel | Status cancelled; excluded from performance later |

### 2.4 Commitment revisions

| Task | Details |
| --- | --- |
| Revise date action | Require new date + reason |
| Persist | Insert `commitment_revisions`; update `current_committed_delivery_date` only |
| Audit + notify | Write `audit_logs`; optional in-app notification (table ready) |
| UI | Revision history on PO detail |

### 2.5 Delivery updates & partial receipts

| Task | Details |
| --- | --- |
| Record update | Dispatch/receipt dates, remarks, per-line received quantities |
| Quantity math | Update `received_quantity`; recompute pending |
| Status sync | `partially_delivered` if any pending; `delivered` only when all verified received |
| Timeline | Chronological merge of revisions + deliveries on PO detail |

### 2.6 Pages completed this step

1. Supplier directory  
2. Supplier detail  
3. PO listing  
4. PO create/edit  
5. PO detail + delivery timeline  

### Files to create (indicative)

```text
app/(app)/suppliers/...
app/(app)/purchase-orders/...
components/suppliers/*
components/purchase-orders/*
lib/validations/{supplier,purchase-order,delivery,commitment}.ts
lib/domain/{quantities,overdue,po-status}.ts  (complete)
```

### Tests

| Scenario | Expected |
| --- | --- |
| Create PO with 3 lines | Lines persist; pending = ordered |
| Partial receipt | Pending reduced; status partially_delivered |
| Full receipt | Status delivered |
| Past due date, qty pending | `isOverdue` true; status not auto-delivered |
| Revise commitment | Original unchanged; revision row exists |
| Cross-org PO | Inaccessible via RLS |

### Exit criteria

- [ ] Supplier CRUD works
- [ ] Multi-line POs create/edit/list/detail work
- [ ] Revisions append-only; original date immutable
- [ ] Partial delivery math correct in UI and domain helpers
- [ ] Overdue computed, not faked as workflow status

---

## Step 3 — Follow-ups & Notifications

**Goal:** Core differentiator live — scheduled follow-ups, outcomes, history, reminders without an open browser.

### 3.1 Follow-up tasks

| Task | Details |
| --- | --- |
| Create / edit | Supplier required; PO optional; assignee, method, purpose, datetime |
| Lists | Tabs/filters: Today, Overdue, Upcoming, Completed, Assigned to me |
| Complete flow | Outcome + remarks; optional commitment revision; optional next follow-up → new task |
| History | Embedded on PO detail and supplier detail |
| Permissions | Executives manage assigned/own; managers see team |

### 3.2 In-app notifications

| Task | Details |
| --- | --- |
| Notification records | Insert on key events (follow-up due, overdue PO, commitment revised, etc.) |
| Inbox page | List, mark read, deep-link to entity |
| Header bell | Unread count + dropdown |

### 3.3 Email + cron

| Task | Details |
| --- | --- |
| Email provider | Wire Resend (or equivalent); templates for follow-up due / PO overdue |
| Cron route | `app/api/cron/reminders` protected by `CRON_SECRET` |
| Event queries | Follow-ups due today/overdue; POs due in 3/5/7 days; newly overdue; critical unconfirmed |
| Dedupe | Unique `dedupe_key` (org + type + entity + window); skip if exists |
| Reliability | Log failures; safe retries; no duplicate spam |
| Vercel cron | Configure schedule in `vercel.json` |

### 3.4 Audit coverage

Log: follow-up complete, commitment revision from follow-up outcome, notification dispatch failures (ops-level).

### Files to create (indicative)

```text
app/(app)/follow-ups/...
app/(app)/notifications/page.tsx
app/api/cron/reminders/route.ts
lib/email/*
lib/validations/follow-up.ts
components/follow-ups/*
components/notifications/*
vercel.json
```

### Tests

| Scenario | Expected |
| --- | --- |
| Create follow-up for today | Appears in Today list |
| Past due incomplete | Appears in Overdue |
| Complete with next date | New task created; history retained |
| Cron dry-run twice | Second run creates zero duplicate notifications |
| Cron without secret | 401 |
| Email failure | Logged; in-app still created |

### Exit criteria

- [ ] Follow-up CRUD + completion workflow done
- [ ] History visible on PO and supplier
- [ ] In-app notifications usable
- [ ] Cron creates reminders with dedupe
- [ ] Basic email reminders send in staging

---

## Step 4 — Dashboard, Performance, Search & Export

**Goal:** Managers see actionable KPIs; performance is evidence-based; data is searchable and exportable.

### 4.1 Performance engine

| Task | Details |
| --- | --- |
| Complete `performance.ts` | Original OTD %, latest OTD %, avg delay, revision count, pending orders |
| Eligibility | Exclude cancelled; define completed = delivered with receipt |
| Filters | Month / quarter / year |
| Surfaces | Supplier detail KPIs; Performance reports page |

### 4.2 Management dashboard

| KPI / widget | Behavior |
| --- | --- |
| Active suppliers | Count status=active |
| Open POs | Non-delivered, non-cancelled |
| Awaiting confirmation | Status filter |
| Due this week | Current commitment in window + pending |
| Overdue POs | Domain `isOverdue` |
| Today / overdue follow-ups | From tasks |
| Completed deliveries | Count |
| Org OTD rate | Performance helper |
| Charts | Status distribution, monthly trends, OTD by supplier (Recharts) |
| Action lists | Overdue by supplier, upcoming commitments, critical/high POs |
| Drill-through | Every KPI links to filtered list |

### 4.3 Global search

Org-scoped search across supplier name, PO number, material, part number, assignee, status. Results page or command palette → entity links.

### 4.4 Reports & CSV export

| Report | Export |
| --- | --- |
| Open POs | CSV |
| Overdue POs | CSV |
| Upcoming deliveries | CSV |
| Supplier performance | CSV |
| Follow-up activity | CSV |
| Monthly procurement summary | CSV |

Implement via `app/api/export/...` or server actions streaming CSV. Excel import / PDF = **not** this step.

### 4.5 Pages completed this step

1. Dashboard (real data)  
2. Supplier performance reports  
3. Search UX  
4. Export actions on list/report pages  

### Files to create (indicative)

```text
app/(app)/dashboard/page.tsx
app/(app)/performance/page.tsx
components/dashboard/*
lib/domain/performance.ts
app/api/export/[report]/route.ts
components/shared/global-search.tsx
```

### Tests

| Scenario | Expected |
| --- | --- |
| Seeded org with known OTD | Dashboard % matches helper |
| Cancelled PO | Excluded from OTD denominator |
| KPI click overdue | Filtered PO list matches count |
| CSV export | Correct columns; org-scoped rows only |
| Empty org | Empty states, not errors |

### Exit criteria

- [x] Dashboard KPIs match underlying queries
- [x] Performance page + supplier KPIs live
- [x] Search returns expected entities
- [x] CSV exports work for MVP report set

---

## Step 5 — Hardening, E2E & Pilot Deployment

**Goal:** Production-ready MVP a real manufacturer can use daily.

### 5.1 End-to-end workflow tests

Script or manual checklist covering ([`PILOT_CHECKLIST.md`](./PILOT_CHECKLIST.md)):

1. Register company → onboard  
2. Add users (manager + executive)  
3. Add suppliers  
4. Create multi-line PO  
5. Confirm → revise commitment → follow up → partial delivery → complete delivery  
6. Verify overdue detection on a past-dated PO  
7. Verify dashboard and performance numbers  
8. Verify notifications/cron  
9. Export CSV  
10. Attempt cross-tenant access (must fail)

Automated: Playwright smoke in `e2e/` (`npm run test:e2e`); optional `E2E_EMAIL`/`E2E_PASSWORD` authenticated path.

### 5.2 Security hardening

- [x] RLS re-test procedure documented ([`RLS_TEST.md`](./RLS_TEST.md))  
- [x] Confirm no service-role in client (`lib/security/service-role-guard.test.ts`)  
- [x] Cron secret required (`lib/cron/authorize.ts` + tests)  
- [x] Zod on every mutation (incl. deactivate / cancel / mark-read)  
- [x] File/storage policies in migrations (upload UI = Phase 2)  
- [x] Audit log sampling procedure in [`RLS_TEST.md`](./RLS_TEST.md)  

### 5.3 UX polish (MVP bar)

- Loading (`app/(app)/loading.tsx`), empty, success, error (`error.tsx`) on primary shell  
- Clear overdue/critical visual treatment  
- Responsive sidebar/tables on tablet (`TableScroll`)  
- Form validation messages  

### 5.4 Deploy

| Task | Details |
| --- | --- |
| Vercel project | Connect repo; preview + production — see [`DEPLOY.md`](./DEPLOY.md) |
| Env vars | Supabase, email, cron secret |
| Migrations | Applied to production Supabase |
| Cron | Enabled in production (`vercel.json`) |
| Smoke test | Full workflow on production URL ([`PILOT_CHECKLIST.md`](./PILOT_CHECKLIST.md)) |
| Pilot readiness | Seed optional demo data **only** in pilot sandbox, not as fake production logic |

### Exit criteria (MVP success — from problem statement)

Product features ready; mark each after live pilot verification:

- [x] Company can register and create workspace  
- [x] Users manage suppliers  
- [x] Multi-line POs with traceable commitments  
- [x] Original + revised commitments preserved  
- [x] Follow-ups and outcomes recorded  
- [x] Overdue POs identified automatically  
- [x] Pending/overdue follow-ups visible  
- [x] Partial deliveries tracked correctly  
- [x] Supplier performance from history  
- [x] Manager dashboard available  
- [x] Company data isolated (RLS + test docs)  
- [ ] Deployed and usable by a pilot customer *(ops: follow DEPLOY.md)*  


**First milestone:** One real manufacturing company uses VendorTrack for daily supplier follow-ups.

---

## Product Phase 2 — Business Enhancements

> Prefer pilot usage first; implemented in-repo as optional enhancements (migration `0003_phase2.sql`).

| Workstream | Scope | Status |
| --- | --- | --- |
| WhatsApp | Cloud API outbound via prefs + inbound webhook `/api/webhooks/whatsapp` | ☑ |
| Excel bulk import | `/import` — suppliers + POs with validation report | ☑ |
| Attachments | PO detail Documents panel → `organization-files` | ☑ |
| Advanced reporting | `/reports` comparisons + saved views | ☑ |
| Roles | `viewer` role; role change UI; assignment defaults; exec owns PO edits | ☑ |
| Notification prefs | `/settings/notifications` channels + quiet hours | ☑ |

**Exit:** Measurable reduction in missed follow-ups for paying tenants; import used without data corruption.

Apply: `npx supabase db push` (includes `0003_phase2.sql`).

---

## Product Phase 3 — AI & Automation

> Prefer stable Phase 2 + data volume; implemented with deterministic scoring + optional LLM (`AI_API_KEY`).

| Workstream | Scope | Status |
| --- | --- | --- |
| AI follow-up drafts | PO detail draft generator (template + optional LLM) | ☑ |
| Delay risk scoring | `/insights` ranked PO/supplier risk | ☑ |
| Auto recommendations | Suggested follow-ups → Accept/Dismiss (creates task only on Accept) | ☑ |
| Pattern analysis | Supplier delay patterns from completed history | ☑ |
| Production impact alerts | Critical/high + overdue/near-due flags | ☑ |
| Procurement assistant | `/assistant` org-scoped Q&A | ☑ |

**Exit:** Recommendations accepted/edited by users; no silent auto-changes to commitments without human confirmation.

Apply: `npx supabase db push` (includes `0004_phase3.sql`).

---

## Dependency Graph

```text
Step 0 Scaffold
    │
    ▼
Step 1 Foundation (Auth + Schema + RLS)
    │
    ▼
Step 2 Suppliers + POs + Deliveries + Revisions
    │
    ├──────────────────┐
    ▼                  ▼
Step 3 Follow-ups   (can overlap polish on Step 2 UI)
    + Notifications
    + Cron/Email
    │
    ▼
Step 4 Dashboard + Performance + Search + CSV
    │
    ▼
Step 5 Hardening + Production + Pilot
    │
    ▼
[Pilot validation gate]
    │
    ├──▶ Product Phase 2
    │
    └──▶ Product Phase 3 (after Phase 2)
```

---

## Suggested Sequencing Notes for Cursor

1. **Never generate the entire app in one pass.**  
2. After Step 1, keep a short `RLS_TEST.md` or script proving isolation.  
3. Implement domain helpers **before** UI that depends on them (overdue, quantities, performance).  
4. Prefer server actions + Zod; share types with forms.  
5. Ship vertical slices: e.g. “revise commitment” end-to-end before polishing charts.  
6. Treat follow-ups (Step 3) as the product wedge — dashboard without follow-ups is incomplete MVP.  
7. Do not add mock data paths that can ship to production workflows.

---

## Tracking Checklist (MVP)

| Step | Status | Owner | Notes |
| --- | --- | --- | --- |
| 0 Scaffolding | ☑ | | Completed — Next.js shell, shadcn, Supabase clients, domain stubs |
| 1 Foundation + RLS | ☑ | | Completed — auth, schema, RLS |
| 2 Suppliers & POs | ☑ | | Completed — CRUD, revisions, deliveries |
| 3 Follow-ups & notifications | ☑ | | Completed — tasks, inbox, cron/email |
| 4 Dashboard & export | ☑ | | Completed — KPIs, performance, search, CSV exports |
| 5 Hardening & pilot deploy | ☑ | | Completed — E2E/security docs, UX polish, deploy runbook |
| Pilot customer live | ☐ | | Gate for Phase 2 — run DEPLOY.md + PILOT_CHECKLIST on prod |
| Product Phase 2 | ☑ | | Attachments, import, prefs, reports, roles, WhatsApp scaffold |
| Product Phase 3 | ☑ | | Risk, drafts, recommendations, patterns, impact, assistant |

---

## Related Docs

- [`problemststement.md`](./problemststement.md) — product requirements and success criteria  
- [`architecture.md`](./architecture.md) — system design, data model, and flows  
