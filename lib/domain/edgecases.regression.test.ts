/**
 * High-priority regression suite from docs/edgecases.md §17.
 * Keep these green on every release candidate.
 */
import { describe, expect, it } from "vitest";

import { classifyFollowUp, canManageFollowUp } from "@/lib/domain/follow-up";
import { isOverdue } from "@/lib/domain/overdue";
import {
  formatPercent,
  istCalendarDate,
  summarizePerformance,
} from "@/lib/domain/performance";
import {
  canTransitionTo,
  statusAfterReceipt,
} from "@/lib/domain/po-status";
import {
  hasPartialReceipt,
  isFullyDelivered,
  poPendingQuantity,
} from "@/lib/domain/quantities";
import {
  commitmentRevisedDedupeKey,
  poNewlyOverdueDedupeKey,
} from "@/lib/notifications/dedupe";
import { completeFollowUpSchema } from "@/lib/validations/follow-up";
import { createPurchaseOrderSchema } from "@/lib/validations/purchase-order";

describe("§17 high-priority edgecases", () => {
  const today = new Date(2026, 11, 2); // 2 Dec 2026 local calendar

  describe("1. OD-01 / OD-02 / PO-06 — overdue vs workflow", () => {
    it("OD-01: commitment = today is not overdue", () => {
      expect(
        isOverdue(
          {
            currentCommittedDeliveryDate: "2026-12-02",
            pendingQuantity: 5,
            status: "confirmed",
          },
          today,
        ),
      ).toBe(false);
    });

    it("OD-02: dispatched + past commitment is overdue", () => {
      expect(
        isOverdue(
          {
            currentCommittedDeliveryDate: "2026-12-01",
            pendingQuantity: 5,
            status: "dispatched",
          },
          today,
        ),
      ).toBe(true);
    });

    it("PO-06: date pass does not invent delivered status", () => {
      expect(
        statusAfterReceipt("confirmed", {
          isFullyDelivered: false,
          hasPartialReceipt: false,
        }),
      ).toBe("confirmed");
    });
  });

  describe("2. PO-03 / REV immutability helpers", () => {
    it("PO-02: rejects create with zero line items", () => {
      const parsed = createPurchaseOrderSchema.safeParse({
        supplierId: "550e8400-e29b-41d4-a716-446655440000",
        poNumber: "PO-1",
        poDate: "2026-01-01",
        committedDeliveryDate: "2026-01-10",
        priority: "medium",
        lines: [],
      });
      expect(parsed.success).toBe(false);
    });
  });

  describe("3. QTY-02 / QTY-09 / QTY-10 — partial then full", () => {
    it("accumulates pending across lines and flips status helpers", () => {
      const partial = [
        { orderedQuantity: 10, receivedQuantity: 10 },
        { orderedQuantity: 10, receivedQuantity: 4 },
      ];
      expect(poPendingQuantity(partial)).toBe(6);
      expect(hasPartialReceipt(partial)).toBe(true);
      expect(isFullyDelivered(partial)).toBe(false);
      expect(
        statusAfterReceipt("dispatched", {
          isFullyDelivered: false,
          hasPartialReceipt: true,
        }),
      ).toBe("partially_delivered");

      const full = partial.map((line) => ({
        ...line,
        receivedQuantity: line.orderedQuantity,
      }));
      expect(isFullyDelivered(full)).toBe(true);
      expect(
        statusAfterReceipt("partially_delivered", {
          isFullyDelivered: true,
          hasPartialReceipt: false,
        }),
      ).toBe("delivered");
    });

    it("PO-05 / PO-07: rejects created → delivered without receipts", () => {
      expect(
        canTransitionTo("created", "delivered", {
          isFullyDelivered: false,
          hasPartialReceipt: false,
        }),
      ).toBe(false);
    });
  });

  describe("4. PERF-01 / PERF-02 / PERF-04 — OTD math", () => {
    it("null % when empty; cancelled excluded; original≠latest", () => {
      expect(formatPercent(summarizePerformance([]).originalOnTimePercent)).toBe(
        "—",
      );

      const summary = summarizePerformance([
        {
          originalCommittedDeliveryDate: "2026-01-10",
          currentCommittedDeliveryDate: "2026-01-20",
          actualDeliveryDate: "2026-01-18",
          completedAt: "2026-01-18",
          status: "delivered",
        },
        {
          originalCommittedDeliveryDate: "2026-01-10",
          currentCommittedDeliveryDate: "2026-01-10",
          actualDeliveryDate: "2026-01-10",
          completedAt: "2026-01-10",
          status: "cancelled",
          cancelled: true,
        },
      ]);
      expect(summary.eligibleCompletedCount).toBe(1);
      expect(summary.originalOnTimePercent).toBe(0);
      expect(summary.latestOnTimePercent).toBe(100);
    });
  });

  describe("5. FU-04 / FU-09 / FU-05 / FU-11", () => {
    it("FU-03/FU-05: complete requires outcome; past next rejected", () => {
      expect(
        completeFollowUpSchema.safeParse({
          followUpId: "550e8400-e29b-41d4-a716-446655440000",
          outcome: "reached",
          scheduleNext: true,
          nextFollowUpAt: "2020-01-01T10:00",
        }).success,
      ).toBe(false);

      expect(
        completeFollowUpSchema.safeParse({
          followUpId: "550e8400-e29b-41d4-a716-446655440000",
        }).success,
      ).toBe(false);
    });

    it("FU-07: completed never classified overdue", () => {
      expect(
        classifyFollowUp("2020-01-01T00:00:00.000Z", "completed"),
      ).toBe("completed");
    });

    it("FU-11 / RBAC-01: executives cannot manage others' tasks", () => {
      expect(
        canManageFollowUp({
          role: "procurement_executive",
          userId: "a",
          assignedTo: "b",
          createdBy: "c",
        }),
      ).toBe(false);
    });
  });

  describe("6. NOT-01 — dedupe stability", () => {
    it("commitment revise and overdue keys are stable for same window", () => {
      expect(commitmentRevisedDedupeKey("po1", "2026-02-01")).toBe(
        commitmentRevisedDedupeKey("po1", "2026-02-01"),
      );
      expect(poNewlyOverdueDedupeKey("po1", "2026-12-02")).toBe(
        "po_newly_overdue:po1:2026-12-02",
      );
    });
  });

  describe("7. OD-06 / TZ — IST calendar today", () => {
    it("istCalendarDate returns Y/M/D components for Asia/Kolkata", () => {
      const utcEvening = new Date("2026-06-15T18:30:00.000Z"); // midnight IST next day
      const ist = istCalendarDate(utcEvening);
      expect(ist.getFullYear()).toBe(2026);
      expect(ist.getMonth()).toBe(5); // June
      expect(ist.getDate()).toBe(16);
    });
  });
});
