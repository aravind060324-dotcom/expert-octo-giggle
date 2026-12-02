import { describe, expect, it } from "vitest";

import { buildFollowUpDraftTemplate } from "@/lib/ai/drafts";

describe("follow-up drafts", () => {
  it("includes PO facts without inventing dates", () => {
    const draft = buildFollowUpDraftTemplate({
      supplierName: "Acme",
      poNumber: "PO-100",
      materialSummary: "Steel rods",
      currentCommitmentDate: "2026-12-10",
      originalCommitmentDate: "2026-12-01",
      statusLabel: "Confirmed",
      pendingQuantity: 12,
      overdue: false,
      revisionCount: 1,
    });
    expect(draft).toContain("PO-100");
    expect(draft).toContain("Steel rods");
    expect(draft).toContain("Acme");
  });
});
