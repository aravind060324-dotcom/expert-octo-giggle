import { describe, expect, it } from "vitest";

import {
  canManageFollowUp,
  classifyFollowUp,
  datetimeLocalIstToIso,
  istDayBounds,
} from "./follow-up";

describe("istDayBounds", () => {
  it("returns a 24h window in IST", () => {
    // 2026-06-15 18:30 UTC = 2026-06-16 00:00 IST
    const now = new Date("2026-06-15T18:30:00.000Z");
    const { day, start, end } = istDayBounds(now);
    expect(day).toBe("2026-06-16");
    expect(end.getTime() - start.getTime()).toBe(24 * 60 * 60 * 1000);
  });
});

describe("classifyFollowUp", () => {
  // Fixed "now": 2026-06-16 10:00 IST = 2026-06-16 04:30 UTC
  const now = new Date("2026-06-16T04:30:00.000Z");

  it("marks past open tasks as overdue", () => {
    expect(
      classifyFollowUp("2026-06-15T10:00:00.000Z", "open", now),
    ).toBe("overdue");
  });

  it("marks same IST day open tasks as today", () => {
    expect(
      classifyFollowUp("2026-06-16T08:00:00.000Z", "open", now),
    ).toBe("today");
  });

  it("marks future open tasks as upcoming", () => {
    expect(
      classifyFollowUp("2026-06-17T08:00:00.000Z", "open", now),
    ).toBe("upcoming");
  });

  it("keeps completed separate from queue buckets", () => {
    expect(
      classifyFollowUp("2026-06-15T10:00:00.000Z", "completed", now),
    ).toBe("completed");
  });
});

describe("datetimeLocalIstToIso", () => {
  it("converts IST wall time to UTC ISO", () => {
    const iso = datetimeLocalIstToIso("2026-06-16T10:00");
    expect(iso).toBe("2026-06-16T04:30:00.000Z");
  });
});

describe("canManageFollowUp", () => {
  it("allows managers and admins for any task", () => {
    expect(
      canManageFollowUp({
        role: "admin",
        userId: "u1",
        assignedTo: "u2",
        createdBy: "u3",
      }),
    ).toBe(true);
  });

  it("restricts executives to assigned or created tasks", () => {
    expect(
      canManageFollowUp({
        role: "procurement_executive",
        userId: "u1",
        assignedTo: "u1",
        createdBy: "u2",
      }),
    ).toBe(true);
    expect(
      canManageFollowUp({
        role: "procurement_executive",
        userId: "u1",
        assignedTo: "u2",
        createdBy: "u2",
      }),
    ).toBe(false);
  });
});
