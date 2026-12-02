import Link from "next/link";

import {
  OtdBySupplierChart,
  MonthlyTrendChart,
} from "@/components/dashboard/dashboard-charts";
import { PageHeader } from "@/components/layout/page-header";
import { ExportLink, ExportMenu } from "@/components/shared/export-menu";
import {
  EmptyState,
  Panel,
  PanelHeader,
  TableScroll,
} from "@/components/shared/panel";
import { buttonVariants } from "@/components/ui/button";
import { requireWorkspace } from "@/lib/auth/workspace";
import {
  formatDelayDays,
  formatPercent,
  parsePerformancePeriod,
  type PerformancePeriod,
} from "@/lib/domain/performance";
import {
  buildOrgPerformance,
  loadPurchaseOrdersForPerformance,
} from "@/lib/reports/performance-data";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

const PERIODS: { id: PerformancePeriod; label: string }[] = [
  { id: "month", label: "This month" },
  { id: "quarter", label: "This quarter" },
  { id: "year", label: "This year" },
  { id: "all", label: "All time" },
];

export default async function PerformancePage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  await requireWorkspace();
  const params = await searchParams;
  const period = parsePerformancePeriod(params.period);
  const supabase = await createClient();
  const rows = await loadPurchaseOrdersForPerformance(supabase);
  const bundle = buildOrgPerformance(rows, period);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Supplier performance"
        description={`${bundle.bounds.label} — on-time delivery from completed POs (cancelled excluded).`}
        actions={
          <ExportLink
            href={`/api/export/supplier-performance?period=${period}`}
            label="Export performance CSV"
          />
        }
      />

      <div className="flex flex-wrap gap-2">
        {PERIODS.map((item) => (
          <Link
            key={item.id}
            href={`/performance?period=${item.id}`}
            className={cn(
              buttonVariants({
                variant: item.id === period ? "default" : "outline",
                size: "sm",
              }),
            )}
            aria-current={item.id === period ? "page" : undefined}
          >
            {item.label}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Org latest OTD",
            value: formatPercent(bundle.orgSummary.latestOnTimePercent),
            hint: `n=${bundle.orgSummary.eligibleCompletedCount}`,
          },
          {
            label: "Org original OTD",
            value: formatPercent(bundle.orgSummary.originalOnTimePercent),
            hint: `${bundle.orgSummary.originalOnTimeCount} on time`,
          },
          {
            label: "Avg delay (late only)",
            value: formatDelayDays(bundle.orgSummary.averageDelayDays),
            hint: `${bundle.orgSummary.lateCount} late deliveries`,
          },
          {
            label: "Suppliers scored",
            value: String(
              bundle.suppliers.filter((s) => s.eligibleCompletedCount > 0)
                .length,
            ),
            hint: `${bundle.suppliers.length} with activity`,
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-md border border-outline-variant bg-card px-4 py-3"
          >
            <p className="text-label-md text-muted-foreground">{kpi.label}</p>
            <p className="mt-1 text-headline-md text-foreground tabular-nums">
              {kpi.value}
            </p>
            <p className="mt-0.5 text-label-sm text-muted-foreground">
              {kpi.hint}
            </p>
          </div>
        ))}
      </div>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel>
          <PanelHeader
            title="OTD by supplier"
            description="Latest commitment on-time % — sample size shown as n"
          />
          <OtdBySupplierChart data={bundle.otdBySupplier} />
        </Panel>
        <Panel>
          <PanelHeader
            title="Monthly delivery trend"
            description="All-time monthly completed deliveries (not period-clipped)"
          />
          <MonthlyTrendChart data={bundle.monthlyDeliveries} />
        </Panel>
      </section>

      <Panel>
        <PanelHeader
          title="Supplier ranking"
          description="Original vs latest OTD, average delay, revisions, and open risk (PERF-07)"
        />
        <TableScroll>
          <table className="w-full min-w-[48rem] border-collapse text-left">
            <thead className="border-b border-outline-variant bg-surface-low">
              <tr>
                {[
                  "Supplier",
                  "Completed",
                  "Original OTD",
                  "Latest OTD",
                  "Avg delay",
                  "Revisions",
                  "Pending",
                ].map((heading) => (
                  <th key={heading} scope="col" className="px-3 py-2">
                    <span className="text-label-md text-muted-foreground">
                      {heading}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {bundle.suppliers.map((row) => (
                <tr key={row.supplierId} className="hover:bg-surface-low">
                  <td className="px-3 py-3">
                    <Link
                      href={`/suppliers/${row.supplierId}`}
                      className="text-title-md text-primary hover:underline"
                    >
                      {row.supplierName}
                    </Link>
                  </td>
                  <td className="px-3 py-3 text-body-sm tabular-nums">
                    {row.eligibleCompletedCount}
                  </td>
                  <td className="px-3 py-3 text-body-sm tabular-nums">
                    {formatPercent(row.originalOnTimePercent)}
                  </td>
                  <td className="px-3 py-3 text-body-sm tabular-nums">
                    {formatPercent(row.latestOnTimePercent)}
                  </td>
                  <td className="px-3 py-3 text-body-sm tabular-nums">
                    {formatDelayDays(row.averageDelayDays)}
                  </td>
                  <td className="px-3 py-3 text-body-sm tabular-nums">
                    {row.revisionCount}
                  </td>
                  <td className="px-3 py-3 text-body-sm tabular-nums">
                    {row.pendingOrderCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
          {bundle.suppliers.length === 0 ? (
            <EmptyState
              title="No performance data yet"
              description="Complete deliveries with receipt dates to score suppliers. Cancelled POs never enter OTD."
              action={
                <Link
                  href="/purchase-orders"
                  className={cn(buttonVariants({ variant: "outline" }))}
                >
                  Open purchase orders
                </Link>
              }
            />
          ) : null}
      </Panel>

      <ExportMenu period={period} />
    </div>
  );
}
