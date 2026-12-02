# VendorTrack — Detailed UI Definition Prompt

Use this document as the master prompt when designing or implementing the VendorTrack interface. It defines visual language, layout, page-by-page UI, components, states, and anti-patterns.

**Related docs:** [`problemststement.md`](./problemststement.md) · [`architecture.md`](./architecture.md) · [`phasewiseimplementationplan.md`](./phasewiseimplementationplan.md)

---

## Prompt (copy-ready)

```text
You are designing and implementing the UI for VendorTrack — a B2B SaaS web app for small and medium manufacturing companies in India. Tagline: “Never miss a supplier commitment again.”

Product job: help procurement teams manage suppliers, purchase orders, delivery commitments, follow-up tasks, overdue risk, and supplier performance. This is NOT an ERP, NOT a marketing site, and NOT a consumer app.

Stack for UI: Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Recharts. Prefer Server Components for data pages; client components for interactive tables, forms, filters, charts, and dialogs.

Build a clean, modern, professional procurement operations UI: dense enough for daily work, calm enough to scan quickly, and biased toward “what should I do next?” over decorative analytics.

Follow the design system, shell, page specs, component rules, and anti-patterns below exactly. Do not invent Phase 2/3 features (WhatsApp chat UI, AI assistant, Excel import wizards, PDF report studios) in the MVP UI.
```

---

## 1. Product UI Principles

1. **Action over ornament** — Every screen should make the next procurement action obvious (call supplier, revise date, record receipt, complete follow-up).
2. **Risk visibility** — Overdue POs, overdue follow-ups, and Critical priority must be unmistakable within 1–2 seconds of landing on a list or dashboard.
3. **Traceability** — PO detail is a single timeline of commitments, deliveries, and follow-ups — not scattered cards with duplicate data.
4. **Operational density** — Tables are the primary information pattern. Prefer filters + columns over large empty hero marketing layouts inside the app.
5. **Calm B2B craft** — Professional manufacturing SaaS, not startup-glow dashboard clichés.
6. **One job per view** — List → filter/act; Detail → understand history and update; Form → capture clean data; Dashboard → prioritize work.
7. **Trust states** — Always design loading, empty, success, and error. Empty states explain what to create first (e.g., “Add your first supplier”).

---

## 2. Visual Design System

### 2.1 Brand & tone

- Product name in the app shell: **VendorTrack** (wordmark text is enough for MVP; simple monogram mark optional).
- Voice in UI copy: short, direct, operations-native (“Overdue”, “Due this week”, “Awaiting confirmation”). Avoid playful slang and emoji.
- Audience: procurement executives and managers on desktop first, usable on tablet.

### 2.2 Color direction

Define CSS variables. Choose a **industrial operations** palette:

| Token | Role | Guidance |
| --- | --- | --- |
| `--background` | App canvas | Cool light gray-blue or soft warm gray — not pure white flat void, not cream paper cliché |
| `--surface` | Panels / table headers | Slightly elevated from background |
| `--foreground` | Primary text | Near-charcoal, high readability |
| `--muted` | Secondary text / meta | Lower contrast gray |
| `--border` | Dividers, table lines | Hairline, low contrast |
| `--primary` | Primary actions | Deep steel blue or ink teal — **not purple/indigo** |
| `--primary-foreground` | Text on primary | White / near-white |
| `--accent` | Subtle highlights | Muted blue-gray |
| `--success` | On-time / delivered / completed | Clear green, used sparingly |
| `--warning` | Approaching due / needs attention | Amber |
| `--danger` | Overdue / failed / destructive | Strong red-orange |
| `--critical` | Critical priority | Danger + bold label treatment |

**Avoid:** purple-on-white themes, purple-to-indigo gradients, neon glows, glassmorphism, loud multi-stop gradients inside the authenticated app.

### 2.3 Typography

- Use purposeful fonts — **do not** default to Inter, Roboto, Arial, or system-only stacks.
- Suggested pairing:
  - **UI / body:** IBM Plex Sans or Source Sans 3 (operational clarity)
  - **Optional display for auth/marketing only:** a restrained grotesque or slab — never overpower the product name
- Hierarchy:
  - Page title: 20–24px semibold
  - Section title: 16–18px semibold
  - Table text: 13–14px
  - Meta / timestamps: 12px muted
- Tabular numerals for quantities, dates, and percentages.

### 2.4 Spacing, radius, elevation

- Base spacing: 4px grid; page padding 16–24px; section gaps 16–24px.
- Radius: small (6–8px) for inputs/buttons; **no** oversized pill buttons (`rounded-full`) for primary actions.
- Shadows: one subtle level max for dropdowns/modals. No stacked glow shadows.
- Borders over cards: prefer bordered regions and table chrome instead of card grids everywhere.

### 2.5 Iconography

- Lucide (via shadcn) — consistent 16–20px stroke icons.
- No emoji in navigation, KPIs, or status badges.

### 2.6 Motion

Ship 2–3 intentional motions only:

1. Sidebar collapse / mobile drawer ease  
2. Toast/slide-in for success after save  
3. Subtle row highlight or badge fade when filters update  

No confetti, no continuous ambient animation, no chart “bling.”

---

## 3. Application Shell (Authenticated)

### Layout

```text
┌──────────────────────────────────────────────────────────────┐
│ Top header: logo | global search | notifications | user menu │
├────────────┬─────────────────────────────────────────────────┤
│            │ Page header (title + primary actions)           │
│  Sidebar   ├─────────────────────────────────────────────────┤
│  nav       │                                                 │
│            │ Main content (filters / table / detail / form)  │
│            │                                                 │
└────────────┴─────────────────────────────────────────────────┘
```

### Sidebar

**Items (MVP order):**

1. Dashboard  
2. Follow-ups  
3. Purchase orders  
4. Suppliers  
5. Performance  
6. Notifications  
7. Users (Admin / Manager as permitted)  
8. Settings  

**Behavior:**

- Active item clearly marked (left bar or solid subtle fill).
- Collapsible on desktop; drawer on mobile.
- Show org name under logo (truncate long names).

### Top header

- Global search input (supplier, PO #, material, part #, assignee, status).
- Notification bell with unread badge count.
- User menu: name, role, logout.

### Page header pattern

Every app page:

- Left: title + one-line context  
- Right: primary CTA(s) only (e.g., “New purchase order”, “Add follow-up”)  
- Below: optional filter bar sticky under header on long tables  

---

## 4. Shared Component Patterns

### 4.1 Tables (default list UI)

Required capabilities:

- Column headers with sort where meaningful  
- Search box + filter chips/selects  
- Pagination (page size 10/25/50)  
- Row click → detail  
- Bulk actions only if clearly needed (MVP: usually none)  
- Sticky header on scroll for large lists  
- Empty state with CTA  

**Column conventions:**

- Status as badge  
- Priority as badge (Critical strongest)  
- Dates as `DD MMM YYYY` (IST display)  
- Overdue rows: danger text or left border accent + “Overdue” badge  
- Numeric columns right-aligned  

### 4.2 Status badges

| Concept | Visual |
| --- | --- |
| Workflow status | Neutral/info badges (Created, Confirmed, Dispatched, …) |
| Overdue | Danger badge — independent of workflow status |
| Priority Low/Medium | Muted |
| Priority High | Warning |
| Priority Critical | Danger + emphasis |
| Follow-up Today | Primary/info |
| Follow-up Overdue | Danger |
| Active / Inactive supplier | Success / muted |

### 4.3 Forms

- Labels above fields; required asterisk  
- Inline field errors from Zod  
- Disable submit while pending; show spinner on button  
- Destructive actions need confirm dialog  
- Multi-line item editors: add/remove row controls, keyboard-friendly  

### 4.4 Filters

- Horizontal filter bar: selects + date range + clear  
- URL query params preferred so links are shareable (overdue list from dashboard)  
- “Due in 3 / 5 / 7 days” as explicit filter options on PO views  

### 4.5 Timeline (PO detail)

Vertical timeline merging:

- Commitment revisions  
- Delivery updates  
- Follow-up events  

Each event: timestamp, actor, type icon, summary, optional expand for remarks.

### 4.6 KPI blocks (dashboard)

- Compact metric tiles in a single row/grid — **not** marketing hero cards with illustrations  
- Value large; label small; optional delta or sublabel  
- Entire tile clickable → filtered destination  
- Prefer border/surface separation over heavy shadow cards  

### 4.7 Charts

- Recharts, muted palette matching CSS variables  
- Max 2–3 charts on dashboard; tables/lists carry the action  
- Tooltips with exact values; legends readable  
- No 3D, no gradient area spam  

### 4.8 Notifications

- Bell dropdown: last 8–10 items + “View all”  
- Inbox page: unread emphasis, mark read, deep link  
- Types visually distinct by icon, not rainbow backgrounds  

### 4.9 Toasts & dialogs

- Success toast after create/update/complete  
- Confirm dialog for deactivate supplier, cancel PO, destructive deletes  
- Modal forms only for small focused actions (revise commitment, record receipt); full pages for create PO  

---

## 5. Page-by-Page UI Spec

### 5.1 Login

**Purpose:** Authenticate returning users.

**Layout:** Centered auth panel on a subtle atmospheric background (soft gradient or faint geometric workshop grid — restrained). Brand name prominent. No feature marketing wall of cards.

**Elements:**

- VendorTrack wordmark  
- Email, password  
- Submit “Sign in”  
- Link to Register  
- Error alert for invalid credentials  

### 5.2 Register

**Purpose:** Create account that will own a company workspace.

**Elements:**

- Full name, email, password, confirm password  
- Submit → proceed to onboarding  
- Link to Login  
- Password rules helper text  

### 5.3 Company onboarding

**Purpose:** Capture organization profile before entering the app.

**Layout:** Single-column stepped or one-screen form (MVP: one screen).

**Fields:** Company name, address, industry, contact details.

**CTA:** “Create workspace” → Dashboard.

**Tone:** Practical setup, not a multi-step marketing onboarding carousel.

### 5.4 Dashboard

**Purpose:** Answer “What needs attention today?”

**Above the fold priority order:**

1. Action strip: counts for **Overdue POs**, **Overdue follow-ups**, **Today’s follow-ups**, **Due this week** (clickable)  
2. Remaining KPI row: active suppliers, open POs, awaiting confirmation, completed deliveries, org on-time rate  
3. Two columns on desktop:
   - Left: Upcoming commitments + Critical/High POs lists  
   - Right: Overdue POs by supplier + Follow-ups due today  
4. Lower: compact charts — PO status distribution; monthly PO trend (optional second chart)

**Rules:**

- No decorative hero image  
- No “welcome” marketing banner that pushes actions below the fold  
- Every KPI drills through to a filtered list  

### 5.5 Supplier directory

**Purpose:** Find and manage suppliers.

**UI:**

- Primary CTA: “Add supplier”  
- Filters: search, category, status (Active/Inactive)  
- Table columns: Name, Contact, Category, Payment terms, Status, Open POs (count), OTD % (if available), Updated  
- Row → Supplier detail  
- Deactivate via row action + confirm  

### 5.6 Supplier detail

**Purpose:** Single supplier context.

**Structure:**

- Header: name, status, contact, category, payment terms, Edit  
- Tabs or sections:
  1. Overview (notes + key performance KPIs)  
  2. Purchase orders (embedded filtered table)  
  3. Follow-up history  
  4. Delivery / commitment history summary  

### 5.7 Purchase order listing

**Purpose:** Operational PO queue.

**UI:**

- CTA: “New purchase order” + “Export CSV”  
- Filters: search, status, supplier, priority, owner, date range, overdue only, due window (3/5/7)  
- Columns: PO #, Supplier, Status, Priority, Current commitment, Overdue?, Owner, Pending qty, Updated  
- Visual: overdue and critical stand out  
- Row → PO detail  

### 5.8 Create / edit purchase order

**Purpose:** Capture header + multiple line items accurately.

**Layout:**

1. **Header section:** PO number, supplier (select), PO date, original commitment date (create only / locked on edit), current commitment (edit via revise flow, not free overwrite of original), priority, owner, notes  
2. **Line items section:** editable table — material, part #, description, qty, UoM, unit price, line total (computed)  
   - Add line / remove line  
   - Show totals  
3. **Footer actions:** Save, Cancel; on edit also “Revise delivery date” and “Update status” as secondary actions  

**Validation UX:** Highlight missing supplier, dates, and empty line materials.

### 5.9 Purchase order detail + timeline

**Purpose:** Source of truth for one PO.

**Layout:**

- Header: PO #, supplier link, status badge, priority, overdue badge, owner  
- Key dates strip: Original commitment | Current commitment | Last dispatch | Last receipt  
- Actions: Update status, Revise date, Record delivery, Add follow-up  

**Body sections:**

1. Line items table with ordered / received / pending  
2. Timeline (revisions, deliveries, follow-ups)  
3. Side panel or lower section: open follow-ups for this PO  

**Modals/drawers:**

- Revise commitment: new date + reason  
- Record delivery: dates + per-line received qty + remarks  

### 5.10 Follow-up task listing

**Purpose:** Daily work queue — product differentiator.

**UI:**

- CTA: “Add follow-up”  
- Segmented control or tabs: **Today** | **Overdue** | **Upcoming** | **Completed** | **Assigned to me**  
- Filters: supplier, PO, assignee, method  
- Columns: When, Supplier, PO #, Method, Purpose, Assignee, Status  
- Overdue tab default badge count in nav if possible  
- Row → edit/complete panel  

### 5.11 Follow-up create / edit / complete

**Purpose:** Schedule contact and capture outcomes.

**Create/Edit fields:** Supplier, PO (optional), date/time, assignee, method (Phone/Email/WhatsApp/Meeting), purpose, remarks.

**Complete panel:**

- Outcome select (confirmed, requested time, date revised, dispatched, not responding, awaiting update, completed)  
- Remarks  
- Optional: trigger revise commitment  
- Optional: schedule next follow-up date  
- CTA: “Mark completed”  

### 5.12 Supplier performance reports

**Purpose:** Evidence-based supplier evaluation.

**UI:**

- Filters: date range (month/quarter/year), supplier  
- Summary KPIs: Original OTD %, Latest-commitment OTD %, Avg delay days, Revisions, Pending orders  
- Table of suppliers sortable by OTD / delay  
- Export CSV  
- Charts optional secondary  

Explain in muted helper text that cancelled POs are excluded and original vs latest OTD differ.

### 5.13 Notifications

**Purpose:** In-app inbox for reminders and events.

**UI:** List with unread styling, type icon, timestamp, mark read, click → entity. Empty: “You’re all caught up.”

### 5.14 User management

**Purpose:** Admin manages workspace members.

**UI:** Table of name, email, role, status; CTA “Invite user”; role select; confirm on role change.

### 5.15 Company settings

**Purpose:** Edit org profile and MVP prefs (timezone default IST).

**UI:** Simple settings form; save toast; no billing UI required for MVP unless explicitly added later.

---

## 6. Responsive Behavior

| Breakpoint | Behavior |
| --- | --- |
| Desktop (≥1024) | Persistent sidebar; multi-column dashboard; wide tables |
| Tablet (768–1023) | Collapsible sidebar; stacked dashboard sections; horizontal scroll OK for tables |
| Mobile (<768) | Drawer nav; page actions in header menu; tables as horizontal scroll or stacked key fields; forms single column |

Desktop is primary; mobile must remain usable for checking today’s follow-ups and overdue alerts.

---

## 7. Content & Microcopy Rules

- Use “Purchase order” / “PO” consistently (PO in tables, full term in titles).  
- Buttons: verb-first — “Add supplier”, “Record delivery”, “Mark completed”.  
- Errors: say what failed and how to fix (“Enter a commitment date”).  
- Empty states: one sentence + primary CTA.  
- No emoji. No exclamation spam.  
- Dates/times: clear, local (IST default).  

---

## 8. Accessibility

- Contrast AA for text and badges  
- Focus rings visible on inputs/buttons  
- Icon-only buttons have `aria-label`  
- Tables have proper headers  
- Dialogs trap focus and restore on close  
- Don’t rely on color alone for overdue — include label text  

---

## 9. Implementation Mapping (shadcn/ui)

Prefer composition from:

- `Button`, `Input`, `Label`, `Textarea`, `Select`, `Checkbox`  
- `Table`, `DropdownMenu`, `Dialog`, `Sheet`, `Tabs`  
- `Badge`, `Toast`/`Sonner`, `Separator`, `Avatar`  
- `Command` (optional for global search)  
- `Calendar` / `Popover` for dates  

Customize tokens via CSS variables; do not leave default shadcn look identical to every other AI SaaS (especially purple).

---

## 10. Explicit Anti-Patterns (Do Not Ship)

- Purple / indigo gradient “AI SaaS” theme  
- Cream background + terracotta + big serif display inside the app  
- Newspaper/broadsheet dense rule-heavy marketing layout for ops screens  
- Dashboard made of 12 equal shadow cards with icons and no drill-through  
- Hero marketing section inside authenticated pages  
- Floating badge stickers on charts  
- Rounded-full pill forests for every filter  
- Emoji status indicators  
- Mock charts with fake numbers in production routes  
- Hiding overdue only as a red number with no label  
- Auto-marking PO Delivered because the date passed  
- Building WhatsApp/AI panels in MVP UI  

---

## 11. Acceptance Criteria for UI

The UI is done for MVP when:

1. Shell matches sidebar + header + search + bell + user menu.  
2. All 14 required pages exist and follow the specs above.  
3. Overdue and critical states are obvious in lists and dashboard.  
4. PO detail timeline shows commitments, deliveries, and follow-ups together.  
5. Follow-ups have Today/Overdue-first workflows.  
6. Tables support search, filter, sort, pagination.  
7. Forms validate with clear errors.  
8. Loading/empty/error/success states exist on primary flows.  
9. Desktop and tablet layouts work; mobile can complete follow-up checks.  
10. Visual system is consistent, non-generic, and manufacturing-operations appropriate.  

---

## 12. Short Prompt for a Single Screen

When implementing one page, prepend:

```text
Implement the [PAGE NAME] UI for VendorTrack using docs/ui-prompt.md.

Constraints:
- Next.js + Tailwind + shadcn/ui
- Follow the page spec for [PAGE NAME]
- Use the shared shell, status badges, table, and form patterns
- Emphasize overdue/critical visibility where relevant
- Include loading, empty, and error states
- No Phase 2/3 features
- No purple-gradient AI aesthetic

Output: page + required components only, wired to the existing data/actions patterns in the architecture.
```

---

## 13. Design Tokens Starter (suggested)

```css
:root {
  --background: #f4f6f8;
  --surface: #ffffff;
  --foreground: #1c2430;
  --muted: #5b6777;
  --border: #d7dee7;
  --primary: #1f4 wh  /* replace with concrete: e.g. #1f4b6e */;
  --primary-foreground: #ffffff;
  --success: #2f6f4e;
  --warning: #b58105;
  --danger: #b42318;
  --radius: 0.5rem;
  --font-sans: "IBM Plex Sans", "Source Sans 3", sans-serif;
}
```

Use concrete hex values in implementation; keep primary in the steel/ink family, not purple.
