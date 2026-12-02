import { describe, expect, it } from "vitest";

import { analyzeSupplierDelayPatterns } from "@/lib/ai/patterns";

describe("supplier delay patterns", () => {
  it("flags frequent lateness vs original commitment", () => {
    const patterns = analyzeSupplierDelayPatterns([
      {
        supplierId: "s1",
        supplierName: "Acme",
        poNumber: "PO-1",
        originalCommittedDeliveryDate: "2026-01-01",
        currentCommittedDeliveryDate: "2026-01-10",
        actualDeliveryDate: "2026-01-12",
        revisionCount: 1,
        priority: "medium",
      },
      {
        supplierId: "s1",
        supplierName: "Acme",
        poNumber: "PO-2",
        originalCommittedDeliveryDate: "2026-02-01",
        currentCommittedDeliveryDate: "2026-02-01",
        actualDeliveryDate: "2026-02-08",
        revisionCount: 0,
        priority: "high",
      },
    ]);
    expect(patterns[0]?.lateCount).toBe(2);
    expect(patterns[0]?.lateRatePercent).toBe(100);
    expect(patterns[0]?.insight).toMatch(/Frequently late/i);
  });
});
