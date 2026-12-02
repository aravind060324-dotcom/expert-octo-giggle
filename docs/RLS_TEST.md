# RLS & Security Verification

Prove multi-tenant isolation and Step 5 security gates before pilot launch.

## Prerequisites

1. Two registered organizations (Org A and Org B), each with at least one user.
2. Org A has at least one supplier and one purchase order (create via UI).
3. Supabase SQL editor (or `psql`) with ability to `set request.jwt.claim.sub`.

> Prefer verifying as real authenticated users (two browser sessions). SQL below is for deeper proof when JWTs are available.

## A. Browser isolation (required)

| # | Check | Expected |
| --- | --- | --- |
| 1 | Log in as Org A → `/suppliers` | Only Org A suppliers |
| 2 | Copy a supplier detail URL from Org A | Open as Org B → not found / empty / redirect, never Org A data |
| 3 | Org A PO detail URL opened as Org B | Inaccessible |
| 4 | Org A follow-up URL opened as Org B | Inaccessible |
| 5 | Org B `/api/export/open-pos` (while logged in) | CSV rows only for Org B |
| 6 | Non-admin on `/users` invite | Blocked or no admin actions |

## B. Table RLS matrix (SQL / PostgREST)

For **each** tenant table, as Org B’s JWT: `select count(*)` must not include Org A rows.

| Table | Policy basis |
| --- | --- |
| `organizations` | `id = current_organization_id()` |
| `profiles` | `organization_id = current_organization_id()` |
| `suppliers` | org scope |
| `supplier_contacts` | org scope |
| `purchase_orders` | org scope |
| `purchase_order_items` | org scope |
| `commitment_revisions` | org scope |
| `delivery_updates` | org scope |
| `follow_up_tasks` | org scope |
| `notifications` | org + own `user_id` for reads/updates |
| `audit_logs` | org scope (insert allowed; no cross-org read) |

Storage bucket `organization-files`: object path first folder must equal `current_organization_id()::text`. (Upload UI is Phase 2; policies are already in `0001_init.sql`.)

### Spot-check query pattern

After authenticating as Org B in the SQL editor (or via the Data API with Org B’s access token):

```sql
-- Replace with a known Org A supplier id
select id, name, organization_id
from public.suppliers
where id = '<org-a-supplier-uuid>';
-- Expect: 0 rows under Org B JWT
```

Repeat for `purchase_orders`, `follow_up_tasks`, `notifications`, `audit_logs`.

## C. Cron secret

```bash
# Must be 401
curl -i http://localhost:3000/api/cron/reminders

# Must succeed only with configured secret (Bearer or ?secret=)
curl -i -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/reminders
```

Placeholder / short `CRON_SECRET` values are rejected by design.

## D. Service-role isolation

- `SUPABASE_SERVICE_ROLE_KEY` only in server env (never `NEXT_PUBLIC_*`).
- `createAdminClient` only from trusted server modules (`lib/supabase/admin.ts`, cron, register/invite).
- Automated guard: `npm test` → `lib/security/service-role-guard.test.ts`.

## E. Zod on mutations

Every server mutation under `lib/actions/*` must `safeParse` with a Zod schema before writes. Covered IDs include supplier deactivate, follow-up cancel, and notification mark-read.

## F. Audit log sampling

After exercising the product, as an org admin inspect recent `audit_logs`:

```sql
select created_at, action, entity_type, entity_id, actor_id
from public.audit_logs
order by created_at desc
limit 50;
```

Expect rows for (as applicable):

- `supplier.created` / `supplier.updated` / `supplier.deactivated`
- PO create/update, status transition, commitment revise, delivery record
- `follow_up.completed` / `follow_up.cancelled`
- Org settings / role invite changes

## Record results

| Date | Tester | Env | Browser isolation | Table spot-checks | Cron 401 | Service-role test | Audit sample | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| | | local / staging / prod | ☐ pass | ☐ pass | ☐ pass | ☐ `npm test` | ☐ pass | |

Keep this table updated for each pilot environment.
