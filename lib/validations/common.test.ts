import { describe, expect, it } from "vitest";

import {
  followUpIdSchema,
  notificationIdSchema,
  supplierIdSchema,
  uuidSchema,
} from "@/lib/validations/common";

describe("common id schemas", () => {
  const valid = "550e8400-e29b-41d4-a716-446655440000";

  it("accepts uuids", () => {
    expect(uuidSchema.safeParse(valid).success).toBe(true);
    expect(supplierIdSchema.safeParse({ supplierId: valid }).success).toBe(
      true,
    );
    expect(
      notificationIdSchema.safeParse({ notificationId: valid }).success,
    ).toBe(true);
    expect(followUpIdSchema.safeParse({ followUpId: valid }).success).toBe(
      true,
    );
  });

  it("rejects non-uuids", () => {
    expect(uuidSchema.safeParse("not-a-uuid").success).toBe(false);
    expect(supplierIdSchema.safeParse({ supplierId: "" }).success).toBe(false);
    expect(
      notificationIdSchema.safeParse({ notificationId: "abc" }).success,
    ).toBe(false);
  });
});
