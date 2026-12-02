import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState, Panel, PanelHeader, TableScroll } from "@/components/shared/panel";
import { buttonVariants } from "@/components/ui/button";
import { requireWorkspace } from "@/lib/auth/workspace";
import { formatPercent, periodBounds } from "@/lib/domain/performance";
import { formatDate } from "@/lib/format";
import {
  buildOrgPerformance,
  loadPurchaseOrdersForPerformance,
} from "@/lib/reports/performance-data";
import { createClient } from "@/lib/supabase/server";
import type { SavedView } from "@/lib/types/database";
import { cn } from "@/lib/utils";
import { saveViewAction } from "@/lib/actions/saved-views";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string; compare?: string }>;
}) {
  const workspace = await requireWorkspace();
  const params = await searchParams;
  const period = params.period === "quarter" || params.period === "year" || params.period === "month"
    ? params.period
    : "month";
  const compare = params.compare === "1";

  const supabase = await createClient();
  const rows = await loadPurchaseOrdersForPerformance(supabase);
  const current = buildOrgPerformance(rows, period);
  const previousPeriod =
    period === "month" ? "quarter" : period === "quarter" ? "year" : "all";
  const previous = compare
    ? buildOrgPerformance(rows, previousPeriod === "all" ? "year" : previousPeriod)
    : null;

  const { data: views } = await supabase
    .from("saved_views")
    .select("*")
    .eq("organization_id", workspace.organization.id)
    .order("updated_at", { ascending: false })
    .limit(20);

  const bounds = periodBounds(period);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Advanced reports"
        description="Period comparisons, shared views, and drill-through into operational lists."
        actions={
          <div className="flex flex-wrap gap-2">
            {(["month", "quarter", "year"] as const).map((value) => (
              <Link
                key={value}
                href={`/reports?period=${value}${compare ? "&compare=1" : ""}`}
                className={cn(
                  buttonVariants({
                    variant: period === value ? "default" : "outline",
                    size: "sm",
                  }),
                )}
              >
                {value}
              </Link>
            ))}
            <Link
              href={`/reports?period=${period}${compare ? "" : "&compare=1"}`}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              {compare ? "Hide comparison" : "Compare periods"}
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Panel>
          <div className="space-y-1 p-4">
            <p className="text-label-md text-muted-foreground">
              Original OTD · {bounds.label}
            </p>
            <p className="text-headline-md tabular-nums">
              {formatPercent(current.orgSummary.originalOnTimePercent)}
            </p>
            <p className="text-label-sm text-muted-foreground">
              n={current.orgSummary.eligibleCompletedCount}
            </p>
          </div>
        </Panel>
        <Panel>
          <div className="space-y-1 p-4">
            <p className="text-label-md text-muted-foreground">
              Latest OTD · {bounds.label}
            </p>
            <p className="text-headline-md tabular-nums">
              {formatPercent(current.orgSummary.latestOnTimePercent)}
            </p>
          </div>
        </Panel>
        <Panel>
          <div className="space-y-1 p-4">
            <p className="text-label-md text-muted-foreground">Avg delay (days)</p>
            <p className="text-headline-md tabular-nums">
              {current.orgSummary.averageDelayDays ?? "—"}
            </p>
          </div>
        </Panel>
      </div>

      {compare && previous ? (
        <Panel>
          <PanelHeader
            title="Comparison"
            description={`Current ${period} vs ${previousPeriod}`}
          />
          <TableScroll>
            <table className="w-full min-w-[36rem] border-collapse text-left">
              <thead className="border-b border-outline-variant bg-surface-low">
                <tr>
                  {["Metric", "Current", "Comparison"].map((h) => (
                    <th key={h} className="px-3 py-2 text-label-md text-muted-foreground">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                <tr>
                  <td className="px-3 py-3">Original OTD</td>
                  <td className="px-3 py-3 tabular-nums">
                    {formatPercent(current.orgSummary.originalOnTimePercent)}
                  </td>
                  <td className="px-3 py-3 tabular-nums">
                    {formatPercent(previous.orgSummary.originalOnTimePercent)}
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-3">Latest OTD</td>
                  <td className="px-3 py-3 tabular-nums">
                    {formatPercent(current.orgSummary.latestOnTimePercent)}
                  </td>
                  <td className="px-3 py-3 tabular-nums">
                    {formatPercent(previous.orgSummary.latestOnTimePercent)}
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-3">Completed (n)</td>
                  <td className="px-3 py-3 tabular-nums">
                    {current.orgSummary.eligibleCompletedCount}
                  </td>
                  <td className="px-3 py-3 tabular-nums">
                    {previous.orgSummary.eligibleCompletedCount}
                  </td>
                </tr>
              </tbody>
            </table>
          </TableScroll>
        </Panel>
      ) : null}

      <Panel>
        <PanelHeader
          title="Top suppliers this period"
          description="Ranked by latest OTD with sample size"
          action={
            <Link href="/performance" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
              Full performance
            </Link>
          }
        />
        {current.suppliers.length === 0 ? (
          <EmptyState title="No completed deliveries in this period" />
        ) : (
          <TableScroll>
            <table className="w-full min-w-[40rem] border-collapse text-left">
              <thead className="border-b border-outline-variant bg-surface-low">
                <tr>
                  {["Supplier", "Latest OTD", "Original OTD", "n", "Pending POs"].map(
                    (h) => (
                      <th
                        key={h}
                        className="px-3 py-2 text-label-md text-muted-foreground"
                      >
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {current.suppliers.slice(0, 10).map((row) => (
                  <tr key={row.supplierId}>
                    <td className="px-3 py-3">
                      <Link
                        href={`/suppliers/${row.supplierId}`}
                        className="text-primary hover:underline"
                      >
                        {row.supplierName}
                      </Link>
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      {formatPercent(row.latestOnTimePercent)}
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      {formatPercent(row.originalOnTimePercent)}
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      {row.eligibleCompletedCount}
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      {row.pendingOrderCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        )}
      </Panel>

      <Panel>
        <PanelHeader
          title="Saved views"
          description="Persist list filters for yourself or share with the org"
        />
        <div className="space-y-4 p-4">
          <form action={saveViewAction} className="grid gap-2 md:grid-cols-4">
            <input
              name="name"
              placeholder="View name"
              required
              className="h-9 rounded border border-outline-variant bg-card px-3 text-body-sm"
            />
            <select
              name="entityType"
              className="h-9 rounded border border-outline-variant bg-card px-3 text-body-sm"
              defaultValue="purchase_orders"
            >
              <option value="purchase_orders">Purchase orders</option>
              <option value="follow_ups">Follow-ups</option>
              <option value="suppliers">Suppliers</option>
              <option value="performance">Performance</option>
            </select>
            <input
              name="filtersJson"
              defaultValue={JSON.stringify({ period, overdue: "1" })}
              className="h-9 rounded border border-outline-variant bg-card px-3 font-mono text-label-sm"
            />
            <label className="flex items-center gap-2 text-body-sm">
              <input type="checkbox" name="isShared" className="size-4" />
              Share with org
              <button
                type="submit"
                className={cn(buttonVariants({ size: "sm" }), "ml-auto")}
              >
                Save
              </button>
            </label>
          </form>

          {(views as SavedView[] | null)?.length ? (
            <ul className="divide-y divide-outline-variant rounded border border-outline-variant">
              {(views as SavedView[]).map((view) => (
                <li
                  key={view.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                >
                  <div>
                    <p className="text-title-md">{view.name}</p>
                    <p className="text-label-sm text-muted-foreground">
                      {view.entity_type}
                      {view.is_shared ? " · shared" : " · private"} ·{" "}
                      {formatDate(view.updated_at)}
                    </p>
                  </div>
                  <Link
                    href={
                      view.entity_type === "purchase_orders"
                        ? `/purchase-orders?${new URLSearchParams(
                            Object.entries(view.filters).map(([k, v]) => [
                              k,
                              String(v ?? ""),
                            ]),
                          ).toString()}`
                        : view.entity_type === "performance"
                          ? `/performance?period=${String(view.filters.period ?? "all")}`
                          : `/${view.entity_type}`
                    }
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                  >
                    Open
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No saved views yet" />
          )}
        </div>
      </Panel>
    </div>
  );
}
