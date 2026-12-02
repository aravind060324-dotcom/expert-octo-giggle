import Link from "next/link";
import { Plus } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { ExportLink } from "@/components/shared/export-menu";
import { EmptyState, Panel, TableScroll } from "@/components/shared/panel";
import {
  StatusBadge,
  poStatusTone,
  priorityTone,
} from "@/components/shared/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireWorkspace } from "@/lib/auth/workspace";
import { isOverdue } from "@/lib/domain/overdue";
import { istCalendarDate } from "@/lib/domain/performance";
import { PO_STATUS_LABELS, type PoStatus } from "@/lib/domain/po-status";
import { poPendingQuantity } from "@/lib/domain/quantities";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { PurchaseOrder, PurchaseOrderItem, Supplier } from "@/lib/types/database";
import { cn } from "@/lib/utils";

type PoRow = PurchaseOrder & {
  suppliers: Pick<Supplier, "name"> | null;
  purchase_order_items: Pick<
    PurchaseOrderItem,
    "quantity_ordered" | "quantity_received" | "uom" | "material"
  >[];
};

const OPEN_STATUSES = new Set([
  "created",
  "awaiting_confirmation",
  "confirmed",
  "in_production",
  "dispatched",
  "partially_delivered",
]);

function daysUntil(dateStr: string, today: Date): number {
  const target = new Date(`${dateStr}T12:00:00+05:30`);
  const start = new Date(today);
  start.setHours(12, 0, 0, 0);
  return Math.ceil((target.getTime() - start.getTime()) / 86_400_000);
}

export default async function PurchaseOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    supplierId?: string;
    priority?: string;
    ownerId?: string;
    from?: string;
    to?: string;
    overdue?: string;
    due?: string;
    attention?: string;
  }>;
}) {
  const workspace = await requireWorkspace();
  const params = await searchParams;
  const supabase = await createClient();
  const today = istCalendarDate();

  const [{ data: supplierRows }, { data: profileRows }] = await Promise.all([
    supabase.from("suppliers").select("id, name").order("name"),
    supabase
      .from("profiles")
      .select("id, full_name")
      .eq("organization_id", workspace.organization.id)
      .order("full_name"),
  ]);

  let query = supabase
    .from("purchase_orders")
    .select(
      "*, suppliers(name), purchase_order_items(quantity_ordered, quantity_received, uom, material)",
    )
    .order("po_date", { ascending: false })
    .limit(200);

  if (params.status) query = query.eq("status", params.status);
  if (params.supplierId) query = query.eq("supplier_id", params.supplierId);
  if (params.priority) query = query.eq("priority", params.priority);
  if (params.ownerId) query = query.eq("owner_id", params.ownerId);
  if (params.from) query = query.gte("po_date", params.from);
  if (params.to) query = query.lte("po_date", params.to);

  const { data } = await query;
  const rows = (data ?? []) as unknown as PoRow[];

  const filtered = rows.filter((row) => {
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

    if (params.overdue === "1" && !overdue) return false;

    if (params.attention === "1") {
      if (!OPEN_STATUSES.has(row.status)) return false;
      if (row.priority !== "critical" && row.priority !== "high") return false;
    }

    if (params.due === "week") {
      if (!OPEN_STATUSES.has(row.status) || overdue) return false;
      const days = daysUntil(row.current_committed_delivery_date, today);
      if (days < 0 || days > 7) return false;
    }

    return true;
  });

  const exportHref =
    params.overdue === "1"
      ? "/api/export/overdue-pos"
      : params.due === "week"
        ? "/api/export/upcoming-deliveries"
        : "/api/export/open-pos";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Purchase orders"
        description="Track commitments, deliveries, and overdue risk."
        actions={
          <div className="flex flex-wrap gap-2">
            <ExportLink href={exportHref} />
            <Link href="/purchase-orders/new" className={cn(buttonVariants())}>
              <Plus className="size-4" aria-hidden />
              New purchase order
            </Link>
          </div>
        }
      />

      <form
        method="get"
        className="grid gap-3 rounded-md border border-outline-variant bg-card p-4 md:grid-cols-6"
      >
        <select
          name="status"
          defaultValue={params.status ?? ""}
          className="h-9 rounded border border-outline-variant bg-card px-3 text-body-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
        >
          <option value="">All statuses</option>
          {Object.entries(PO_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          name="supplierId"
          defaultValue={params.supplierId ?? ""}
          className="h-9 rounded border border-outline-variant bg-card px-3 text-body-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
        >
          <option value="">All suppliers</option>
          {(supplierRows ?? []).map((supplier) => (
            <option key={supplier.id} value={supplier.id}>
              {supplier.name}
            </option>
          ))}
        </select>
        <select
          name="priority"
          defaultValue={params.priority ?? ""}
          className="h-9 rounded border border-outline-variant bg-card px-3 text-body-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
        >
          <option value="">All priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </select>
        <select
          name="ownerId"
          defaultValue={params.ownerId ?? ""}
          className="h-9 rounded border border-outline-variant bg-card px-3 text-body-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
        >
          <option value="">All owners</option>
          {(profileRows ?? []).map((profile) => (
            <option key={profile.id} value={profile.id}>
              {profile.full_name}
            </option>
          ))}
        </select>
        <Input name="from" type="date" defaultValue={params.from ?? ""} />
        <Input name="to" type="date" defaultValue={params.to ?? ""} />
        <label className="flex items-center gap-2 text-body-sm">
          <input
            type="checkbox"
            name="overdue"
            value="1"
            defaultChecked={params.overdue === "1"}
            className="size-4 rounded border-outline-variant text-primary focus:ring-primary"
          />
          Overdue only
        </label>
        <label className="flex items-center gap-2 text-body-sm">
          <input
            type="checkbox"
            name="due"
            value="week"
            defaultChecked={params.due === "week"}
            className="size-4 rounded border-outline-variant text-primary focus:ring-primary"
          />
          Due this week
        </label>
        <label className="flex items-center gap-2 text-body-sm">
          <input
            type="checkbox"
            name="attention"
            value="1"
            defaultChecked={params.attention === "1"}
            className="size-4 rounded border-outline-variant text-primary focus:ring-primary"
          />
          Critical / high
        </label>
        <button
          type="submit"
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          Filter
        </button>
      </form>

      <Panel>
        <TableScroll>
          <table className="w-full min-w-[48rem] border-collapse text-left">
            <thead className="border-b border-outline-variant bg-surface-low">
              <tr>
                {["PO #", "Supplier", "Priority", "Commitment", "Status", "Pending"].map(
                  (heading) => (
                    <th key={heading} scope="col" className="px-3 py-2">
                      <span className="text-label-md text-muted-foreground">
                        {heading}
                      </span>
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {filtered.map((row) => {
                const pending = poPendingQuantity(
                  (row.purchase_order_items ?? []).map((line) => ({
                    orderedQuantity: Number(line.quantity_ordered),
                    receivedQuantity: Number(line.quantity_received),
                  })),
                );
                const overdue = isOverdue({
                  currentCommittedDeliveryDate:
                    row.current_committed_delivery_date,
                  pendingQuantity: pending,
                  status: row.status as PoStatus,
                });
                const material =
                  row.purchase_order_items?.[0]?.material ?? null;
                const uom = row.purchase_order_items?.[0]?.uom ?? "";

                return (
                  <tr
                    key={row.id}
                    className="transition-colors hover:bg-surface-low"
                  >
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
                        {material ? (
                          <span className="text-label-sm text-muted-foreground">
                            {material}
                          </span>
                        ) : null}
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
                    <td className="px-3 py-3">
                      <StatusBadge
                        label={PO_STATUS_LABELS[row.status as PoStatus]}
                        tone={poStatusTone(row.status)}
                      />
                    </td>
                    <td className="px-3 py-3 text-right text-body-sm text-foreground tabular-nums">
                      {pending}
                      {uom ? ` ${uom}` : ""}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableScroll>
          {filtered.length === 0 ? (
            <EmptyState
              title="No purchase orders match these filters"
              description="Create a multi-line PO to track commitments and deliveries."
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
      </Panel>
    </div>
  );
}
