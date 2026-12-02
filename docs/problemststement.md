# VendorTrack

**Supplier Commitment & Follow-up Management SaaS**

Product Problem Statement and Development Requirements

> This document consolidates the product problem statement, objectives, functional requirements, technical architecture, MVP scope, business model, target customers, success criteria, and Cursor development instructions for VendorTrack.

---

## 1. Product Overview

| Attribute | Value |
| --- | --- |
| Product name | VendorTrack |
| Product category | B2B SaaS |
| Product type | Web application |
| Target market | Small and medium-sized manufacturing companies, initially in India |
| Positioning | Supplier Commitment and Follow-up Management System |

**Tagline:** *"Never miss a supplier commitment again."*

### Product summary

VendorTrack is a centralized supplier follow-up and delivery management application for small and medium-sized manufacturing companies. It enables procurement teams to:

- Maintain supplier information
- Create and track purchase orders
- Record delivery commitments
- Schedule follow-ups
- Monitor delivery status
- Identify overdue orders
- Evaluate supplier performance

The application is intended to replace fragmented supplier coordination processes that rely on spreadsheets, WhatsApp conversations, phone calls, and email.

---

## 2. Problem Statement

### 2.1 Background

Small and medium-sized manufacturing companies depend on multiple suppliers to procure raw materials, electronic components, mechanical parts, PCB assemblies, connectors, cables, batteries, packaging materials, and other production-critical components.

The timely availability of these materials directly affects manufacturing schedules, production readiness, assembly operations, quality processes, and customer delivery commitments.

However, many small and medium-sized manufacturers still manage supplier coordination through disconnected tools such as Excel spreadsheets, WhatsApp conversations, phone calls, and emails.

Although these tools support communication, they do not provide a centralized and structured way to monitor purchase order status, record supplier commitments, schedule follow-ups, identify delivery risks, or evaluate supplier performance.

As the number of suppliers and purchase orders increases, procurement teams struggle to maintain visibility and accountability across the supplier delivery lifecycle.

### 2.2 Core problems

#### Problem 1: Lack of centralized supplier information

Supplier details, contact information, material categories, payment terms, and historical performance are maintained across multiple spreadsheets and individual records. There is no single source of truth for supplier-related information.

#### Problem 2: Poor purchase order visibility

Procurement teams struggle to understand which purchase orders are open, confirmed, being processed, dispatched, delivered, or delayed. There is no consolidated view of active purchase orders and their current status.

#### Problem 3: Manual supplier follow-ups

Procurement engineers must manually remember when to contact suppliers, verify delivery commitments, and request status updates. Follow-ups are often missed because there is no structured reminder or task management mechanism.

#### Problem 4: Untracked delivery commitments

Suppliers communicate delivery commitments through calls, WhatsApp messages, or emails. Revised delivery dates and promises are not always documented systematically, making it difficult to establish accountability when deliveries are delayed.

#### Problem 5: Delayed identification of material shortages

When suppliers fail to deliver critical materials on time, procurement teams may discover the delay only when the material is required for production. This can cause production interruptions, schedule changes, additional procurement costs, and missed customer delivery commitments.

#### Problem 6: No measurable supplier performance

Companies often lack reliable historical data to evaluate supplier performance. It becomes difficult to identify suppliers who consistently deliver late, frequently revise commitments, or fail to meet agreed delivery schedules.

#### Problem 7: Lack of management-level visibility

Procurement managers and business owners do not have a real-time consolidated view of:

- Total open purchase orders
- Overdue purchase orders
- Deliveries expected in the coming days
- Suppliers awaiting confirmation
- Pending follow-up activities
- Suppliers with recurring delivery issues
- Critical materials at risk of delaying production

### 2.3 Problem to be solved

VendorTrack aims to reduce fragmented supplier follow-up processes by providing a centralized platform that enables manufacturing companies to manage supplier information, track purchase orders, monitor delivery commitments, schedule follow-ups, record supplier responses, and evaluate supplier performance.

The application should help procurement teams move from **reactive supplier coordination** to **proactive delivery management**.

---

## 3. Product Objectives

The application should:

1. Centralize supplier information and communication-related records.
2. Maintain a structured database of purchase orders.
3. Track purchase order status throughout the delivery lifecycle.
4. Record original and revised supplier delivery commitments.
5. Schedule follow-ups and identify overdue tasks.
6. Identify delayed and potentially at-risk purchase orders.
7. Maintain a complete history of supplier follow-up activities.
8. Calculate supplier delivery performance.
9. Provide management dashboards and reports.
10. Enable multiple employees within a company to collaborate on supplier coordination.

---

## 4. Target Customers and Users

### Initial target customer segments

- EV and automotive component manufacturers
- Electronics manufacturing services companies
- PCB design and assembly businesses
- Electrical equipment manufacturers
- Industrial machinery manufacturers
- Small contract manufacturing companies

### Ideal early customer profile

- Approximately 5–50 active suppliers
- Approximately 20–500 purchase orders per month
- Uses Excel, WhatsApp, calls, or email for supplier follow-ups
- Has a small procurement team
- Does not require or use a sophisticated ERP or supplier management platform for this specific workflow

### Primary user roles

| Role | Responsibilities |
| --- | --- |
| Company Admin | Manages company workspace, users, settings, and access |
| Procurement Manager | Oversees purchase orders, supplier performance, and team activity |
| Procurement Executive | Manages suppliers, purchase orders, delivery updates, and follow-up tasks |

---

## 5. Functional Requirements

### Module 1: User Registration and Company Management

The application must support multiple manufacturing companies using the same SaaS platform. Each company must have an independent workspace.

**Features:**

- User registration and login
- Company profile creation
- Company name, address, industry, and contact details
- Multiple users under one company
- Roles such as Admin, Procurement Manager, and Procurement Executive
- Role-based access permissions
- Secure authentication
- Company-specific data isolation

**Security requirement:** A user belonging to Company A must never be able to access Company B's suppliers, purchase orders, follow-ups, or reports.

### Module 2: Supplier Management

Maintain a centralized supplier database.

**Supplier information:**

- Unique Supplier ID
- Supplier name
- Contact person
- Email address
- Phone number
- Address and location
- Material category (electronics, mechanical, PCB, packaging, etc.)
- Payment terms (advance, Net 30, Net 45, etc.)
- Supplier status: Active or Inactive
- Notes and additional information

**Capabilities:**

- Add, edit, deactivate, and manage suppliers
- Search suppliers by name or category
- View all purchase orders associated with a supplier
- View supplier delivery history
- View supplier performance metrics
- Support multiple supplier contacts in a future release

### Module 3: Purchase Order Management

Allow procurement users to create and manage purchase orders against registered suppliers.

**Purchase order header information:**

- Unique PO number
- Supplier
- PO date
- Original committed delivery date
- Current committed delivery date
- Priority: Low, Medium, High, or Critical
- Responsible PO owner
- Overall PO status
- Supporting notes and attachments

**Purchase order line-item information:**

- Material name
- Internal or manufacturer part number
- Material description
- Ordered quantity
- Unit of measure
- Unit price
- Total line value
- Received quantity
- Pending quantity

**Capabilities:**

- Create and edit purchase orders
- Assign POs to responsible employees
- Add multiple line items to a PO
- Link POs to suppliers
- Search and filter POs
- View complete PO details
- Track delivery dates and status changes
- Export POs to CSV or Excel
- Upload supporting PO documents
- Import POs through CSV or Excel

**Purchase order workflow:**

1. PO Created
2. Awaiting Confirmation
3. Confirmed
4. In Production / Processing
5. Dispatched
6. Partially Delivered
7. Delivered

**Overdue logic:** Delayed status must be calculated separately from the underlying workflow status. A PO should be flagged as overdue when its current committed delivery date has passed and an outstanding quantity remains. A PO must not automatically become delivered because its delivery date has passed.

### Module 4: Supplier Delivery Tracking

Track delivery progress for every purchase order.

**Features:**

- View all active purchase orders
- View supplier-confirmed delivery dates
- Track original versus revised delivery dates
- Record dispatch dates
- Record actual material receipt dates
- Record received and pending quantities
- Maintain delivery status history
- Identify overdue purchase orders
- Highlight deliveries due within the next 3, 5, or 7 days
- Record remarks about delivery delays
- Support partial deliveries

**Business logic:**

- Preserve the original committed delivery date permanently
- Maintain a separate current committed delivery date
- Record every date revision with timestamp, previous date, new date, reason, and user
- Calculate overdue days against the current commitment
- Retain original commitment performance for supplier evaluation
- Calculate pending quantity as ordered quantity minus accepted/received quantity
- A PO is fully delivered only when all ordered quantities have been received and verified
- Maintain a complete delivery history

**Example:**

| Date type | Value |
| --- | --- |
| Original delivery date | December 1 |
| Revised delivery date | December 4 |
| Actual delivery date | December 6 |

The system should retain all three dates and calculate performance against both the original and latest confirmed commitments.

### Module 5: Supplier Follow-up and Task Management

> This is the central differentiating module of VendorTrack.

Allow procurement employees to create follow-up tasks against suppliers and individual purchase orders.

**Follow-up task fields:**

- Follow-up ID
- Supplier
- Purchase order number
- Follow-up date and time
- Assigned employee
- Follow-up method: Phone, Email, WhatsApp, or Meeting
- Follow-up purpose
- Follow-up outcome
- Next follow-up date
- Remarks

**Suggested outcomes:**

- Supplier confirmed delivery
- Supplier requested additional time
- Delivery date revised
- Material dispatched
- Supplier not responding
- Awaiting supplier update
- Follow-up completed

**Capabilities:**

- Create follow-up tasks manually
- Assign tasks to employees
- Schedule future follow-up dates
- Display today's follow-ups
- Display overdue follow-ups
- Record supplier responses and remarks
- Set a next follow-up date
- Mark tasks as completed
- Maintain historical follow-up records
- View follow-up history against each PO and supplier

**Example:** A procurement executive creates a task to call ABC Electronics on December 3 to confirm dispatch of 500 MOSFETs against PO-1024. After the call, the executive records the supplier's response, any revised commitment, and the next follow-up date. The PO timeline and follow-up history should reflect the update.

### Module 6: Automated Reminders and Notifications

Reduce dependency on manual reminders.

**Notification events:**

- Follow-up scheduled for today
- Follow-up task overdue
- PO approaching its delivery date
- PO becoming overdue
- Supplier revising a delivery commitment
- Critical PO remaining unconfirmed
- Daily procurement activity summary

**Channels:**

1. In-app notifications — required for MVP
2. Email notifications — recommended for MVP
3. WhatsApp notifications — future enhancement via WhatsApp Business Platform

**Technical requirement:** Use scheduled background jobs or a reliable scheduling mechanism. Reminders must not depend on a user keeping the application open. Avoid duplicate notifications for the same event.

### Module 7: Supplier Performance Management

Calculate supplier performance using historical purchase order and delivery information.

**Key performance indicators:**

- Original on-time delivery percentage
- Latest-commitment on-time delivery percentage
- Number of delayed completed orders
- Average delivery delay in days
- Number of pending orders
- Commitment adherence
- Number of delivery date revisions

**Suggested calculations:**

```
Original on-time delivery % =
  Completed eligible orders delivered on or before original committed date
  / Total eligible completed orders × 100

Latest-commitment on-time delivery % =
  Completed eligible orders delivered on or before latest confirmed date
  / Total eligible completed orders × 100

Average delivery delay =
  Average number of days late across eligible completed orders
```

**Capabilities:**

- View individual supplier performance
- Compare suppliers
- Identify recurring delivery issues
- Filter by month, quarter, and year
- View historical delivery performance
- Download supplier performance reports

**Reporting rules:** Cancelled POs should not be counted as normal completed deliveries. Clearly define how partial deliveries and approved commitment changes are treated in reporting. Do not allow repeated date revisions to hide poor original commitment performance.

### Module 8: Management Dashboard

Provide management with a consolidated overview of procurement activities.

**Dashboard KPI cards:**

- Total active suppliers
- Total open purchase orders
- POs awaiting confirmation
- POs due this week
- Overdue POs
- Today's follow-up tasks
- Overdue follow-up tasks
- Completed deliveries
- Supplier on-time delivery rate

**Dashboard charts and lists:**

- PO status distribution
- Monthly PO trends
- Supplier on-time delivery performance
- Overdue POs by supplier
- Upcoming delivery commitments
- Follow-up task completion trends
- Critical or high-priority POs

**Filters:**

- Date range
- Supplier
- PO status
- Material category
- Responsible employee
- Priority

Prioritize actionable information over decorative charts. Every KPI should be traceable to the underlying records.

### Module 9: Search, Reports, and Data Export

**Global search should support:**

- Supplier name
- PO number
- Material name
- Part number
- Assigned employee
- Delivery status

**Reports:**

- Open PO report
- Overdue PO report
- Upcoming delivery report
- Supplier performance report
- Follow-up activity report
- Monthly procurement summary

Allow CSV and Excel exports. PDF export may be added in a later release.

---

## 6. Non-Functional Requirements

### Security

- Secure authentication and authorization
- Strict organization-level data isolation
- Supabase Row Level Security for all company-specific data
- Never expose service-role keys in frontend code
- Validate all inputs on the server
- Restrict file access to authorized company users

### Performance

- Fast loading of dashboards and tables
- Pagination for large lists
- Efficient database queries and indexes
- Avoid loading unnecessary records

### Usability

- Simple and intuitive interface
- Responsive desktop, tablet, and mobile layouts
- Clear status indicators
- Useful loading, empty, success, and error states

### Data integrity and auditability

- Preserve historical PO and delivery records
- Record important user actions
- Track who changed important dates, statuses, quantities, and assignments
- Use appropriate database constraints and transactions

### Reliability

- Scheduled reminders should run independently of active user sessions
- Handle failed notification attempts and retries
- Avoid duplicate reminders
- Implement appropriate backup and recovery arrangements

---

## 7. Technical Architecture

### Recommended technology stack

| Layer | Technology |
| --- | --- |
| IDE | Cursor |
| Frontend | Next.js with TypeScript |
| Styling | Tailwind CSS |
| UI components | shadcn/ui |
| Backend | Next.js server-side functions and secure API routes |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| File storage | Supabase Storage |
| Charts | Recharts |
| Hosting | Vercel |
| Email | Suitable email provider with free/low-cost starting tier |
| Scheduled automation | Reliable scheduled job mechanism |

### Initial database tables

1. `organizations` — company accounts and workspace details
2. `profiles` — user details, organization membership, and roles
3. `suppliers` — supplier master records
4. `supplier_contacts` — supplier contact persons
5. `purchase_orders` — PO header information
6. `purchase_order_items` — materials, quantities, and prices
7. `delivery_updates` — dispatch, receipt, and delivery status history
8. `commitment_revisions` — original and revised delivery commitment history
9. `follow_up_tasks` — supplier follow-up activities
10. `notifications` — in-app notification records
11. `audit_logs` — important user activity and change history

All organization-specific records must be linked to an organization ID. Implement and test Row Level Security policies so that users can only access records belonging to organizations in which they are authorized members.

---

## 8. User Interface and Required Pages

Use a clean, modern, professional B2B SaaS interface suitable for manufacturing procurement teams.

**Layout:** Left sidebar navigation, top header, global search, notification icon, and user profile menu.

### Required pages

1. Login and registration
2. Company onboarding
3. Dashboard
4. Supplier directory
5. Supplier detail page
6. Purchase order listing
7. Create/edit purchase order
8. Purchase order detail and delivery timeline
9. Follow-up task listing
10. Follow-up task creation and editing
11. Supplier performance reports
12. Notifications
13. User management
14. Company settings

### Important UI expectations

- Tables should support search, sorting, filtering, and pagination
- PO detail pages should show line items, delivery history, commitment revisions, and follow-ups
- Overdue and critical items should be visually clear
- Forms should validate required fields and provide useful error messages
- The dashboard should highlight the next action required by procurement users

---

## 9. MVP Scope and Future Roadmap

### Phase 1: MVP — Build First

- Company registration and login
- Basic organization and user management
- Supplier database
- Purchase order creation and management
- PO line items
- PO status tracking
- Original and revised delivery date tracking
- Delivery updates and partial receipt tracking
- Manual follow-up task creation
- Follow-up history and remarks
- Dashboard with overdue alerts
- Basic supplier performance metrics
- CSV export
- In-app notifications
- Basic email reminders
- Secure multi-tenant data isolation

### Phase 2: Business Enhancements

- WhatsApp notifications and supplier response tracking
- Excel bulk import
- Advanced reporting
- More detailed user roles and assignments
- PO document attachments
- Supplier performance comparisons
- Improved notification preferences

### Phase 3: AI and Automation

- AI-generated supplier follow-up messages
- AI-based delivery delay risk assessment
- Automatic follow-up recommendations
- Supplier delay pattern analysis
- Production impact risk alerts
- AI procurement assistant

> Do not build Phase 2 or Phase 3 features before the MVP is tested with real procurement users.

---

## 10. Business Model and Monetization

VendorTrack should be positioned as a subscription-based SaaS product.

### Proposed initial pricing (market testing)

| Plan | Price | Includes |
| --- | --- | --- |
| Starter | ₹499 / month | Small supplier and PO limits; basic supplier and PO tracking; basic follow-up tasks |
| Business | ₹1,499 / month | Larger/unlimited supplier allowance (fair-use); PO and delivery tracking; follow-up reminders; basic reports; multiple users (plan limits) |
| Pro | ₹2,999 / month | Advanced reporting; more users; supplier performance analytics; enhanced notifications; higher usage limits |

These are proposed test prices, not validated market rates. Confirm willingness to pay through customer interviews and pilots before finalizing plans.

### Illustrative recurring revenue at ₹1,499 / month

| Customers | Monthly revenue |
| --- | --- |
| 10 | ₹14,990 |
| 25 | ₹37,475 |
| 50 | ₹74,950 |
| 100 | ₹1,49,900 |
| 250 | ₹3,74,750 |

These figures are gross illustrative revenue before expenses, taxes, churn, and payment fees. They are not forecasts.

---

## 11. Go-to-Market and Customer Validation

Start with small manufacturing companies that manage supplier follow-ups manually.

### Initial validation plan

1. Identify 20 small manufacturing businesses.
2. Approach procurement managers, procurement executives, or business owners.
3. Ask how they currently track supplier delivery commitments.
4. Understand their monthly PO volume and supplier count.
5. Demonstrate VendorTrack using realistic sample purchase orders.
6. Offer a time-limited pilot.
7. Observe actual daily usage and collect feedback.
8. Improve the workflow based on user feedback.
9. Convert successful pilot users into paying subscribers.

### Customer discovery questions

- How do you currently track supplier delivery commitments?
- How many suppliers do you coordinate with?
- How many purchase orders do you manage each month?
- How do you identify overdue purchase orders?
- How do you remember supplier follow-ups?
- How do you record revised delivery dates?
- How do you evaluate supplier delivery performance?
- What happens when a critical component is delayed?
- Would you pay for a tool that makes this process easier? At what price?

> Do not assume demand based only on positive feedback. Look for actual pilot usage and willingness to pay.

---

## 12. Success Criteria

The MVP is successful when:

1. A company can register and create its workspace.
2. Users can add and manage suppliers.
3. Users can create purchase orders with multiple line items.
4. Every PO has a traceable delivery commitment.
5. Original and revised commitments are preserved.
6. Users can record supplier follow-ups and outcomes.
7. Overdue POs are identified automatically.
8. Employees can see their pending and overdue follow-up tasks.
9. Partial deliveries and outstanding quantities are tracked correctly.
10. Supplier performance is calculated from delivery history.
11. Managers can access a consolidated dashboard.
12. Company data is isolated and protected.
13. The application is deployed and usable by a pilot customer.

---

## 13. Cursor Master Development Instruction

**Project:** VendorTrack  
**Product:** Supplier Commitment and Follow-up Management SaaS

Build a secure, multi-tenant B2B SaaS web application called VendorTrack for small and medium-sized manufacturing companies.

The application must help companies manage suppliers, purchase orders, delivery commitments, follow-up tasks, supplier performance, and procurement visibility.

### Technology stack

- Next.js with TypeScript
- Tailwind CSS
- shadcn/ui
- Supabase PostgreSQL
- Supabase Auth
- Supabase Storage
- Recharts
- Vercel deployment

### Development principles

1. Build a clean, modern, professional B2B SaaS interface.
2. Use a responsive design.
3. Use reusable components.
4. Use a modular folder structure.
5. Implement proper validation and error handling.
6. Implement secure multi-tenant data isolation.
7. Use Supabase Row Level Security.
8. Never expose service-role keys in frontend code.
9. Preserve historical purchase order and delivery commitment data.
10. Use proper loading, empty, success, and error states.
11. Avoid unnecessary complexity and paid third-party APIs.
12. Do not use mock data in production workflows.
13. Keep the MVP focused on supplier follow-up management.

### Required modules

1. Authentication and company workspace management
2. Supplier management
3. Supplier contact management
4. Purchase order management
5. Purchase order line-item management
6. Delivery status and quantity tracking
7. Original and revised delivery commitment tracking
8. Supplier follow-up task management
9. Follow-up history and supplier response recording
10. In-app and email reminders
11. Supplier performance analytics
12. Procurement dashboard
13. Search, filters, and CSV export
14. User roles and permissions
15. Audit logs

### Critical business logic

- A PO must support multiple material line items.
- Every PO must be associated with a supplier and organization.
- Preserve the original committed delivery date permanently.
- Maintain a separate current committed delivery date.
- Record every delivery date revision with timestamp, previous date, new date, reason, and user.
- Calculate overdue status dynamically using the current committed delivery date and outstanding quantity.
- Support partial deliveries.
- Calculate pending quantity accurately.
- A PO must only become fully delivered when its entire ordered quantity has been received and verified.
- Maintain complete delivery and follow-up histories.
- Calculate supplier performance against both original and latest confirmed delivery dates.
- Do not count cancelled POs as normal completed deliveries.
- Avoid duplicate notifications for the same event.
- Ensure all company data is protected using organization-level access controls.

### Dashboard requirements

Display total suppliers, active purchase orders, orders awaiting confirmation, orders due this week, overdue orders, today's follow-ups, overdue follow-ups, completed deliveries, and supplier on-time delivery rate.

Include PO status distribution, monthly PO trends, supplier delivery performance, overdue orders by supplier, and upcoming delivery commitments.

### Required pages

1. Login and registration
2. Company onboarding
3. Dashboard
4. Supplier directory
5. Supplier detail page
6. Purchase order listing
7. Create/edit purchase order
8. Purchase order detail and delivery timeline
9. Follow-up task listing
10. Follow-up task creation and editing
11. Supplier performance reports
12. Notifications
13. User management
14. Company settings

### Development sequence

#### Step 1 — Project foundation

- Create the Next.js project architecture
- Define the database schema
- Generate Supabase SQL migrations
- Implement authentication and organization management
- Configure and test Row Level Security

#### Step 2 — Supplier and purchase order management

- Implement supplier management
- Implement purchase order creation and management
- Implement PO line items
- Implement delivery tracking and partial receipt logic

#### Step 3 — Follow-up management

- Implement follow-up tasks
- Implement follow-up history
- Implement reminder logic
- Implement notification records

#### Step 4 — Dashboard and reporting

- Implement dashboard analytics
- Implement supplier performance reporting
- Implement search, filtering, and CSV export

#### Step 5 — Testing and deployment

- Test all business workflows
- Test partial deliveries and revised commitments
- Test multi-tenant security
- Test notification scheduling and duplicate prevention
- Fix bugs
- Prepare production deployment on Vercel

### Important instructions for Cursor

Do not attempt to generate the entire application in one step.

Before implementing each module, explain:

- Database changes
- Business logic
- Files and components to be created
- Security considerations
- How the module will be tested

Build incrementally. Test each module before moving to the next.

The final objective is a functional, secure, commercially deployable SaaS MVP, not merely a static UI prototype.

---

## 14. Product Positioning

Do not position VendorTrack as a generic ERP or a complete procurement platform.

**Position it as:**

> Supplier Follow-up and Delivery Accountability System for Small Manufacturers.

### Core value proposition

VendorTrack helps procurement teams stay on top of supplier commitments, follow up at the right time, identify delivery delays early, and maintain a reliable history of supplier performance.

ERP systems manage many business functions. Procurement platforms manage broader purchasing workflows. VendorTrack focuses on ensuring supplier commitments are followed up, tracked, and fulfilled.

### First competitive advantages

- Simplicity
- Quick onboarding
- Affordability
- Clear supplier accountability
- Actionable delivery visibility
- Easy adoption by small procurement teams

### First milestone

Get one real manufacturing company to use VendorTrack for its daily supplier follow-ups. Validate actual usage and willingness to pay before investing in advanced features.
