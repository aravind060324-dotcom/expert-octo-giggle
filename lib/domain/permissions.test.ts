import { describe, expect, it } from "vitest";

import {
  canEditPurchaseOrder,
  canMutateProcurement,
  canRunBulkImport,
  canUploadAttachments,
} from "@/lib/domain/permissions";

describe("permissions (Phase 2 roles)", () => {
  it("viewers are read-only", () => {
    expect(canMutateProcurement("viewer")).toBe(false);
    expect(canUploadAttachments("viewer")).toBe(false);
    expect(canRunBulkImport("viewer")).toBe(false);
  });

  it("executives edit only owned POs", () => {
    expect(
      canEditPurchaseOrder({
        role: "procurement_executive",
        userId: "u1",
        ownerId: "u1",
      }),
    ).toBe(true);
    expect(
      canEditPurchaseOrder({
        role: "procurement_executive",
        userId: "u1",
        ownerId: "u2",
      }),
    ).toBe(false);
  });

  it("managers can edit any PO and run import", () => {
    expect(
      canEditPurchaseOrder({
        role: "procurement_manager",
        userId: "u1",
        ownerId: "u2",
      }),
    ).toBe(true);
    expect(canRunBulkImport("procurement_manager")).toBe(true);
  });
});
