import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  ClockAlert,
  PhoneCall,
  PhoneOutgoing,
  Plus,
} from "lucide-react";

import {
  MonthlyTrendChart,
  OtdBySupplierChart,
  StatusDistributionChart,
} from "@/components/dashboard/dashboard-charts";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState, Panel, PanelHeader } from "@/components/shared/panel";
import { StatusBadge, priorityTone } from "@/components/shared/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { requireWorkspace } from "@/lib/auth/workspace";
import { classifyFollowUp, istDayBounds } from "@/lib/domain/follow-up";
import { isOverdue } from "@/lib/domain/overdue";
import { formatPercent, istCalendarDate } from "@/lib/domain/performance";
import { PO_STATUS_LABELS, type PoStatus } from "@/lib/domain/po-status";
import { poPendingQuantity } from "@/lib/domain/quantities";
import { formatDate, formatDateTime, todayLabelIst } from "@/lib/format";
import {
  buildOrgPerformance,
  loadPurchaseOrdersForPerformance,
} from "@/lib/reports/performance-data";
import { createClient } from "@/lib/supabase/server";
import type {
  FollowUpTask,
  PurchaseOrder,
  PurchaseOrderItem,
  Supplier,
} from "@/lib/types/database";
import { cn } from "@/lib/utils";

type PoRow = PurchaseOrder & {
  suppliers: Pick<Supplier, "name"> | null;
  purchase_order_items: Pick<
    PurchaseOrderItem,
    "quantity_ordered" | "quantity_received" | "uom" | "material"
  >[];
};

type FollowUpRow = FollowUpTask & {
  suppliers: Pick<Supplier, "name"> | null;
  purchase_orders: { po_number: string } | null;
};

function daysUntil(dateStr: string, today: Date): number {
  const target = new Date(`${dateStr}T12:00:00+05:30`);
  const start = new Date(today);
  start.setHours(12, 0, 0, 0);
  return Math.ceil((target.getTime() - start.getTime()) / 86_400_000);
}

const OPEN_STATUSES = new Set([
  "created",
  "awaiting_confirmation",
  "confirmed",
  "in_production",
  "dispatched",
  "partially_delivered",
]);

export default async function DashboardPage() {
  const workspace = await requireWorkspace();
  const supabase = await createClient();
  const today = istCalendarDate();
  const { start } = istDayBounds(today);

  const [
    { count: activeSuppliers },
    performanceRows,
    { data: poData },
    { data: followUpData },
  ] = await Promise.all([
    supabase
      .from("suppliers")
      .select("*", { count: "exact", head: true })
      .eq("status", "active"),
    loadPurchaseOrdersForPerformance(supabase),
    supabase
      .from("purchase_orders")
      .select(
        "*, suppliers(name), purchase_order_items(quantity_ordered, quantity_received, uom, material)",
      )
      .order("current_committed_delivery_date", { ascending: true })
      .limit(200),
    supabase
      .from("follow_up_tasks")
      .select("*, suppliers(name), purchase_orders(po_number)")
      .eq("status", "open")
      .order("follow_up_at", { ascending: true })
      .limit(100),
  ]);

  const performance = buildOrgPerformance(performanceRows, "all", today);
  const rows = (poData ?? []) as unknown as PoRow[];
  const followUps = (followUpData ?? []) as unknown as FollowUpRow[];

  const withPending = rows.map((row) => {
    const pending = poPendingQuantity(
      (row.purchase_order_items ?? []).map((line) => ({
        orderedQuantity: Number(line.quantity_ordered),
        receivedQuantity: Number(line.quantity_received),
      })),
    );
    const overdue = isOverdue(
      {
        currentCommittedDeliveryDate: row.current_committed_delivery_date,
        pendingQuantity: pending,
        status: row.status as PoStatus,
      },
      today,
    );
    return { row, pending, overdue };
  });

  const overduePos = withPending.filter((item) => item.overdue);
  const openPos = withPending.filter((item) =>
    OPEN_STATUSES.has(item.row.status),
  );
  const awaiting = withPending.filter(
    (item) => item.row.status === "awaiting_confirmation",
  );
  const delivered = withPending.filter(
    (item) => item.row.status === "delivered",
  );
  const dueThisWeek = withPending.filter((item) => {
    if (!OPEN_STATUSES.has(item.row.status) || item.overdue) return false;
    const days = daysUntil(item.row.current_committed_delivery_date, today);
    return days >= 0 && days <= 7;
  });
  const criticalHigh = withPending.filter(
    (item) =>
      OPEN_STATUSES.has(item.row.status) &&
      (item.row.priority === "critical" || item.row.priority === "high"),
  );

  const overdueBySupplier = new Map<string, number>();
  for (const item of overduePos) {
    const name = item.row.suppliers?.name ?? "Unknown";
    overdueBySupplier.set(name, (overdueBySupplier.get(name) ?? 0) + 1);
  }
  const overdueSupplierRows = [...overdueBySupplier.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const todayFollowUps = followUps.filter(
    (task) => classifyFollowUp(task.follow_up_at, task.status, today) === "today",
  );
  const overdueFollowUps = followUps.filter(
    (task) =>
      classifyFollowUp(task.follow_up_at, task.status, today) === "overdue",
  );

  const spotlight = [...withPending]
    .filter((item) => OPEN_STATUSES.has(item.row.status))
    .sort((a, b) => {
      if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
      const priorityRank: Record<string, number> = {
        critical: 0,
        high: 1,
        medium: 2,
        low: 3,
      };
      const pr =
        (priorityRank[a.row.priority] ?? 9) - (priorityRank[b.row.priority] ?? 9);
      if (pr !== 0) return pr;
      return a.row.current_committed_delivery_date.localeCompare(
        b.row.current_committed_delivery_date,
      );
    })
    .slice(0, 6);

  const queueFollowUps = [...overdueFollowUps, ...todayFollowUps].slice(0, 6);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Dashboard"
        description={`What needs attention today — ${todayLabelIst(today)}`}
        actions={
          <>
            <Link
              href="/follow-ups/new"
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              <PhoneOutgoing className="size-4 text-muted-foreground" aria-hidden />
              Add follow-up
            </Link>
            <Link href="/purchase-orders/new" className={cn(buttonVariants())}>
              <Plus className="size-4" aria-hidden />
              New purchase order
            </Link>
          </>
        }
      />

      <section aria-label="Priority action metrics" className="flex flex-col gap-4">
        <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Link
            href="/purchase-orders?overdue=1"
            className="flex h-full flex-col justify-between gap-2 rounded-md border border-danger/40 bg-card p-4 transition-colors hover:border-danger focus-visible:ring-2 focus-visible:ring-danger focus-visible:outline-none"
          >
            <header className="flex items-center justify-between">
              <span className="text-label-md text-muted-foreground">
                Overdue POs
              </span>
              <AlertTriangle className="size-4 text-danger" aria-hidden />
            </header>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-headline-lg text-danger tabular-nums">
                {overduePos.length}
              </span>
              <StatusBadge label="Overdue" tone="danger" />
            </div>
          </Link>

          <Link
            href="/follow-ups?tab=overdue"
            className="flex h-full flex-col justify-between gap-2 rounded-md border border-danger/40 bg-card p-4 transition-colors hover:border-danger focus-visible:ring-2 focus-visible:ring-danger focus-visible:outline-none"
          >
            <header className="flex items-center justify-between">
              <span className="text-label-md text-muted-foreground">
                Overdue follow-ups
              </span>
              <ClockAlert className="size-4 text-danger" aria-hidden />
            </header>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-headline-lg text-danger tabular-nums">
                {overdueFollowUps.length}
              </span>
              <StatusBadge label="Past due" tone="danger" />
            </div>
          </Link>

          <Link
            href="/follow-ups?tab=today"
            className="flex h-full flex-col justify-between gap-2 rounded-md border border-outline-variant bg-card p-4 transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            <header className="flex items-center justify-between">
              <span className="text-label-md text-muted-foreground">
                Today&apos;s follow-ups
              </span>
              <PhoneCall className="size-4 text-primary" aria-hidden />
            </header>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-headline-lg text-foreground tabular-nums">
                {todayFollowUps.length}
              </span>
              <StatusBadge
                label={`${start.toISOString().slice(0, 10)} IST`}
                tone="info"
              />
            </div>
          </Link>

          <Link
            href="/purchase-orders?due=week"
            className="flex h-full flex-col justify-between gap-2 rounded-md border border-outline-variant bg-card p-4 transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            <header className="flex items-center justify-between">
              <span className="text-label-md text-muted-foreground">
                Due this week
              </span>
              <CalendarClock className="size-4 text-warning" aria-hidden />
            </header>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-headline-lg text-foreground tabular-nums">
                {dueThisWeek.length}
              </span>
              <StatusBadge label="Next 7 days" tone="warning" />
            </div>
          </Link>
        </div>

        <div className="grid grid-cols-2 items-stretch gap-4 sm:grid-cols-3 xl:grid-cols-5">
          <Link
            href="/suppliers?status=active"
            className="flex flex-col gap-1 rounded-md border border-outline-variant bg-card px-4 py-3 transition-colors hover:border-primary"
          >
            <span className="text-label-md text-muted-foreground">
              Active suppliers
            </span>
            <span className="text-headline-md text-foreground tabular-nums">
              {activeSuppliers ?? 0}
            </span>
          </Link>
          <Link
            href="/purchase-orders"
            className="flex flex-col gap-1 rounded-md border border-outline-variant bg-card px-4 py-3 transition-colors hover:border-primary"
          >
            <span className="text-label-md text-muted-foreground">Open POs</span>
            <span className="text-headline-md text-foreground tabular-nums">
              {openPos.length}
            </span>
          </Link>
          <Link
            href="/purchase-orders?status=awaiting_confirmation"
            className="flex flex-col gap-1 rounded-md border border-outline-variant bg-card px-4 py-3 transition-colors hover:border-primary"
          >
            <span className="text-label-md text-muted-foreground">
              Awaiting confirmation
            </span>
            <span className="text-headline-md text-foreground tabular-nums">
              {awaiting.length}
            </span>
          </Link>
          <Link
            href="/purchase-orders?status=delivered"
            className="flex flex-col gap-1 rounded-md border border-outline-variant bg-card px-4 py-3 transition-colors hover:border-primary"
          >
            <span className="text-label-md text-muted-foreground">
              Completed deliveries
            </span>
            <span className="text-headline-md text-success tabular-nums">
              {delivered.length}
            </span>
          </Link>
          <Link
            href="/performance"
            className="col-span-2 flex flex-col gap-1 rounded-md border border-outline-variant bg-card px-4 py-3 transition-colors hover:border-primary sm:col-span-1"
          >
            <span className="text-label-md text-muted-foreground">
              Org on-time rate
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-headline-md text-foreground tabular-nums">
                {formatPercent(performance.orgSummary.latestOnTimePercent)}
              </span>
              <span className="text-label-sm text-muted-foreground">
                n={performance.orgSummary.eligibleCompletedCount}
              </span>
            </div>
          </Link>
        </div>
      </section>

      <section
        aria-label="Charts"
        className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3"
      >
        <Panel>
          <PanelHeader
            title="Status distribution"
            description="All purchase orders by workflow status"
          />
          <StatusDistributionChart data={performance.statusDistribution} />
        </Panel>
        <Panel>
          <PanelHeader
            title="Monthly deliveries"
            description="Completed vs on-time (latest commitment)"
          />
          <MonthlyTrendChart data={performance.monthlyDeliveries} />
        </Panel>
        <Panel>
          <PanelHeader
            title="OTD by supplier"
            description="Latest commitment on-time % (sample size in tooltip)"
          />
          <OtdBySupplierChart data={performance.otdBySupplier} />
        </Panel>
      </section>

      <section
        aria-label="Operational queues"
        className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12"
      >
        <div className="xl:col-span-7">
          <Panel>
            <PanelHeader
              title="Critical & upcoming commitments"
              description="POs requiring confirmation, dispatch tracking, or date revision"
              action={
                <Link
                  href="/purchase-orders?attention=1"
                  className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                  <span className="text-label-md">
                    Critical/high ({criticalHigh.length})
                  </span>
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              }
            />
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead className="border-b border-outline-variant bg-surface-low">
                  <tr>
                    {["PO #", "Supplier", "Priority", "Commitment", "Pending"].map(
                      (heading) => (
                        <th
                          key={heading}
                          scope="col"
                          className={cn(
                            "px-3 py-2",
                            heading === "Pending" && "text-right",
                          )}
                        >
                          <span className="text-label-md text-muted-foreground">
                            {heading}
                          </span>
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {spotlight.map(({ row, pending, overdue }) => (
                    <tr key={row.id} className="hover:bg-surface-low">
                      <td
                        className={cn(
                          "px-3 py-3",
                          overdue && "border-l-2 border-danger",
                        )}
                      >
                        <div className="flex flex-col gap-0.5">
                          <Link
                            href={`/purchase-orders/${row.id}`}
                            className="font-mono text-mono-sm text-primary tabular-nums hover:underline"
                          >
                            {row.po_number}
                          </Link>
                          <span className="text-label-sm text-muted-foreground">
                            {row.purchase_order_items?.[0]?.material ??
                              PO_STATUS_LABELS[row.status as PoStatus]}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-title-md text-foreground">
                        {row.suppliers?.name ?? "—"}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge
                          label={row.priority}
                          tone={priorityTone(row.priority)}
                        />
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-col gap-0.5">
                          <span
                            className={cn(
                              "text-body-sm tabular-nums",
                              overdue ? "text-danger" : "text-foreground",
                            )}
                          >
                            {formatDate(row.current_committed_delivery_date)}
                          </span>
                          {overdue ? (
                            <span className="text-label-sm text-danger">
                              Overdue
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right text-body-sm tabular-nums">
                        {pending}
                        {row.purchase_order_items?.[0]?.uom
                          ? ` ${row.purchase_order_items[0].uom}`
                          : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {spotlight.length === 0 ? (
                <EmptyState
                  title="No open purchase orders yet"
                  description={`Welcome, ${workspace.profile.full_name}. Add a supplier, then create your first PO.`}
                  action={
                    <Link
                      href="/purchase-orders/new"
                      className={cn(buttonVariants())}
                    >
                      New purchase order
                    </Link>
                  }
                />
              ) : null}
            </div>
          </Panel>
        </div>

        <div className="flex flex-col gap-4 xl:col-span-5">
          <Panel>
            <PanelHeader
              title="Today's follow-up queue"
              description={`Open tasks for ${formatDate(start)} – overdue first`}
              action={
                <Link
                  href="/follow-ups"
                  className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                  <span className="text-label-md">Open queue</span>
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              }
            />
            {queueFollowUps.length === 0 ? (
              <EmptyState
                title="No follow-ups due"
                description="Schedule a call or confirmation against an open PO."
                action={
                  <Link
                    href="/follow-ups/new"
                    className={cn(buttonVariants({ variant: "outline" }))}
                  >
                    Add follow-up
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-outline-variant">
                {queueFollowUps.map((task) => {
                  const bucket = classifyFollowUp(
                    task.follow_up_at,
                    task.status,
                    today,
                  );
                  return (
                    <li key={task.id}>
                      <Link
                        href={`/follow-ups/${task.id}`}
                        className="flex flex-col gap-1 px-4 py-3 hover:bg-surface-low"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-title-md text-foreground">
                            {task.suppliers?.name ?? "Supplier"}
                          </span>
                          <StatusBadge
                            label={bucket}
                            tone={bucket === "overdue" ? "danger" : "warning"}
                          />
                        </div>
                        <p className="text-body-sm text-muted-foreground">
                          {task.purpose}
                          {task.purchase_orders?.po_number
                            ? ` · ${task.purchase_orders.po_number}`
                            : ""}
                        </p>
                        <p className="text-label-sm text-muted-foreground tabular-nums">
                          {formatDateTime(task.follow_up_at)}
                        </p>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel>
            <PanelHeader
              title="Overdue by supplier"
              description="Drill into filtered overdue PO list"
              action={
                <Link
                  href="/purchase-orders?overdue=1"
                  className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                  <span className="text-label-md">View all</span>
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              }
            />
            {overdueSupplierRows.length === 0 ? (
              <div className="px-4 py-6 text-center text-body-sm text-muted-foreground">
                No overdue purchase orders.
              </div>
            ) : (
              <ul className="divide-y divide-outline-variant">
                {overdueSupplierRows.map((row) => (
                  <li
                    key={row.name}
                    className="flex items-center justify-between px-4 py-2.5"
                  >
                    <span className="text-body-sm text-foreground">
                      {row.name}
                    </span>
                    <span className="text-label-md text-danger tabular-nums">
                      {row.count}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel>
            <PanelHeader title="Quick links" />
            <div className="flex flex-col gap-1 p-2">
              {[
                { href: "/performance", label: "Supplier performance" },
                { href: "/api/export/overdue-pos", label: "Export overdue CSV" },
                { href: "/suppliers", label: "Supplier directory" },
                { href: "/search", label: "Global search" },
                { href: "/settings", label: "Company settings" },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded px-3 py-2 text-label-lg text-muted-foreground transition-colors hover:bg-surface-low hover:text-foreground"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </Panel>
        </div>
      </section>
    </div>
  );
}
