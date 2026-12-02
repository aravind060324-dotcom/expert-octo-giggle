import { describe, expect, it } from "vitest";

import {
  hasPartialReceipt,
  isFullyDelivered,
  pendingQuantity,
  poPendingQuantity,
} from "./quantities";

describe("pendingQuantity", () => {
  it("subtracts received from ordered", () => {
    expect(
      pendingQuantity({ orderedQuantity: 100, receivedQuantity: 40 }),
    ).toBe(60);
  });

  it("never goes negative", () => {
    expect(
      pendingQuantity({ orderedQuantity: 10, receivedQuantity: 12 }),
    ).toBe(0);
  });
});

describe("poPendingQuantity / delivery flags", () => {
  const lines = [
    { orderedQuantity: 100, receivedQuantity: 100 },
    { orderedQuantity: 50, receivedQuantity: 20 },
  ];

  it("sums pending across lines", () => {
    expect(poPendingQuantity(lines)).toBe(30);
  });

  it("detects partial receipt", () => {
    expect(hasPartialReceipt(lines)).toBe(true);
    expect(isFullyDelivered(lines)).toBe(false);
  });

  it("detects full delivery", () => {
    const full = [
      { orderedQuantity: 10, receivedQuantity: 10 },
      { orderedQuantity: 5, receivedQuantity: 5 },
    ];
    expect(isFullyDelivered(full)).toBe(true);
    expect(hasPartialReceipt(full)).toBe(false);
    expect(poPendingQuantity(full)).toBe(0);
  });

  it("empty lines are not fully delivered", () => {
    expect(isFullyDelivered([])).toBe(false);
  });
});
