import { describe, expect, it } from "vitest";

import { isInQuietHours } from "@/lib/notifications/preferences";

describe("isInQuietHours", () => {
  it("returns false when quiet hours unset", () => {
    expect(
      isInQuietHours({
        quiet_hours_start: null,
        quiet_hours_end: null,
        timezone: "Asia/Kolkata",
      }),
    ).toBe(false);
  });

  it("detects window within same day", () => {
    // 2026-06-16 10:00 IST = 04:30 UTC
    const now = new Date("2026-06-16T04:30:00.000Z");
    expect(
      isInQuietHours(
        {
          quiet_hours_start: "09:00",
          quiet_hours_end: "18:00",
          timezone: "Asia/Kolkata",
        },
        now,
      ),
    ).toBe(true);
    expect(
      isInQuietHours(
        {
          quiet_hours_start: "11:00",
          quiet_hours_end: "18:00",
          timezone: "Asia/Kolkata",
        },
        now,
      ),
    ).toBe(false);
  });

  it("handles overnight quiet window", () => {
    const evening = new Date("2026-06-16T17:00:00.000Z"); // 22:30 IST
    expect(
      isInQuietHours(
        {
          quiet_hours_start: "22:00",
          quiet_hours_end: "06:00",
          timezone: "Asia/Kolkata",
        },
        evening,
      ),
    ).toBe(true);
  });
});
