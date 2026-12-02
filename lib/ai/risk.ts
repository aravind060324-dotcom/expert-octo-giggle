/**
 * Deterministic delay-risk scoring (Phase 3).
 * Uses overdue state, commitment proximity, priority, revisions, supplier OTD.
 * Never auto-changes commitments — scores are advisory only.
 */

import { isOverdue } from "@/lib/domain/overdue";
import { istCalendarDate } from "@/lib/domain/performance";
import type { PoStatus } from "@/lib/domain/po-status";

export type RiskBand = "low" | "medium" | "high" | "critical";

export type PoRiskInput = {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  status: PoStatus;
  priority: "low" | "medium" | "high" | "critical";
  currentCommittedDeliveryDate: string;
  pendingQuantity: number;
  revisionCount: number;
  /** Supplier latest OTD % 0–100, or null if unknown */
  supplierLatestOtdPercent: number | null;
  materialSummary?: string | null;
};

export type PoRiskScore = {
  poId: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  score: number; // 0–100
  band: RiskBand;
  reasons: string[];
  daysUntilCommitment: number;
  overdue: boolean;
  productionImpact: boolean;
  materialSummary: string | null;
};

function daysUntil(commitmentDate: string, today: Date): number {
  const target = new Date(`${commitmentDate}T12:00:00+05:30`);
  const start = new Date(today);
  start.setHours(12, 0, 0, 0);
  return Math.ceil((target.getTime() - start.getTime()) / 86_400_000);
}

export function riskBand(score: number): RiskBand {
  if (score >= 75) return "critical";
  if (score >= 55) return "high";
  if (score >= 30) return "medium";
  return "low";
}

export function scorePurchaseOrderRisk(
  po: PoRiskInput,
  today: Date = istCalendarDate(),
): PoRiskScore {
  const reasons: string[] = [];
  let score = 0;

  const overdue = isOverdue(
    {
      currentCommittedDeliveryDate: po.currentCommittedDeliveryDate,
      pendingQuantity: po.pendingQuantity,
      status: po.status,
    },
    today,
  );
  const days = daysUntil(po.currentCommittedDeliveryDate, today);

  if (overdue) {
    score += 40;
    reasons.push("Past current commitment with pending quantity");
  } else if (days <= 2 && po.pendingQuantity > 0) {
    score += 28;
    reasons.push(`Commitment in ${days} day(s)`);
  } else if (days <= 5 && po.pendingQuantity > 0) {
    score += 18;
    reasons.push(`Commitment in ${days} day(s)`);
  } else if (days <= 7 && po.pendingQuantity > 0) {
    score += 10;
    reasons.push(`Commitment approaching (${days} days)`);
  }

  if (po.priority === "critical") {
    score += 20;
    reasons.push("Critical priority");
  } else if (po.priority === "high") {
    score += 12;
    reasons.push("High priority");
  }

  if (
    po.status === "created" ||
    po.status === "awaiting_confirmation"
  ) {
    score += 12;
    reasons.push("Not yet confirmed");
  } else if (po.status === "partially_delivered") {
    score += 8;
    reasons.push("Partial delivery outstanding");
  }

  if (po.revisionCount >= 3) {
    score += 12;
    reasons.push(`${po.revisionCount} commitment revisions`);
  } else if (po.revisionCount >= 1) {
    score += 6;
    reasons.push(`${po.revisionCount} commitment revision(s)`);
  }

  if (
    po.supplierLatestOtdPercent !== null &&
    po.supplierLatestOtdPercent < 70
  ) {
    score += 15;
    reasons.push(
      `Supplier latest OTD ${po.supplierLatestOtdPercent.toFixed(0)}%`,
    );
  } else if (
    po.supplierLatestOtdPercent !== null &&
    po.supplierLatestOtdPercent < 85
  ) {
    score += 8;
    reasons.push(
      `Supplier latest OTD ${po.supplierLatestOtdPercent.toFixed(0)}%`,
    );
  }

  score = Math.min(100, score);
  const productionImpact =
    (po.priority === "critical" || po.priority === "high") &&
    (overdue || days <= 5) &&
    po.pendingQuantity > 0;

  if (productionImpact) {
    reasons.push("Potential production impact");
  }

  return {
    poId: po.id,
    poNumber: po.poNumber,
    supplierId: po.supplierId,
    supplierName: po.supplierName,
    score,
    band: riskBand(score),
    reasons,
    daysUntilCommitment: days,
    overdue,
    productionImpact,
    materialSummary: po.materialSummary ?? null,
  };
}

export function rankPurchaseOrderRisks(
  pos: PoRiskInput[],
  today: Date = istCalendarDate(),
): PoRiskScore[] {
  return pos
    .map((po) => scorePurchaseOrderRisk(po, today))
    .sort((a, b) => b.score - a.score || a.poNumber.localeCompare(b.poNumber));
}

export type SupplierRiskRollup = {
  supplierId: string;
  supplierName: string;
  openAtRiskCount: number;
  maxScore: number;
  avgScore: number;
  productionImpactCount: number;
};

export function rollupSupplierRisk(
  ranked: PoRiskScore[],
): SupplierRiskRollup[] {
  const map = new Map<string, PoRiskScore[]>();
  for (const row of ranked) {
    if (row.score < 30) continue;
    const list = map.get(row.supplierId) ?? [];
    list.push(row);
    map.set(row.supplierId, list);
  }

  return [...map.entries()]
    .map(([supplierId, rows]) => {
      const maxScore = Math.max(...rows.map((r) => r.score));
      const avgScore =
        rows.reduce((sum, r) => sum + r.score, 0) / Math.max(1, rows.length);
      return {
        supplierId,
        supplierName: rows[0]!.supplierName,
        openAtRiskCount: rows.length,
        maxScore,
        avgScore,
        productionImpactCount: rows.filter((r) => r.productionImpact).length,
      };
    })
    .sort((a, b) => b.maxScore - a.maxScore);
}
