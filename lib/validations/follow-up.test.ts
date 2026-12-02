import { describe, expect, it } from "vitest";

import { completeFollowUpSchema } from "@/lib/validations/follow-up";

const id = "550e8400-e29b-41d4-a716-446655440000";

describe("completeFollowUpSchema (FU-03 / FU-05 / REV-07)", () => {
  it("requires outcome", () => {
    expect(completeFollowUpSchema.safeParse({ followUpId: id }).success).toBe(
      false,
    );
  });

  it("requires commitment fields when revising", () => {
    const parsed = completeFollowUpSchema.safeParse({
      followUpId: id,
      outcome: "promised_date",
      reviseCommitment: true,
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects next follow-up in the past (FU-05)", () => {
    const parsed = completeFollowUpSchema.safeParse({
      followUpId: id,
      outcome: "reached",
      scheduleNext: true,
      nextFollowUpAt: "2019-06-01T09:00",
    });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0]?.message).toMatch(/past/i);
  });
});
