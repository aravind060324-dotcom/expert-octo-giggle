import type { SupabaseClient } from "@supabase/supabase-js";

import {
  analyzeSupplierDelayPatterns,
  type CompletedDeliverySample,
} from "@/lib/ai/patterns";
import { buildFollowUpRecommendations } from "@/lib/ai/recommendations";
import {
  rankPurchaseOrderRisks,
  rollupSupplierRisk,
  type PoRiskInput,
  type PoRiskScore,
} from "@/lib/ai/risk";
import { istCalendarDate, resolveActualDeliveryDate } from "@/lib/domain/performance";
import type { PoStatus } from "@/lib/domain/po-status";
import { poPendingQuantity } from "@/lib/domain/quantities";
import {
  buildOrgPerformance,
  loadPurchaseOrdersForPerformance,
} from "@/lib/reports/performance-data";
import { classifyFollowUp } from "@/lib/domain/follow-up";

export type InsightsBundle = {
  rankedRisks: PoRiskScore[];
  supplierRisks: ReturnType<typeof rollupSupplierRisk>;
  productionImpact: PoRiskScore[];
  patterns: ReturnType<typeof analyzeSupplierDelayPatterns>;
  recommendations: ReturnType<typeof buildFollowUpRecommendations>;
  followUpsToday: number;
  followUpsOverdue: number;
  overduePos: Array<{
    poNumber: string;
    supplierName: string;
    commitment: string;
  }>;
};

export async function loadInsightsBundle(
  supabase: SupabaseClient,
  opts?: {
    defaultAssigneeId?: string | null;
  },
): Promise<InsightsBundle> {
  const today = istCalendarDate();
  const rows = await loadPurchaseOrdersForPerformance(supabase, { limit: 1000 });
  const performance = buildOrgPerformance(rows, "all", today);

  const otdBySupplier = new Map(
    performance.suppliers.map((s) => [s.supplierId, s.latestOnTimePercent]),
  );

  const openRows = rows.filter(
    (po) => po.status !== "delivered" && po.status !== "cancelled",
  );

  const riskInputs: PoRiskInput[] = openRows.map((po) => {
    const pending = poPendingQuantity(
      (po.purchase_order_items ?? []).map((line) => ({
        orderedQuantity: Number(line.quantity_ordered),
        receivedQuantity: Number(line.quantity_received),
      })),
    );
    const materials = (po.purchase_order_items ?? [])
      .map((line) => (line as { material?: string }).material)
      .filter(Boolean)
      .slice(0, 3)
      .join(", ");

    return {
      id: po.id,
      poNumber: po.po_number,
      supplierId: po.supplier_id,
      supplierName: po.suppliers?.name ?? "Supplier",
      status: po.status as PoStatus,
      priority: po.priority,
      currentCommittedDeliveryDate: po.current_committed_delivery_date,
      pendingQuantity: pending,
      revisionCount: po.commitment_revisions?.length ?? 0,
      supplierLatestOtdPercent: otdBySupplier.get(po.supplier_id) ?? null,
      materialSummary: materials || null,
    };
  });

  // materials may not be in the select — reload line materials if needed
  // purchase_order_items in loadPurchaseOrdersForPerformance only has qty fields.
  // Enrich material from a light query when missing.
  const needsMaterials = riskInputs.some((r) => !r.materialSummary);
  if (needsMaterials && openRows.length > 0) {
    const { data: lines } = await supabase
      .from("purchase_order_items")
      .select("purchase_order_id, material")
      .in(
        "purchase_order_id",
        openRows.map((p) => p.id),
      )
      .limit(3000);
    const byPo = new Map<string, string[]>();
    for (const line of lines ?? []) {
      const list = byPo.get(line.purchase_order_id) ?? [];
      if (line.material) list.push(line.material);
      byPo.set(line.purchase_order_id, list);
    }
    for (const input of riskInputs) {
      if (!input.materialSummary) {
        input.materialSummary =
          (byPo.get(input.id) ?? []).slice(0, 3).join(", ") || null;
      }
    }
  }

  const rankedRisks = rankPurchaseOrderRisks(riskInputs, today);
  const supplierRisks = rollupSupplierRisk(rankedRisks);
  const productionImpact = rankedRisks.filter((r) => r.productionImpact);

  const samples: CompletedDeliverySample[] = rows
    .filter((po) => po.status === "delivered")
    .map((po) => {
      const actual =
        resolveActualDeliveryDate(
          (po.delivery_updates ?? []).map((d) => d.receipt_date),
          po.updated_at,
        ) ?? po.updated_at;
      return {
        supplierId: po.supplier_id,
        supplierName: po.suppliers?.name ?? "Supplier",
        poNumber: po.po_number,
        originalCommittedDeliveryDate: po.original_committed_delivery_date,
        currentCommittedDeliveryDate: po.current_committed_delivery_date,
        actualDeliveryDate: actual,
        revisionCount: po.commitment_revisions?.length ?? 0,
        priority: po.priority,
      };
    });

  const patterns = analyzeSupplierDelayPatterns(samples);

  const ownerByPoId = new Map(
    openRows.map((po) => [po.id, po.owner_id as string | null]),
  );
  const recommendations = buildFollowUpRecommendations(rankedRisks, {
    ownerByPoId,
    defaultAssigneeId: opts?.defaultAssigneeId ?? null,
    today,
  });

  const { data: followUps } = await supabase
    .from("follow_up_tasks")
    .select("id, follow_up_at, status")
    .eq("status", "open")
    .limit(500);

  let followUpsToday = 0;
  let followUpsOverdue = 0;
  for (const task of followUps ?? []) {
    const bucket = classifyFollowUp(task.follow_up_at, "open");
    if (bucket === "today") followUpsToday += 1;
    if (bucket === "overdue") followUpsOverdue += 1;
  }

  const overduePos = rankedRisks
    .filter((r) => r.overdue)
    .map((r) => ({
      poNumber: r.poNumber,
      supplierName: r.supplierName,
      commitment:
        openRows.find((p) => p.id === r.poId)?.current_committed_delivery_date ??
        "",
    }));

  return {
    rankedRisks,
    supplierRisks,
    productionImpact,
    patterns,
    recommendations,
    followUpsToday,
    followUpsOverdue,
    overduePos,
  };
}
