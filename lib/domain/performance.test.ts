import { describe, expect, it } from "vitest";

import {
  filterOrdersForPeriod,
  formatPercent,
  isEligibleCompleted,
  periodBounds,
  resolveActualDeliveryDate,
  summarizePerformance,
  type CompletedOrderForPerformance,
} from "./performance";

const base: CompletedOrderForPerformance = {
  originalCommittedDeliveryDate: "2026-01-10",
  currentCommittedDeliveryDate: "2026-01-15",
  actualDeliveryDate: "2026-01-14",
  completedAt: "2026-01-14",
  status: "delivered",
};

describe("isEligibleCompleted", () => {
  it("excludes cancelled (PERF-02)", () => {
    expect(isEligibleCompleted({ ...base, cancelled: true })).toBe(false);
  });

  it("excludes partial / non-delivered (PERF-03)", () => {
    expect(
      isEligibleCompleted({ ...base, status: "partially_delivered" }),
    ).toBe(false);
  });

  it("requires delivered with actual date", () => {
    expect(isEligibleCompleted(base)).toBe(true);
  });
});

describe("summarizePerformance", () => {
  it("returns null percents when empty (PERF-01)", () => {
    const summary = summarizePerformance([]);
    expect(summary.eligibleCompletedCount).toBe(0);
    expect(summary.originalOnTimePercent).toBeNull();
    expect(summary.latestOnTimePercent).toBeNull();
    expect(formatPercent(summary.originalOnTimePercent)).toBe("—");
  });

  it("excludes cancelled from denominator (PERF-02)", () => {
    const summary = summarizePerformance([
      base,
      { ...base, cancelled: true, status: "cancelled" },
    ]);
    expect(summary.eligibleCompletedCount).toBe(1);
  });

  it("splits original vs latest OTD (PERF-04)", () => {
    const lateVsOriginal: CompletedOrderForPerformance = {
      ...base,
      originalCommittedDeliveryDate: "2026-01-10",
      currentCommittedDeliveryDate: "2026-01-20",
      actualDeliveryDate: "2026-01-18",
      completedAt: "2026-01-18",
    };
    const summary = summarizePerformance([lateVsOriginal]);
    expect(summary.originalOnTimePercent).toBe(0);
    expect(summary.latestOnTimePercent).toBe(100);
    expect(summary.lateCount).toBe(0);
    expect(summary.averageDelayDays).toBe(0);
  });

  it("averages delay only for late vs latest commitment", () => {
    const late: CompletedOrderForPerformance = {
      ...base,
      currentCommittedDeliveryDate: "2026-01-10",
      actualDeliveryDate: "2026-01-13",
      completedAt: "2026-01-13",
    };
    const onTime: CompletedOrderForPerformance = {
      ...base,
      currentCommittedDeliveryDate: "2026-01-20",
      actualDeliveryDate: "2026-01-18",
      completedAt: "2026-01-18",
    };
    const summary = summarizePerformance([late, onTime]);
    expect(summary.lateCount).toBe(1);
    expect(summary.averageDelayDays).toBe(3);
    expect(summary.latestOnTimePercent).toBe(50);
  });
});

describe("periodBounds / filter", () => {
  it("filters by completion month in IST calendar (PERF-06)", () => {
    const now = new Date("2026-03-15T10:00:00+05:30");
    const bounds = periodBounds("month", now);
    expect(bounds.startDate).toBe("2026-03-01");
    expect(bounds.endDate).toBe("2026-04-01");

    const inMonth = { ...base, completedAt: "2026-03-10" };
    const prior = { ...base, completedAt: "2026-02-28" };
    const filtered = filterOrdersForPeriod([inMonth, prior], bounds);
    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.completedAt).toBe("2026-03-10");
  });
});

describe("resolveActualDeliveryDate", () => {
  it("picks latest receipt (PERF-09)", () => {
    expect(
      resolveActualDeliveryDate(["2026-01-01", null, "2026-01-05"]),
    ).toBe("2026-01-05");
  });

  it("falls back when receipts missing", () => {
    expect(resolveActualDeliveryDate([], "2026-02-01")).toBe("2026-02-01");
  });
});
