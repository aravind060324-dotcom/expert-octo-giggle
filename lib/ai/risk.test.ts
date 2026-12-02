import { describe, expect, it } from "vitest";

import {
  rankPurchaseOrderRisks,
  scorePurchaseOrderRisk,
} from "@/lib/ai/risk";

const today = new Date(2026, 11, 2);

describe("delay risk scoring", () => {
  it("scores overdue critical POs highest", () => {
    const score = scorePurchaseOrderRisk(
      {
        id: "1",
        poNumber: "PO-1",
        supplierId: "s1",
        supplierName: "Acme",
        status: "confirmed",
        priority: "critical",
        currentCommittedDeliveryDate: "2026-11-01",
        pendingQuantity: 10,
        revisionCount: 2,
        supplierLatestOtdPercent: 50,
      },
      today,
    );
    expect(score.overdue).toBe(true);
    expect(score.band).toBe("critical");
    expect(score.productionImpact).toBe(true);
    expect(score.score).toBeGreaterThanOrEqual(75);
  });

  it("ranks higher risk first", () => {
    const ranked = rankPurchaseOrderRisks(
      [
        {
          id: "a",
          poNumber: "PO-A",
          supplierId: "s1",
          supplierName: "A",
          status: "confirmed",
          priority: "low",
          currentCommittedDeliveryDate: "2026-12-20",
          pendingQuantity: 1,
          revisionCount: 0,
          supplierLatestOtdPercent: 100,
        },
        {
          id: "b",
          poNumber: "PO-B",
          supplierId: "s2",
          supplierName: "B",
          status: "awaiting_confirmation",
          priority: "critical",
          currentCommittedDeliveryDate: "2026-11-20",
          pendingQuantity: 5,
          revisionCount: 3,
          supplierLatestOtdPercent: 40,
        },
      ],
      today,
    );
    expect(ranked[0]?.poNumber).toBe("PO-B");
  });
});
