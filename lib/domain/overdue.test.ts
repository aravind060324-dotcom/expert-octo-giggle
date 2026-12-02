import { describe, expect, it } from "vitest";

import { isOverdue } from "./overdue";

describe("isOverdue", () => {
  const today = new Date(2026, 11, 2); // Dec 2, 2026 local

  it("is true when commitment passed and qty pending", () => {
    expect(
      isOverdue(
        {
          currentCommittedDeliveryDate: "2026-12-01",
          pendingQuantity: 10,
          status: "confirmed",
        },
        today,
      ),
    ).toBe(true);
  });

  it("is false when commitment is today", () => {
    expect(
      isOverdue(
        {
          currentCommittedDeliveryDate: "2026-12-02",
          pendingQuantity: 10,
          status: "confirmed",
        },
        today,
      ),
    ).toBe(false);
  });

  it("does not auto-deliver: past due keeps status irrelevant, only flag", () => {
    expect(
      isOverdue(
        {
          currentCommittedDeliveryDate: "2026-11-01",
          pendingQuantity: 5,
          status: "in_production",
        },
        today,
      ),
    ).toBe(true);
  });

  it("is false when fully received even if late", () => {
    expect(
      isOverdue(
        {
          currentCommittedDeliveryDate: "2026-11-01",
          pendingQuantity: 0,
          status: "confirmed",
        },
        today,
      ),
    ).toBe(false);
  });

  it("is false for terminal statuses", () => {
    expect(
      isOverdue(
        {
          currentCommittedDeliveryDate: "2026-11-01",
          pendingQuantity: 10,
          status: "delivered",
        },
        today,
      ),
    ).toBe(false);
    expect(
      isOverdue(
        {
          currentCommittedDeliveryDate: "2026-11-01",
          pendingQuantity: 10,
          status: "cancelled",
        },
        today,
      ),
    ).toBe(false);
  });
});
