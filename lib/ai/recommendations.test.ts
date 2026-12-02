import { describe, expect, it } from "vitest";

import { suggestFollowUpSchedule } from "@/lib/ai/recommendations";
import { scorePurchaseOrderRisk } from "@/lib/ai/risk";

describe("follow-up recommendations", () => {
  it("suggests immediate follow-up for overdue risk", () => {
    const today = new Date(2026, 11, 2);
    const risk = scorePurchaseOrderRisk(
      {
        id: "1",
        poNumber: "PO-9",
        supplierId: "s1",
        supplierName: "Acme",
        status: "confirmed",
        priority: "high",
        currentCommittedDeliveryDate: "2026-11-01",
        pendingQuantity: 3,
        revisionCount: 0,
        supplierLatestOtdPercent: null,
      },
      today,
    );
    const rec = suggestFollowUpSchedule({
      risk,
      ownerId: "owner-1",
      today,
    });
    expect(rec.suggestedAssigneeId).toBe("owner-1");
    expect(rec.purpose).toMatch(/overdue/i);
    expect(rec.suggestedFollowUpAtIso).toBeTruthy();
  });
});
