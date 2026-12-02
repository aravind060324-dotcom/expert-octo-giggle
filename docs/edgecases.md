# VendorTrack — Edge Cases & Corner Cases

Canonical corner-case catalog for bug prevention and resolution. Derived from [`problemststement.md`](./problemststement.md), [`architecture.md`](./architecture.md), and [`phasewiseimplementationplan.md`](./phasewiseimplementationplan.md).

**How to use:** When a bug appears, match the symptom to a case ID, confirm the **Expected** rule, then fix so UI, domain helpers, cron, and reports all agree.

**Shared formulas (do not fork):**

```text
pending_qty(line) = ordered_qty - received_qty
po_pending        = sum(pending_qty)
is_overdue(po)    = today > current_committed_delivery_date
                    AND po_pending > 0
                    AND status NOT IN (delivered, cancelled)
is_fully_delivered = po_pending == 0 AND all lines verified received
```

---

## Legend

| Field | Meaning |
| --- | --- |
| **ID** | Stable case id for tickets / tests |
| **Trigger** | Input or situation that causes the edge |
| **Expected** | Correct product behavior |
| **Bug if** | Common incorrect behavior |
| **Resolve** | Where to look / what to enforce |

---

## 1. Authentication, Onboarding & Tenancy

| ID | Trigger | Expected | Bug if | Resolve |
| --- | --- | --- | --- | --- |
| AUTH-01 | User registers but closes before onboarding | Profile/org incomplete; force onboarding on next login; no access to app data pages | User lands on empty dashboard with broken queries | Gate `(app)` on `onboarding_complete`; resume form |
| AUTH-02 | Double-submit register | One auth user, one org, one admin profile | Duplicate orgs for same email | Idempotent signup transaction; unique email |
| AUTH-03 | User belongs to Org A, guesses Org B UUID in URL/API | RLS denies; 404/empty, never leak rows | Any Org B supplier/PO visible | RLS on every table; no service-role in client |
| AUTH-04 | Session expires mid-form | Re-auth; no partial silent write without session | Orphan rows with null actor | Server actions re-check `auth.uid()` |
| AUTH-05 | Non-admin opens `/users` or invites API | 403 / redirect; UI hidden | Executive invites users | Role gate in UI **and** server |
| AUTH-06 | Admin demotes self while sole admin | Block or require another admin first | Org locked with zero admins | Pre-check admin count |
| AUTH-07 | Invite email already in another org (MVP single-org) | Clear error: user already exists / unsupported multi-org | Silent attach to wrong org or profile overwrite | Unique profile strategy documented; reject unsafe link |
| AUTH-08 | Deleted/disabled auth user still in JWT cache briefly | Subsequent mutations fail cleanly | Writes continue under stale profile | Validate profile active on mutation |

---

## 2. Suppliers

| ID | Trigger | Expected | Bug if | Resolve |
| --- | --- | --- | --- | --- |
| SUP-01 | Deactivate supplier with open POs | Allowed (soft); cannot select for **new** POs; existing POs remain linked and visible | Hard delete cascades / breaks PO history | Soft `status=inactive`; filter active in create-PO select |
| SUP-02 | Deactivate supplier with open follow-ups | Follow-ups remain; show inactive badge on supplier | Tasks orphaned or auto-deleted | Keep FK; display inactive state |
| SUP-03 | Duplicate supplier names in same org | Allow with warning **or** unique-per-org if product chooses uniqueness — pick one and enforce | Ambiguous merges later | Document rule; DB unique optional on `(org_id, lower(name))` if chosen |
| SUP-04 | Reactivate supplier | Appears in active directory and create-PO dropdown again | Stays hidden due to cached filter | Invalidate list queries |
| SUP-05 | Supplier with zero POs on detail/performance | Empty states; OTD shows “N/A” or “—” not `0%` or `NaN` | `0%` implies failed deliveries | Guard divide-by-zero in performance |
| SUP-06 | Edit supplier used on many POs | Updates master data only; historical PO snapshots not rewritten (name display can follow master in MVP) | PO timeline loses audit of old name if required later | MVP: live name OK; audit log on supplier edit |
| SUP-07 | Search by category with special chars / empty | Safe ILIKE; empty search = unfiltered | SQL errors or full table dump across orgs | Parameterized queries; org scope |

---

## 3. Purchase Order Header & Workflow

| ID | Trigger | Expected | Bug if | Resolve |
| --- | --- | --- | --- | --- |
| PO-01 | Create PO with duplicate `po_number` in same org | Reject unique violation with clear message | Two POs same number | Unique `(organization_id, po_number)` |
| PO-02 | Create PO with zero line items | Reject | Header-only PO breaks pending math | Min 1 line validation |
| PO-03 | Create PO then edit `original_committed_delivery_date` | **Immutable** after create | Original overwritten | Block in API; no input on edit form |
| PO-04 | Set current date by editing header freely | Current date changes **only** via revision flow | Silent overwrite without revision row | Dedicated revise action |
| PO-05 | Status set to `delivered` while `po_pending > 0` | Reject | Fake complete PO | Enforce `is_fully_delivered` |
| PO-06 | Commitment date passes; status still `confirmed` | Status unchanged; `is_overdue=true` | Auto-flipped to `delivered` or `partially_delivered` | Overdue is computed flag only |
| PO-07 | Invalid status jump (e.g. `created` → `delivered`) | Reject or warn per transition matrix | Skips accountability steps | `po-status` allow-list |
| PO-08 | Cancel PO that was partially received | Status `cancelled`; remaining qty not “delivered”; excluded from OTD | Counted as on-time completed | Eligibility rules in performance |
| PO-09 | Cancel then reopen (if unsupported in MVP) | MVP: cancel is terminal **or** explicit reopen — document | Inconsistent status | Prefer terminal cancel in MVP |
| PO-10 | Owner user deactivated | PO remains; show owner as inactive; allow reassign | Broken detail page | Null-safe owner render; reassign action |
| PO-11 | PO linked to inactive supplier | View/edit delivery/follow-ups still work | Block all updates | Only block **new** PO creation against inactive supplier |
| PO-12 | Concurrent edits (two users save status/qty) | Last write wins with audit **or** optimistic lock | Silent lost updates / negative qty | Transaction + audit; optional `updated_at` check |
| PO-13 | Priority `critical` + status `awaiting_confirmation` past SLA | Remains unconfirmed; cron notifies; still not overdue unless commitment date passed + pending | Confused “overdue” vs “unconfirmed” | Separate notification types |
| PO-14 | PO date after commitment date | Warn or reject | Nonsense schedule | Zod refine |
| PO-15 | Very large line count (50–100+) | Paginate/virtualize lines; save in transaction | Timeout / partial save | Single transaction create |

---

## 4. Line Items & Quantities

| ID | Trigger | Expected | Bug if | Resolve |
| --- | --- | --- | --- | --- |
| QTY-01 | `received_qty` > `ordered_qty` on a line | Reject (MVP) **or** allow over-receipt with explicit flag — default **reject** | Negative pending; weird OTD | Validate per receipt |
| QTY-02 | Multiple partial receipts | `received` accumulates; `pending = ordered - received` | Each receipt replaces instead of adds | Additive updates in transaction |
| QTY-03 | Receipt recorded then user edits `ordered_qty` downward below received | Reject or require adjustment workflow | `pending < 0` | Validate `ordered >= received` |
| QTY-04 | Remove line item that already has receipts | Block deletion | Orphan delivery math / lost history | Soft-lock lines with receipts |
| QTY-05 | Add line after partial delivery | Allowed; recalculate PO pending; status may leave `delivered` if was wrongly set | Stale delivered status | Recompute status after line changes |
| QTY-06 | Decimal quantities (e.g. 0.5 kg) | Support decimals if UoM needs; consistent rounding | Float drift (`0.3000001`) | `numeric` in DB; fixed scale |
| QTY-07 | Zero or negative ordered qty | Reject | Division and pending nonsense | `ordered_qty > 0` |
| QTY-08 | Unit price zero / null | Allow zero (FOC materials); null → treat as 0 for totals | NaN totals | Coalesce |
| QTY-09 | One line fully received, others pending | Status `partially_delivered` (when in delivery phase); not `delivered` | Whole PO marked delivered | Status from **all** lines |
| QTY-10 | All lines received exactly | `delivered` only after verification rule satisfied | Stuck in partially_delivered | Recompute on each receipt |

---

## 5. Commitment Revisions

| ID | Trigger | Expected | Bug if | Resolve |
| --- | --- | --- | --- | --- |
| REV-01 | Revise to same date as current | Reject (“no change”) | Empty revision spam | Compare dates |
| REV-02 | Revise without reason | Reject | Unauditable change | Required reason |
| REV-03 | Revise to earlier date (pull-in) | Allowed; revision row; overdue may clear | Blocked incorrectly | Allow; recalc overdue |
| REV-04 | Revise to later date while already overdue | Allowed; overdue may clear if new date ≥ today and pending > 0 | Overdue stuck true due to cached flag | Compute overdue live from current date |
| REV-05 | Many revisions (10+) | All retained; original untouched; performance uses original + latest | Only latest kept; original lost | Append-only table; immutability test |
| REV-06 | Revise on `delivered` or `cancelled` PO | Reject | Rewrites history after close | Status guard |
| REV-07 | Follow-up outcome “date revised” without completing revision | Prompt/require revision fields or create revision atomically | Outcome says revised but current date unchanged | Single transaction |
| REV-08 | Clock/timezone: revision at 11:30pm IST vs UTC day boundary | Org timezone (IST default) for “today/overdue” comparisons | Off-by-one day overdue | Store timestamptz; compare on org local date |

---

## 6. Delivery Updates

| ID | Trigger | Expected | Bug if | Resolve |
| --- | --- | --- | --- | --- |
| DEL-01 | Receipt date before PO date | Warn or reject | Nonsense timeline | Validate |
| DEL-02 | Dispatch without receipt | Allowed; status may be `dispatched`; still pending | Auto-delivered | Dispatch ≠ received qty |
| DEL-03 | Receipt with zero qty on all lines | Reject | Empty delivery rows | Min qty > 0 |
| DEL-04 | Backdated receipt after commitment | Allowed; used as actual delivery for OTD | Cannot enter past receipt | Allow; audit |
| DEL-05 | Delivered on-time vs original but late vs first promise after many revisions | Original OTD fail or pass per actual vs **original**; Latest OTD vs **current** at completion | Both KPIs identical always | Separate calculations |
| DEL-06 | Correction of mistaken receipt (MVP) | Compensating entry or admin adjust with audit — **not** silent edit of history | DELETE delivery_updates | Prefer append correction; restrict delete |
| DEL-07 | Partial delivery then full delivery same day | Two updates; final pending 0; status delivered | Second update ignored | Accumulate |
| DEL-08 | Record delivery on cancelled PO | Reject | Inflates performance | Status guard |

---

## 7. Overdue & Due Windows

| ID | Trigger | Expected | Bug if | Resolve |
| --- | --- | --- | --- | --- |
| OD-01 | `current_committed = today`, pending > 0 | **Not** overdue (only `today > commitment`) | Marked overdue same day | Strict `>` |
| OD-02 | Commitment yesterday, pending > 0, status `dispatched` | Overdue = true | Hidden because “in progress” | Overdue independent of workflow |
| OD-03 | Commitment yesterday, pending = 0, status still not delivered | Prefer: force/reconcile to delivered; overdue false if pending 0 | Overdue true with nothing pending | `is_overdue` requires pending > 0 |
| OD-04 | Due in 3/5/7 days filters | Inclusive window on **current** commitment + pending > 0 + not cancelled/delivered | Uses original date; includes delivered | Filter on current + pending |
| OD-05 | Dashboard “due this week” vs list filter mismatch | Same domain helper | Different counts | Shared `lib/domain` |
| OD-06 | Org in IST, server cron in UTC at midnight | “Today” follow-ups/PO due use org local date | Missed/duplicate day events | Pass org TZ into job |
| OD-07 | Overdue days display | `today - current_committed` in days | Negative overdue days | `max(0, diff)` for display |

---

## 8. Follow-up Tasks

| ID | Trigger | Expected | Bug if | Resolve |
| --- | --- | --- | --- | --- |
| FU-01 | Follow-up with supplier but no PO | Allowed | Forced PO breaks supplier-level chase | PO optional |
| FU-02 | Follow-up PO’s supplier ≠ selected supplier | Reject or auto-sync supplier from PO | Mismatched history | Validate consistency |
| FU-03 | Complete without outcome | Reject | Empty history | Required outcome |
| FU-04 | Schedule next follow-up on complete | Create **new** open task; old remains completed | Overwrites same row → history lost | Insert new task |
| FU-05 | Next follow-up date in the past | Reject or warn | Instant overdue noise | `next >= now` (or start of today policy) |
| FU-06 | “Today” tab across midnight | Based on org local date | Tasks vanish/reappear wrongly | TZ-aware |
| FU-07 | Overdue follow-up definition | `status=open` AND `follow_up_at < start_of_today` | Completed still listed overdue | Status filter |
| FU-08 | Assignee deactivated | Task visible; allow reassign | Page crash | Null-safe; reassign |
| FU-09 | Duplicate complete clicks | Second click no-op / already completed | Double next-task creation | Idempotent complete |
| FU-10 | Follow-up on cancelled PO | Allow note-taking **or** block — prefer allow with warning | Silent block confuses users | Document; warn in UI |
| FU-11 | Executive sees only assigned vs manager sees team | Enforce role rules | Executives see all / managers see none | Query scoped by role |
| FU-12 | Outcome “supplier confirmed” but PO still `awaiting_confirmation` | Do not auto-change PO status unless explicit action | Hidden status drift | Optional checkbox “also mark PO confirmed” |

---

## 9. Notifications & Cron

| ID | Trigger | Expected | Bug if | Resolve |
| --- | --- | --- | --- | --- |
| NOT-01 | Cron runs twice in same window | One notification per `dedupe_key` | Duplicate bells/emails | Unique dedupe; upsert |
| NOT-02 | Cron without `CRON_SECRET` | 401 | Public spam endpoint | Auth header check |
| NOT-03 | Email provider down | In-app still created; email failure logged; retry later without new dedupe collision strategy carefully | Losing in-app because email failed first | Write in-app first; email async |
| NOT-04 | User marked notification read; cron re-fires | No new row for same dedupe_key | Unread spam returns | Dedupe before insert |
| NOT-05 | PO overdue notification after PO delivered | No new overdue events; prior notifications remain historical | Keep alerting after close | Query must exclude delivered/cancelled |
| NOT-06 | Critical unconfirmed vs overdue | Separate notification types | Users ignore both | Distinct copy + types |
| NOT-07 | Multi-org cron batch | Process each org isolated; failure in Org A doesn’t skip all | One bad org aborts job | Per-org try/catch |
| NOT-08 | User disabled email but in-app required | In-app only | No notification at all | Channel flags |
| NOT-09 | Huge tenant (500 open POs) | Job paginates; finishes within timeout | Vercel timeout mid-run | Chunk work; incremental cursor |

---

## 10. Supplier Performance & Reporting

| ID | Trigger | Expected | Bug if | Resolve |
| --- | --- | --- | --- | --- |
| PERF-01 | Zero completed eligible POs | Show “N/A” / “—” not 0% | `0%` or `NaN%` | Guard denominator |
| PERF-02 | Cancelled POs in period | Excluded from OTD numerator/denominator | Inflates or deflates OTD | Eligibility filter |
| PERF-03 | Partial delivery only (never fully delivered) | Not “completed” for OTD until fully delivered | Counted complete early | Completed = delivered |
| PERF-04 | Actual receipt after original but on/before latest commitment | Original OTD = late; Latest OTD = on-time | Same % both | Dual metrics |
| PERF-05 | Repeated revisions before delivery | Revision count increases; cannot hide original lateness | Original date moved | Immutable original |
| PERF-06 | Date filter month boundary IST | Include POs by completion/receipt date in org TZ | UTC shift drops month-end POs | TZ-aware filter |
| PERF-07 | Supplier comparison with unequal volume | Show n= count beside % | Misleading 100% on n=1 vs n=50 | Always show sample size |
| PERF-08 | Dashboard OTD vs Performance page OTD | Identical formula/parameters | Divergent KPIs | Shared `performance.ts` |
| PERF-09 | Delivered PO missing receipt date | Define fallback (last delivery_update receipt / delivered_at) | Excluded forever or crash | Required receipt on deliver |

---

## 11. Dashboard, Search & Export

| ID | Trigger | Expected | Bug if | Resolve |
| --- | --- | --- | --- | --- |
| UI-01 | KPI “Overdue POs” = 5, drill-through list shows 7 | Counts must match same filters | Trust broken | Shared query helper + URL filters |
| UI-02 | Empty brand-new org | Empty states with CTAs; charts empty, not errors | Red error toasts | Handle zero series |
| UI-03 | Global search `PO-` partial | Prefix/ILIKE within org only | Cross-tenant hits | Org filter mandatory |
| UI-04 | Search very short query (`a`) | Min chars or capped results | Perf hit | Min length / limit |
| UI-05 | CSV export while filters active | Export **filtered** set (document) or warn | User thinks export is full DB | Match list filters; label filename |
| UI-06 | CSV special chars / commas in supplier names | Proper quoting | Broken Excel columns | RFC4180 escape |
| UI-07 | Concurrent export of large dataset | Stream or cap rows; don’t OOM | Gateway timeout | Pagination/stream |
| UI-08 | Chart timezone month buckets | Bucket by org local month | Dec 31 IST → next month UTC | Local bucketing |

---

## 12. Roles, Permissions & Audit

| ID | Trigger | Expected | Bug if | Resolve |
| --- | --- | --- | --- | --- |
| RBAC-01 | Executive updates another user’s follow-up (not assignee) | Deny unless manager/admin policy says otherwise | Privilege escalation | Server role checks |
| RBAC-02 | Manager views all org POs | Allowed | RLS too tight | Policies allow org-wide read for manager+ |
| RBAC-03 | Commitment date change | Audit log: who, before, after, reason | No trail | Mandatory audit write in same txn |
| RBAC-04 | Status/qty/assignment change | Audit entry | Silent edits | Hook in server actions |
| RBAC-05 | User changes own role via API | Deny | Self-promotion | Admin-only role update |
| RBAC-06 | Audit log update/delete by client | Deny (append-only) | History tampering | No UPDATE/DELETE policies for users |

---

## 13. Concurrency, Idempotency & Data Integrity

| ID | Trigger | Expected | Bug if | Resolve |
| --- | --- | --- | --- | --- |
| CON-01 | Two receipts submitted same second | Serialized; final received = sum | Lost update | Row lock / transaction |
| CON-02 | Create PO retry after network timeout | Idempotency key or unique po_number prevents dup | Duplicate POs | Client idempotency + unique constraint |
| CON-03 | Transaction fails mid create (header ok, lines fail) | Full rollback | Orphan header | Single DB transaction |
| CON-04 | Revise commitment + notify; notify fails | Commitment persisted; notify retried | Rollback of revision because email failed | Don’t couple email success to business commit |
| CON-05 | Soft-deleted / inactive references in selects | Dropdowns exclude inactive; detail pages still resolve names | Blank supplier on old PO | Join without status filter on read |

---

## 14. Time, Calendar & Locale

| ID | Trigger | Expected | Bug if | Resolve |
| --- | --- | --- | --- | --- |
| TZ-01 | Display dates | DD MMM YYYY in IST (org default) | Browser local TZ differs per user with no policy | Org TZ setting |
| TZ-02 | DST-less IST vs server UTC | Consistent “today” | Follow-ups jump tabs | All day boundaries in org TZ |
| TZ-03 | Leap day / month-end due dates | Valid calendar dates only | Feb 30 accepted | Date picker + server validate |
| TZ-04 | Follow-up at exact `00:00` | Included in Today when local date matches | Off-by-one | Inclusive day range |

---

## 15. UX / UI Corner Cases

| ID | Trigger | Expected | Bug if | Resolve |
| --- | --- | --- | --- | --- |
| UX-01 | Long supplier/PO names | Truncate with tooltip | Layout blowout | CSS truncate |
| UX-02 | Table with all filters yielding zero rows | Empty filter state ≠ error; “Clear filters” | Scary error page | Dedicated empty |
| UX-03 | Mobile: complete follow-up | Full flow usable | Critical actions only on hover | Visible buttons |
| UX-04 | Badge color-only overdue | Text label “Overdue” too | Color-only a11y fail | Badge text |
| UX-05 | Double-click Save | One mutation | Duplicate lines/tasks | Disable button while pending |
| UX-06 | Browser back after create | List shows new row | Stale cache | Revalidate paths |

---

## 16. Security Edge Cases

| ID | Trigger | Expected | Bug if | Resolve |
| --- | --- | --- | --- | --- |
| SEC-01 | IDOR: change `organization_id` in POST body | Ignored; taken from session profile | Cross-tenant write | Never trust client org id |
| SEC-02 | IDOR: `supplier_id` from Org B on Org A PO | FK/RLS reject | Cross-link | Validate supplier ∈ same org |
| SEC-03 | Mass assignment of `original_committed_delivery_date` | Stripped on update | Client overwrites | Allowlist fields |
| SEC-04 | XSS in remarks/notes | Escaped render | Script execution | React text escaping; sanitize markdown if added |
| SEC-05 | CSV formula injection (`=CMD`) | Escape cells starting with `= + - @` | Excel executes | Prefix `'` |
| SEC-06 | Storage path without org prefix (Phase 2) | Denied | Cross-tenant file read | Path policy |

---

## 17. High-Priority Regression Suite

Run these on every release candidate (map to automated tests where possible):

1. **OD-01 / OD-02 / PO-06** — Overdue vs workflow independence  
2. **PO-03 / REV-05** — Original commitment immutability  
3. **QTY-02 / QTY-09 / QTY-10** — Partial then full delivery  
4. **PERF-01 / PERF-02 / PERF-04** — OTD math  
5. **FU-04 / FU-09** — Next follow-up creates new task; idempotent complete  
6. **NOT-01 / NOT-05** — Dedupe and no alert after delivered  
7. **AUTH-03 / SEC-01 / SEC-02** — Tenant isolation  
8. **UI-01 / PERF-08** — KPI drill-through parity  
9. **REV-08 / TZ-02 / OD-06** — Timezone day boundaries  
10. **CON-03** — Atomic PO create  

---

## 18. Bug Triage Cheat Sheet

| Symptom | Check first |
| --- | --- |
| PO shows Delivered but materials pending | PO-05, QTY-09, DEL-02 |
| Overdue wrong on “due today” | OD-01, TZ-02 |
| Overdue clears after revising date forward | REV-04 (may be correct) |
| OTD is 0% or NaN for new supplier | SUP-05, PERF-01 |
| Original and latest OTD always equal | PERF-04, REV-05, PO-03 |
| Duplicate reminder emails | NOT-01, NOT-03 |
| Dashboard count ≠ list | UI-01, OD-05, shared domain |
| User sees another company data | AUTH-03, SEC-01, RLS |
| Follow-up history disappeared after “next follow-up” | FU-04 |
| Negative pending qty | QTY-01, QTY-03, CON-01 |
| Cancelled PO boosts on-time % | PERF-02, PO-08 |

---

## 19. Decision Log (pin product choices)

Document final MVP decisions here when implemented so bugs aren’t “fixed” both ways:

| Topic | MVP decision | Date |
| --- | --- | --- |
| Over-receipt (received > ordered) | Reject | 2026-12-02 |
| Duplicate supplier names | Allow (no unique name constraint) | 2026-12-02 |
| Cancel PO reopen | Terminal cancel | 2026-12-02 |
| Follow-up on cancelled PO | Allow (no hard block) | 2026-12-02 |
| Delivery history edits | Append-only (no delete API) | 2026-12-02 |
| Org timezone default | IST | 2026-12-02 |
| Multi-org users | Not supported | 2026-12-02 |

Update this table when product confirms — then lock tests to the decision.

---

## Related Docs

- [`architecture.md`](./architecture.md) — domain flows and formulas  
- [`phasewiseimplementationplan.md`](./phasewiseimplementationplan.md) — when to test each area  
- [`ui-prompt.md`](./ui-prompt.md) — overdue/critical presentation rules  
