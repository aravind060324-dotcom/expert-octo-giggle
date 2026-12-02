import Link from "next/link";
import { notFound } from "next/navigation";

import { FollowUpHistory } from "@/components/follow-ups/follow-up-history";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState, Panel, PanelHeader } from "@/components/shared/panel";
import { StatusBadge, poStatusTone } from "@/components/shared/status-badge";
import { DeactivateSupplierButton } from "@/components/suppliers/deactivate-supplier-button";
import { buttonVariants } from "@/components/ui/button";
import { requireWorkspace } from "@/lib/auth/workspace";
import {
  formatDelayDays,
  formatPercent,
} from "@/lib/domain/performance";
import { PO_STATUS_LABELS, type PoStatus } from "@/lib/domain/po-status";
import { formatDate } from "@/lib/format";
import {
  loadPurchaseOrdersForPerformance,
  supplierMetricsFromRows,
} from "@/lib/reports/performance-data";
import { createClient } from "@/lib/supabase/server";
import type {
  FollowUpTask,
  Profile,
  PurchaseOrder,
  Supplier,
} from "@/lib/types/database";
import { cn } from "@/lib/utils";

function MetaCell({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-label-md text-muted-foreground">{label}</p>
      <div className="text-body-sm text-foreground">{children}</div>
    </div>
  );
}

export default async function SupplierDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireWorkspace();
  const { id } = await params;
  const supabase = await createClient();

  const { data: supplier } = await supabase
    .from("suppliers")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!supplier) {
    notFound();
  }

  const typed = supplier as Supplier;

  const [{ data: orders }, { data: followUps }, performanceRows] =
    await Promise.all([
      supabase
        .from("purchase_orders")
        .select("*")
        .eq("supplier_id", id)
        .order("po_date", { ascending: false })
        .limit(25),
      supabase
        .from("follow_up_tasks")
        .select(
          "*, assignee:profiles!follow_up_tasks_assigned_to_fkey(full_name), purchase_orders(po_number)",
        )
        .eq("supplier_id", id)
        .order("follow_up_at", { ascending: false })
        .limit(25),
      loadPurchaseOrdersForPerformance(supabase, { supplierId: id }),
    ]);

  const pos = (orders ?? []) as PurchaseOrder[];
  const history = (followUps ?? []) as (FollowUpTask & {
    assignee?: Pick<Profile, "full_name"> | null;
    purchase_orders?: { po_number: string } | null;
  })[];
  const metrics = supplierMetricsFromRows(
    performanceRows,
    typed.id,
    typed.name,
    "all",
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={typed.name}
        description={typed.category ?? "Supplier detail"}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/suppliers/${typed.id}/edit`}
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              Edit
            </Link>
            <Link
              href={`/purchase-orders/new?supplierId=${typed.id}`}
              className={cn(buttonVariants())}
            >
              New purchase order
            </Link>
          </div>
        }
      />

      <Panel>
        <div className="grid gap-4 p-4 md:grid-cols-2">
          <MetaCell label="Status">
            <StatusBadge
              label={typed.status}
              tone={typed.status === "active" ? "success" : "neutral"}
            />
          </MetaCell>
          <MetaCell label="Contact">
            {[typed.contact_name, typed.email, typed.phone]
              .filter(Boolean)
              .join(" · ") || "—"}
          </MetaCell>
          <MetaCell label="Payment terms">
            {typed.payment_terms ?? "—"}
          </MetaCell>
          <MetaCell label="Address">{typed.address ?? "—"}</MetaCell>
          {typed.notes ? (
            <div className="md:col-span-2">
              <MetaCell label="Notes">{typed.notes}</MetaCell>
            </div>
          ) : null}
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="Linked purchase orders" />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead className="border-b border-outline-variant bg-surface-low">
              <tr>
                {["PO #", "Date", "Commitment", "Status"].map((heading) => (
                  <th key={heading} scope="col" className="px-3 py-2">
                    <span className="text-label-md text-muted-foreground">
                      {heading}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {pos.map((po) => (
                <tr key={po.id} className="hover:bg-surface-low">
                  <td className="px-3 py-3">
                    <Link
                      href={`/purchase-orders/${po.id}`}
                      className="font-mono text-mono-sm text-primary tabular-nums hover:underline"
                    >
                      {po.po_number}
                    </Link>
                  </td>
                  <td className="px-3 py-3 text-body-sm text-muted-foreground tabular-nums">
                    {formatDate(po.po_date)}
                  </td>
                  <td className="px-3 py-3 text-body-sm text-muted-foreground tabular-nums">
                    {formatDate(po.current_committed_delivery_date)}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge
                      label={PO_STATUS_LABELS[po.status as PoStatus]}
                      tone={poStatusTone(po.status)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {pos.length === 0 ? (
            <EmptyState
              title="No purchase orders linked yet"
              description="Create a PO for this supplier to track commitments."
              action={
                <Link
                  href={`/purchase-orders/new?supplierId=${typed.id}`}
                  className={cn(buttonVariants())}
                >
                  New purchase order
                </Link>
              }
            />
          ) : null}
        </div>
      </Panel>

      <FollowUpHistory
        tasks={history}
        title="Follow-up history"
        description="Calls and outcomes for this supplier"
        createHref={`/follow-ups/new?supplierId=${typed.id}`}
      />

      <Panel>
        <PanelHeader
          title="Supplier performance"
          description="Evidence-based OTD from completed deliveries (cancelled excluded)"
          action={
            <Link
              href="/performance"
              className="text-label-md text-primary hover:underline"
            >
              Full report
            </Link>
          }
        />
        <div className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 xl:grid-cols-5">
          {[
            {
              label: "Latest OTD",
              value: formatPercent(metrics.latestOnTimePercent),
              hint: `n=${metrics.eligibleCompletedCount}`,
            },
            {
              label: "Original OTD",
              value: formatPercent(metrics.originalOnTimePercent),
              hint: null,
            },
            {
              label: "Avg delay",
              value: formatDelayDays(metrics.averageDelayDays),
              hint: "days (late only)",
            },
            {
              label: "Revisions",
              value: String(metrics.revisionCount),
              hint: null,
            },
            {
              label: "Pending orders",
              value: String(metrics.pendingOrderCount),
              hint: "open with qty left",
            },
          ].map((kpi) => (
            <div key={kpi.label} className="flex flex-col gap-1">
              <p className="text-label-md text-muted-foreground">{kpi.label}</p>
              <p className="text-headline-md text-foreground tabular-nums">
                {kpi.value}
              </p>
              {kpi.hint ? (
                <p className="text-label-sm text-muted-foreground">{kpi.hint}</p>
              ) : null}
            </div>
          ))}
        </div>
      </Panel>

      {typed.status === "active" ? (
        <DeactivateSupplierButton supplierId={typed.id} />
      ) : null}
    </div>
  );
}
