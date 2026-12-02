/**
 * Recurring delay pattern analysis per supplier (evidence-based, not generative).
 */

import { dayDiff } from "@/lib/domain/performance";

export type CompletedDeliverySample = {
  supplierId: string;
  supplierName: string;
  poNumber: string;
  originalCommittedDeliveryDate: string;
  currentCommittedDeliveryDate: string;
  actualDeliveryDate: string;
  revisionCount: number;
  priority: string;
};

export type SupplierDelayPattern = {
  supplierId: string;
  supplierName: string;
  sampleSize: number;
  lateCount: number;
  lateRatePercent: number;
  avgDelayDaysWhenLate: number | null;
  avgRevisions: number;
  insight: string;
};

export function analyzeSupplierDelayPatterns(
  samples: CompletedDeliverySample[],
): SupplierDelayPattern[] {
  const bySupplier = new Map<string, CompletedDeliverySample[]>();
  for (const sample of samples) {
    const list = bySupplier.get(sample.supplierId) ?? [];
    list.push(sample);
    bySupplier.set(sample.supplierId, list);
  }

  return [...bySupplier.entries()]
    .map(([supplierId, rows]) => {
      const lateDelays = rows
        .map((row) =>
          dayDiff(row.actualDeliveryDate, row.originalCommittedDeliveryDate),
        )
        .filter((d) => d > 0);
      const lateCount = lateDelays.length;
      const sampleSize = rows.length;
      const lateRatePercent = sampleSize
        ? (lateCount / sampleSize) * 100
        : 0;
      const avgDelayDaysWhenLate =
        lateCount === 0
          ? null
          : lateDelays.reduce((a, b) => a + b, 0) / lateCount;
      const avgRevisions =
        rows.reduce((sum, r) => sum + r.revisionCount, 0) / Math.max(1, sampleSize);

      let insight = "Insufficient delay signal.";
      if (sampleSize >= 2 && lateRatePercent >= 60) {
        insight = `Frequently late vs original commitment (${lateRatePercent.toFixed(0)}% of ${sampleSize}).`;
      } else if (avgRevisions >= 1.5) {
        insight = `High revision churn (avg ${avgRevisions.toFixed(1)} revisions per PO).`;
      } else if (lateCount > 0 && (avgDelayDaysWhenLate ?? 0) >= 7) {
        insight = `When late, average slip is ${(avgDelayDaysWhenLate ?? 0).toFixed(1)} days.`;
      } else if (lateCount === 0 && sampleSize >= 2) {
        insight = "On-time against original commitments in the sample.";
      } else if (lateCount > 0) {
        insight = `${lateCount}/${sampleSize} deliveries late vs original date.`;
      }

      return {
        supplierId,
        supplierName: rows[0]!.supplierName,
        sampleSize,
        lateCount,
        lateRatePercent,
        avgDelayDaysWhenLate,
        avgRevisions,
        insight,
      };
    })
    .sort((a, b) => b.lateRatePercent - a.lateRatePercent || b.sampleSize - a.sampleSize);
}
