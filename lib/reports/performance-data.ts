import {
  formatDelayDays,
  formatPercent,
  periodBounds,
  resolveActualDeliveryDate,
  summarizePerformance,
  type PerformancePeriod,
  type PerformanceSummary,
  type PeriodBounds,
  type SupplierPerformanceMetrics,
} from "@/lib/domain/performance";
import { PO_STATUS_LABELS, type PoStatus } from "@/lib/domain/po-status";
import { poPendingQuantity } from "@/lib/domain/quantities";
import { isOverdue } from "@/lib/domain/overdue";
import type {
  CommitmentRevision,
  DeliveryUpdate,
  PurchaseOrder,
  PurchaseOrderItem,
  Supplier,
} from "@/lib/types/database";
import type { SupabaseClient } from "@supabase/supabase-js";

type PoWithRelations = PurchaseOrder & {
  suppliers: Pick<Supplier, "id" | "name"> | null;
  purchase_order_items: Pick<
    PurchaseOrderItem,
    "quantity_ordered" | "quantity_received"
  >[];
  delivery_updates: Pick<DeliveryUpdate, "receipt_date">[];
  commitment_revisions: Pick<CommitmentRevision, "id" | "created_at">[];
};

export type OrgPerformanceBundle = {
  bounds: PeriodBounds;
  orgSummary: PerformanceSummary;
  suppliers: SupplierPerformanceMetrics[];
  statusDistribution: { status: PoStatus; label: string; count: number }[];
  monthlyDeliveries: { month: string; delivered: number; onTime: number }[];
  otdBySupplier: { name: string; otd: number | null; n: number }[];
};

const OPEN_STATUSES = new Set<PoStatus>([
  "created",
  "awaiting_confirmation",
  "confirmed",
  "in_production",
  "dispatched",
  "partially_delivered",
]);

export async function loadPurchaseOrdersForPerformance(
  supabase: SupabaseClient,
  opts?: { supplierId?: string; limit?: number },
): Promise<PoWithRelations[]> {
  let query = supabase
    .from("purchase_orders")
    .select(
      "*, suppliers(id, name), purchase_order_items(quantity_ordered, quantity_received), delivery_updates(receipt_date), commitment_revisions(id, created_at)",
    )
    .order("po_date", { ascending: false })
    .limit(opts?.limit ?? 1000);

  if (opts?.supplierId) {
    query = query.eq("supplier_id", opts.supplierId);
  }

  const { data } = await query;
  return (data ?? []) as unknown as PoWithRelations[];
}

function toCompletedInput(po: PoWithRelations) {
  const actual = resolveActualDeliveryDate(
    (po.delivery_updates ?? []).map((d) => d.receipt_date),
    po.status === "delivered" ? po.updated_at : null,
  );

  return {
    originalCommittedDeliveryDate: po.original_committed_delivery_date,
    currentCommittedDeliveryDate: po.current_committed_delivery_date,
    actualDeliveryDate: actual ?? po.updated_at,
    completedAt: actual ?? undefined,
    cancelled: po.status === "cancelled",
    status: po.status,
    hasActual: Boolean(actual),
    po,
  };
}

export function buildOrgPerformance(
  rows: PoWithRelations[],
  period: PerformancePeriod,
  now: Date = new Date(),
): OrgPerformanceBundle {
  const bounds = periodBounds(period, now);
  const completedInputs = rows
    .map(toCompletedInput)
    .filter((item) => item.hasActual || item.status === "delivered")
    .map(({ hasActual: _h, po: _p, ...rest }) => rest);

  const orgSummary = summarizePerformance(completedInputs, bounds);

  const bySupplier = new Map<
    string,
    {
      name: string;
      orders: typeof completedInputs;
      revisionCount: number;
      pendingOrderCount: number;
    }
  >();

  for (const row of rows) {
    const supplierId = row.supplier_id;
    const name = row.suppliers?.name ?? "Unknown supplier";
    let bucket = bySupplier.get(supplierId);
    if (!bucket) {
      bucket = {
        name,
        orders: [],
        revisionCount: 0,
        pendingOrderCount: 0,
      };
      bySupplier.set(supplierId, bucket);
    }

    const completed = toCompletedInput(row);
    if (completed.hasActual || completed.status === "delivered") {
      const { hasActual: _h, po: _p, ...rest } = completed;
      bucket.orders.push(rest);
    }

    const revisions = row.commitment_revisions ?? [];
    if (!bounds.startDate || !bounds.endDate) {
      bucket.revisionCount += revisions.length;
    } else {
      bucket.revisionCount += revisions.filter((rev) => {
        const day = rev.created_at.slice(0, 10);
        return day >= bounds.startDate! && day < bounds.endDate!;
      }).length;
    }

    const pending = poPendingQuantity(
      (row.purchase_order_items ?? []).map((line) => ({
        orderedQuantity: Number(line.quantity_ordered),
        receivedQuantity: Number(line.quantity_received),
      })),
    );
    if (OPEN_STATUSES.has(row.status as PoStatus) && pending > 0) {
      bucket.pendingOrderCount += 1;
    }
  }

  const suppliers: SupplierPerformanceMetrics[] = [...bySupplier.entries()]
    .map(([supplierId, bucket]) => {
      const summary = summarizePerformance(bucket.orders, bounds);
      return {
        supplierId,
        supplierName: bucket.name,
        ...summary,
        revisionCount: bucket.revisionCount,
        pendingOrderCount: bucket.pendingOrderCount,
      };
    })
    .filter(
      (row) =>
        row.eligibleCompletedCount > 0 ||
        row.pendingOrderCount > 0 ||
        row.revisionCount > 0,
    )
    .sort((a, b) => {
      const aOtd = a.latestOnTimePercent ?? -1;
      const bOtd = b.latestOnTimePercent ?? -1;
      if (bOtd !== aOtd) return bOtd - aOtd;
      return a.supplierName.localeCompare(b.supplierName);
    });

  const statusCounts = new Map<PoStatus, number>();
  for (const row of rows) {
    const status = row.status as PoStatus;
    statusCounts.set(status, (statusCounts.get(status) ?? 0) + 1);
  }

  const statusDistribution = [...statusCounts.entries()]
    .map(([status, count]) => ({
      status,
      label: PO_STATUS_LABELS[status],
      count,
    }))
    .sort((a, b) => b.count - a.count);

  const monthMap = new Map<string, { delivered: number; onTime: number }>();
  for (const item of completedInputs) {
    if (item.status !== "delivered" || item.cancelled) continue;
    const actual = String(
      item.completedAt ?? item.actualDeliveryDate,
    ).slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(actual)) continue;
    let entry = monthMap.get(actual);
    if (!entry) {
      entry = { delivered: 0, onTime: 0 };
      monthMap.set(actual, entry);
    }
    entry.delivered += 1;
    const delay =
      new Date(`${String(item.actualDeliveryDate).slice(0, 10)}T12:00:00`).getTime() -
      new Date(
        `${String(item.currentCommittedDeliveryDate).slice(0, 10)}T12:00:00`,
      ).getTime();
    if (delay <= 0) entry.onTime += 1;
  }

  const monthlyDeliveries = [...monthMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([month, stats]) => ({ month, ...stats }));

  const otdBySupplier = suppliers
    .filter((s) => s.eligibleCompletedCount > 0)
    .slice(0, 8)
    .map((s) => ({
      name: s.supplierName,
      otd: s.latestOnTimePercent,
      n: s.eligibleCompletedCount,
    }));

  return {
    bounds,
    orgSummary,
    suppliers,
    statusDistribution,
    monthlyDeliveries,
    otdBySupplier,
  };
}

export function supplierMetricsFromRows(
  rows: PoWithRelations[],
  supplierId: string,
  supplierName: string,
  period: PerformancePeriod = "all",
  now: Date = new Date(),
): SupplierPerformanceMetrics {
  const bundle = buildOrgPerformance(rows, period, now);
  const found = bundle.suppliers.find((s) => s.supplierId === supplierId);
  if (found) return found;

  return {
    supplierId,
    supplierName,
    ...summarizePerformance([], periodBounds(period, now)),
    revisionCount: 0,
    pendingOrderCount: 0,
  };
}

export function performanceCsvRows(suppliers: SupplierPerformanceMetrics[]) {
  return suppliers.map((row) => [
    row.supplierName,
    row.eligibleCompletedCount,
    formatPercent(row.originalOnTimePercent, 1),
    formatPercent(row.latestOnTimePercent, 1),
    formatDelayDays(row.averageDelayDays),
    row.revisionCount,
    row.pendingOrderCount,
  ]);
}

export function countOverdue(rows: PoWithRelations[], today = new Date()) {
  return rows.filter((row) => {
    const pending = poPendingQuantity(
      (row.purchase_order_items ?? []).map((line) => ({
        orderedQuantity: Number(line.quantity_ordered),
        receivedQuantity: Number(line.quantity_received),
      })),
    );
    return isOverdue(
      {
        currentCommittedDeliveryDate: row.current_committed_delivery_date,
        pendingQuantity: pending,
        status: row.status as PoStatus,
      },
      today,
    );
  }).length;
}
