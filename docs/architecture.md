# VendorTrack — System Architecture

Detailed architecture and application flow for VendorTrack, derived from [`problemststement.md`](./problemststement.md).

> **Positioning:** Supplier Follow-up and Delivery Accountability System for Small Manufacturers — not a generic ERP.

---

## 1. Architecture Goals

| Goal | Implication |
| --- | --- |
| Multi-tenant isolation | Every business record is scoped by `organization_id`; Supabase RLS enforces access |
| Commitment accountability | Original delivery dates are immutable; revisions are append-only history |
| Actionable procurement | Dashboard and notifications surface overdue POs and follow-ups first |
| Incremental MVP | Phase 1 only; no WhatsApp, AI, or advanced import until validated |
| Deployable SaaS | Vercel + Supabase; no service-role keys in the browser |

---

## 2. High-Level System Diagram

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                              Clients                                     │
│         Browser (Desktop / Tablet / Mobile) — Next.js App Router         │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ HTTPS
┌───────────────────────────────▼─────────────────────────────────────────┐
│                         Vercel (Next.js)                                 │
│  ┌─────────────┐  ┌──────────────────┐  ┌────────────────────────────┐  │
│  │ UI Pages    │  │ Server Actions / │  │ Cron / Scheduled Routes    │  │
│  │ (RSC + CSR) │  │ Route Handlers   │  │ (reminders & digests)      │  │
│  └──────┬──────┘  └────────┬─────────┘  └─────────────┬──────────────┘  │
│         │                  │                          │                   │
│         └──────────────────┼──────────────────────────┘                   │
│                            │ Supabase client (anon + user JWT)            │
│                            │ Service role only in trusted server paths    │
└────────────────────────────┼────────────────────────────────────────────┘
                             │
         ┌───────────────────┼───────────────────┐
         ▼                   ▼                   ▼
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│ Supabase Auth   │ │ PostgreSQL +    │ │ Supabase        │
│ (sessions, JWT) │ │ Row Level Sec.  │ │ Storage (docs)  │
└─────────────────┘ └────────┬────────┘ └─────────────────┘
                             │
                    ┌────────▼────────┐
                    │ Email Provider  │
                    │ (MVP reminders) │
                    └─────────────────┘
```

---

## 3. Technology Stack

| Layer | Choice | Role |
| --- | --- | --- |
| Framework | Next.js (App Router) + TypeScript | UI, server actions, API routes |
| Styling | Tailwind CSS + shadcn/ui | Professional B2B UI components |
| Auth | Supabase Auth | Email/password (MVP); JWT for RLS |
| Database | Supabase PostgreSQL | Source of truth + RLS |
| Files | Supabase Storage | PO attachments (Phase 2 primary; schema ready) |
| Charts | Recharts | Dashboard and performance charts |
| Email | Resend / similar low-cost provider | Follow-up and overdue emails |
| Jobs | Vercel Cron (or equivalent) | Daily reminders independent of open sessions |
| Hosting | Vercel | App + scheduled routes |

---

## 4. Multi-Tenancy Model

VendorTrack is **shared-schema, organization-scoped multi-tenancy**.

```text
Organization (tenant)
 ├── Profiles (users + roles)
 ├── Suppliers
 │    └── Supplier contacts
 ├── Purchase orders
 │    ├── Line items
 │    ├── Commitment revisions
 │    ├── Delivery updates
 │    └── Follow-up tasks
 ├── Notifications
 └── Audit logs
```

### Isolation rules

1. Every tenant-owned table includes `organization_id` (UUID FK → `organizations`).
2. RLS policies: `organization_id IN (SELECT organization_id FROM profiles WHERE id = auth.uid())`.
3. Role checks (Admin / Procurement Manager / Procurement Executive) applied in RLS and/or server actions.
4. Company A users never read or write Company B data — verified by automated RLS tests.
5. Service-role key is used only on the server for privileged jobs (cron, email dispatch); never shipped to the client.

---

## 5. Application Layer Architecture

### 5.1 Recommended folder structure

```text
/
├── app/
│   ├── (auth)/
│   │   ├── login/
│   │   ├── register/
│   │   └── onboarding/
│   ├── (app)/                    # authenticated shell
│   │   ├── layout.tsx            # sidebar + header + search + notifications
│   │   ├── dashboard/
│   │   ├── suppliers/
│   │   │   ├── page.tsx
│   │   │   └── [id]/
│   │   ├── purchase-orders/
│   │   │   ├── page.tsx
│   │   │   ├── new/
│   │   │   └── [id]/
│   │   ├── follow-ups/
│   │   ├── performance/
│   │   ├── notifications/
│   │   ├── users/
│   │   └── settings/
│   ├── api/
│   │   ├── cron/                 # scheduled reminders
│   │   ├── export/               # CSV exports
│   │   └── webhooks/             # future email/WhatsApp callbacks
│   └── layout.tsx
├── components/
│   ├── ui/                       # shadcn
│   ├── layout/
│   ├── suppliers/
│   ├── purchase-orders/
│   ├── follow-ups/
│   ├── dashboard/
│   └── shared/
├── lib/
│   ├── supabase/
│   │   ├── client.ts             # browser
│   │   ├── server.ts             # RSC / server actions
│   │   └── admin.ts              # service role (server-only)
│   ├── validations/              # Zod schemas
│   ├── domain/                   # pure business logic
│   │   ├── po-status.ts
│   │   ├── overdue.ts
│   │   ├── performance.ts
│   │   └── quantities.ts
│   └── email/
├── supabase/
│   └── migrations/
└── docs/
    ├── problemststement.md
    └── architecture.md
```

### 5.2 Request / data access pattern

```text
UI Component / Page
        │
        ▼
Server Action or Route Handler
        │  validate input (Zod)
        │  authorize role
        ▼
Domain helpers (overdue, pending qty, performance)
        │
        ▼
Supabase server client (user JWT → RLS)
        │
        ▼
PostgreSQL (+ optional audit_log write)
```

Prefer **Server Components** for lists and dashboards; use client components for interactive tables, forms, and charts. Mutations go through server actions with Zod validation.

---

## 6. Data Model

### 6.1 Entity relationship overview

```text
organizations 1──* profiles
organizations 1──* suppliers 1──* supplier_contacts
organizations 1──* purchase_orders *──1 suppliers
purchase_orders 1──* purchase_order_items
purchase_orders 1──* commitment_revisions
purchase_orders 1──* delivery_updates
purchase_orders 1──* follow_up_tasks *──1 suppliers
organizations 1──* notifications
organizations 1──* audit_logs
profiles 1──* follow_up_tasks (assignee)
profiles 1──* purchase_orders (owner)
```

### 6.2 Table responsibilities

| Table | Responsibility |
| --- | --- |
| `organizations` | Tenant workspace: name, address, industry, settings |
| `profiles` | User ↔ org membership, role (`admin`, `procurement_manager`, `procurement_executive`) |
| `suppliers` | Supplier master: contacts, category, payment terms, active/inactive |
| `supplier_contacts` | Multiple contacts per supplier (schema early; UI may land Phase 2) |
| `purchase_orders` | PO header: supplier, dates, priority, owner, workflow status |
| `purchase_order_items` | Line materials, qty ordered/received/pending, prices |
| `commitment_revisions` | Append-only history of delivery date changes |
| `delivery_updates` | Dispatch/receipt events and remarks |
| `follow_up_tasks` | Scheduled/completed supplier follow-ups |
| `notifications` | In-app notification inbox |
| `audit_logs` | Who changed what (dates, statuses, quantities, assignments) |

### 6.3 Critical fields on `purchase_orders`

| Field | Rule |
| --- | --- |
| `original_committed_delivery_date` | Set once at creation; never overwritten |
| `current_committed_delivery_date` | Updated only via revision flow |
| `status` | Workflow enum only (Created → … → Delivered) |
| `priority` | `low` \| `medium` \| `high` \| `critical` |
| `owner_id` | Responsible procurement user |
| Overdue flag | **Computed**, not stored as sole source of truth |

### 6.4 Indexes (MVP)

- `(organization_id)` on all tenant tables
- `(organization_id, status)` on `purchase_orders`
- `(organization_id, current_committed_delivery_date)` for due/overdue queries
- `(organization_id, supplier_id)` on POs and follow-ups
- `(organization_id, assigned_to, follow_up_at)` on `follow_up_tasks`
- `(organization_id, created_at)` on notifications and audit logs

---

## 7. Domain Flows

### 7.1 Auth, onboarding, and workspace

```text
Register → Supabase Auth user created
        → Create organization
        → Create profile (role = admin)
        → Company onboarding form
        → Redirect to Dashboard

Invite / add user (admin)
        → Create auth user or invite link
        → Create profile under same organization_id
        → Assign role
```

**Roles:**

| Role | Typical access |
| --- | --- |
| Admin | Users, settings, all data |
| Procurement Manager | All POs, performance, dashboard, team follow-ups |
| Procurement Executive | Suppliers, POs, own/assigned follow-ups, delivery updates |

### 7.2 Supplier lifecycle

```text
Add supplier → Active in directory
            → Attach to POs / follow-ups
            → Deactivate (soft) when no longer used
            → Detail page: POs, delivery history, performance KPIs
```

### 7.3 Purchase order lifecycle

```text
Create PO
  ├── Header: supplier, PO number, dates, priority, owner
  ├── Line items: material, part #, qty, UoM, price
  └── Set original_committed_delivery_date
      = current_committed_delivery_date

Workflow status transitions (manual / guided):

  created
    → awaiting_confirmation
    → confirmed
    → in_production
    → dispatched
    → partially_delivered
    → delivered

Parallel concerns (not workflow steps):
  • overdue   = current_date > current_committed_delivery_date
                AND pending_quantity > 0
  • cancelled = excluded from on-time performance
```

**Important:** Passing the delivery date must **not** auto-mark a PO as delivered.

### 7.4 Commitment revision flow

```text
User revises delivery date on PO
        │
        ▼
Validate reason + new date
        │
        ▼
INSERT commitment_revisions
  (po_id, previous_date, new_date, reason, user_id, timestamp)
        │
        ▼
UPDATE purchase_orders.current_committed_delivery_date
        │
        ▼
Write audit_log + optional notification
        │
        ▼
Performance still evaluates against ORIGINAL date
  and separately against LATEST commitment
```

### 7.5 Delivery and partial receipt flow

```text
Record delivery update
  ├── dispatch_date (optional)
  ├── receipt_date
  ├── quantities received per line (or PO-level with line allocation)
  └── remarks

For each affected line item:
  received_quantity += accepted qty
  pending_quantity  = ordered_quantity - received_quantity

If any pending_quantity > 0  → status may be partially_delivered
If all pending_quantity = 0  → status = delivered (after verification)

Timeline on PO detail shows:
  commitment revisions + delivery updates + follow-ups (chronological)
```

### 7.6 Follow-up task flow (core differentiator)

```text
Create follow-up
  ├── supplier + optional PO
  ├── date/time, assignee
  ├── method: phone | email | whatsapp | meeting
  └── purpose

Lists:
  • Today’s follow-ups
  • Overdue follow-ups
  • History by PO / supplier

Complete follow-up
  ├── outcome (confirmed / delayed / revised / dispatched / no response / …)
  ├── remarks
  ├── optionally create commitment revision
  └── optionally schedule next_follow_up_date → new task
```

### 7.7 Notification and reminder flow

```text
Vercel Cron (e.g. hourly / daily)
        │
        ▼
Server route with CRON_SECRET
        │
        ▼
Query due events per organization:
  • follow-ups due today / overdue
  • POs approaching delivery (3/5/7 days)
  • POs newly overdue
  • critical unconfirmed POs
        │
        ▼
Dedupe key per event (org + type + entity + date window)
        │
        ├── INSERT notifications (in-app) if not exists
        └── Send email via provider if enabled
              └── retry / log failures; never spam duplicates
```

MVP channels: **in-app required**, **email recommended**. WhatsApp is Phase 2+.

### 7.8 Supplier performance flow

Computed from completed, eligible POs (exclude cancelled):

```text
Original OTD %   = on/before original_committed_delivery_date / completed
Latest OTD %     = on/before current_committed_delivery_date / completed
Avg delay days   = mean(max(0, actual - commitment)) for late orders
Revision count   = count(commitment_revisions)
Pending orders   = open POs with outstanding qty
```

Surfaced on supplier detail, performance reports, and dashboard charts. Filters: month / quarter / year.

### 7.9 Dashboard aggregation flow

```text
Dashboard load (org-scoped queries / views)
  ├── KPI cards: suppliers, open POs, awaiting confirmation,
  │              due this week, overdue POs, today/overdue follow-ups,
  │              completed deliveries, org OTD rate
  ├── Charts: status distribution, monthly trends, OTD by supplier
  └── Action lists: overdue by supplier, upcoming commitments, critical POs

Every KPI links to a filtered list of underlying records.
```

---

## 8. Module Interaction Map

```text
┌──────────────────┐     ┌──────────────────────┐
│ Auth / Org /     │────▶│ Suppliers            │
│ Users / Roles    │     └──────────┬───────────┘
└────────┬─────────┘                │
         │                          ▼
         │               ┌──────────────────────┐
         │               │ Purchase Orders      │
         │               │ + Line Items         │
         │               └───────┬──────────────┘
         │                       │
         │         ┌─────────────┼─────────────┐
         │         ▼             ▼             ▼
         │  Commitment     Delivery      Follow-up
         │  Revisions      Updates       Tasks
         │         │             │             │
         │         └──────┬──────┴──────┬──────┘
         │                ▼             ▼
         │         Performance     Notifications
         │         Engine          + Email Cron
         │                │             │
         └───────────────▶│◀────────────┘
                          ▼
                    Management Dashboard
                          │
                          ▼
                    Search / Reports / CSV Export
```

---

## 9. Page → Capability Map

| Page | Primary capabilities |
| --- | --- |
| Login / Register | Auth |
| Company onboarding | Create org profile |
| Dashboard | KPIs, alerts, next actions |
| Supplier directory | CRUD, search, active/inactive |
| Supplier detail | POs, history, performance |
| PO listing | Filter, sort, paginate, export |
| PO create/edit | Header + multi line items |
| PO detail / timeline | Status, revisions, deliveries, follow-ups |
| Follow-up listing | Today / overdue / assigned |
| Follow-up create/edit | Outcomes + next follow-up |
| Performance reports | OTD, delay, comparisons |
| Notifications | In-app inbox |
| User management | Invite, roles |
| Company settings | Org profile, preferences |

**Shell:** left sidebar, top header, global search, notification bell, user menu.

---

## 10. Security Architecture

```text
┌────────────────────────────────────────────┐
│ Browser                                     │
│  • anon key only                            │
│  • user session cookie / JWT                │
│  • no service-role key                      │
└─────────────────┬──────────────────────────┘
                  │
┌─────────────────▼──────────────────────────┐
│ Next.js server                              │
│  • Zod validation on all mutations          │
│  • Role gates for admin-only actions        │
│  • Service role only for cron / system jobs │
└─────────────────┬──────────────────────────┘
                  │
┌─────────────────▼──────────────────────────┐
│ Supabase Postgres RLS                       │
│  • Tenant isolation by organization_id      │
│  • Storage policies for org file paths      │
│  • Audit log inserts for sensitive changes  │
└────────────────────────────────────────────┘
```

### Checklist

- [ ] RLS enabled on every tenant table
- [ ] Cross-tenant access tests fail by design
- [ ] File paths namespaced by `organization_id`
- [ ] Cron routes protected by secret header
- [ ] Inputs validated server-side
- [ ] Historical commitment and delivery rows never silently rewritten

---

## 11. Overdue and Quantity Business Rules

Centralize in `lib/domain/` so UI, cron, and reports share one definition.

```text
pending_quantity(line) = ordered_quantity - received_quantity

po_pending_quantity    = sum(pending_quantity across lines)

is_overdue(po) =
    today > current_committed_delivery_date
    AND po_pending_quantity > 0
    AND status NOT IN (delivered, cancelled)

is_fully_delivered(po) =
    po_pending_quantity = 0
    AND all lines verified received
```

Due-window highlights: deliveries with `current_committed_delivery_date` within next **3 / 5 / 7** days and still pending.

---

## 12. Scheduling and Reliability

| Concern | Approach |
| --- | --- |
| Independence from open browser | Vercel Cron hits secured API route |
| Duplicate prevention | Unique/dedupe key per notification event |
| Failures | Log attempt; retry with backoff; surface failed email in ops log |
| Timezone | Store UTC; display in org/user local preference (MVP: org default IST) |
| Backup | Supabase managed backups + migration-controlled schema |

---

## 13. Export and Search

**Global search** (org-scoped): supplier name, PO number, material name, part number, assigned employee, delivery/workflow status.

**Exports (MVP):** CSV for open POs, overdue POs, upcoming deliveries, supplier performance, follow-up activity, monthly summary.

Excel import and PDF export are Phase 2+.

---

## 14. Deployment Architecture

```text
Git push → Vercel build (Next.js)
                │
                ├── Preview deployments per PR
                └── Production
                      ├── App routes
                      ├── Cron schedules
                      └── Env:
                            NEXT_PUBLIC_SUPABASE_URL
                            NEXT_PUBLIC_SUPABASE_ANON_KEY
                            SUPABASE_SERVICE_ROLE_KEY   (server only)
                            EMAIL_API_KEY
                            CRON_SECRET
```

Database migrations live in `supabase/migrations` and are applied via Supabase CLI / CI — not ad-hoc production edits.

---

## 15. Build Sequence (Architecture-Aligned)

Aligned with the problem statement development steps:

| Step | Scope | Architecture exit criteria |
| --- | --- | --- |
| 1 | Foundation | Next.js app, schema, Auth, org, RLS tests passing |
| 2 | Suppliers + POs | CRUD, line items, delivery/partial receipt, revisions |
| 3 | Follow-ups | Tasks, history, notifications table, reminder cron |
| 4 | Dashboard + reports | KPIs, performance metrics, search, CSV export |
| 5 | Hardening | Workflow E2E, multi-tenant security, deploy to Vercel |

Before each module: document DB changes, business logic, files, security, and tests — then implement and verify before moving on.

---

## 16. Out of Scope for MVP Architecture

Do not design or build these until Phase 1 is validated with a real pilot:

- WhatsApp Business Platform messaging
- AI follow-up generation / delay risk scoring
- Full ERP / inventory / accounting sync
- Complex multi-org user membership
- PDF report generation
- Bulk Excel import (schema may anticipate; feature is Phase 2)

---

## 17. Architecture Success Criteria

Architecture is considered correct when:

1. One codebase serves many manufacturers with hard data isolation.
2. Original commitments are immutable and revisions are fully auditable.
3. Overdue and pending quantities are computed consistently everywhere.
4. Follow-ups and reminders run without users keeping the app open.
5. Dashboard KPIs drill into real records.
6. The system can be deployed to Vercel and used by a pilot company for daily supplier follow-ups.
