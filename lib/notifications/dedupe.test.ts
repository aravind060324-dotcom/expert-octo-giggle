import { describe, expect, it } from "vitest";

import {
  followUpDueDedupeKey,
  poApproachingDedupeKey,
  poCriticalUnconfirmedDedupeKey,
  poNewlyOverdueDedupeKey,
} from "./dedupe";

describe("notification dedupe keys", () => {
  it("are stable for the same day window", () => {
    expect(followUpDueDedupeKey("task-1", "2026-06-16")).toBe(
      "follow_up_due:task-1:2026-06-16",
    );
    expect(poNewlyOverdueDedupeKey("po-1", "2026-06-16")).toBe(
      "po_newly_overdue:po-1:2026-06-16",
    );
    expect(poApproachingDedupeKey("po-1", 3, "2026-06-16")).toBe(
      "po_approaching:po-1:3:2026-06-16",
    );
    expect(poCriticalUnconfirmedDedupeKey("po-1", "2026-06-16")).toBe(
      "po_critical_unconfirmed:po-1:2026-06-16",
    );
  });

  it("differ across days so reminders can fire again next day", () => {
    expect(followUpDueDedupeKey("task-1", "2026-06-16")).not.toBe(
      followUpDueDedupeKey("task-1", "2026-06-17"),
    );
  });
});
