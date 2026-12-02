import { describe, expect, it } from "vitest";

import { buildDeterministicAnswer } from "@/lib/ai/assistant";

describe("procurement assistant rules", () => {
  it("answers overdue questions from org facts", () => {
    const result = buildDeterministicAnswer("Which POs are overdue?", {
      organizationName: "Kaveri",
      overduePos: [
        {
          poNumber: "PO-7",
          supplierName: "Acme",
          commitment: "2026-11-01",
        },
      ],
      openFollowUpsToday: 1,
      openFollowUpsOverdue: 2,
      topRisks: [],
      patterns: [],
      productionImpact: [],
    });
    expect(result.answer).toContain("PO-7");
    expect(result.citations[0]?.label).toBe("PO-7");
  });
});
