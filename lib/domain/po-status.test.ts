import { describe, expect, it } from "vitest";

import {
  canTransitionTo,
  getAllowedTransitions,
  statusAfterReceipt,
} from "./po-status";

describe("getAllowedTransitions", () => {
  it("allows linear forward from created", () => {
    expect(
      getAllowedTransitions("created", {
        isFullyDelivered: false,
        hasPartialReceipt: false,
      }),
    ).toEqual(expect.arrayContaining(["awaiting_confirmation", "cancelled"]));
  });

  it("rejects created → delivered without receipts", () => {
    expect(
      canTransitionTo("created", "delivered", {
        isFullyDelivered: false,
        hasPartialReceipt: false,
      }),
    ).toBe(false);
  });

  it("allows delivered when fully received", () => {
    expect(
      canTransitionTo("dispatched", "delivered", {
        isFullyDelivered: true,
        hasPartialReceipt: false,
      }),
    ).toBe(true);
  });

  it("terminal statuses have no transitions", () => {
    expect(
      getAllowedTransitions("delivered", {
        isFullyDelivered: true,
        hasPartialReceipt: false,
      }),
    ).toEqual([]);
    expect(
      getAllowedTransitions("cancelled", {
        isFullyDelivered: false,
        hasPartialReceipt: false,
      }),
    ).toEqual([]);
  });
});

describe("statusAfterReceipt", () => {
  it("sets partially_delivered on partial receipt", () => {
    expect(
      statusAfterReceipt("dispatched", {
        isFullyDelivered: false,
        hasPartialReceipt: true,
      }),
    ).toBe("partially_delivered");
  });

  it("sets delivered only when fully received", () => {
    expect(
      statusAfterReceipt("partially_delivered", {
        isFullyDelivered: true,
        hasPartialReceipt: false,
      }),
    ).toBe("delivered");
  });

  it("does not invent delivery from date alone (no receipt context)", () => {
    expect(
      statusAfterReceipt("confirmed", {
        isFullyDelivered: false,
        hasPartialReceipt: false,
      }),
    ).toBe("confirmed");
  });
});
