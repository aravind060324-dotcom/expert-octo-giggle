/**
 * Quantity helpers for PO line items and partial receipts.
 */

export type LineQuantities = {
  orderedQuantity: number;
  receivedQuantity: number;
};

/** Outstanding quantity on a line (never negative). */
export function pendingQuantity(line: LineQuantities): number {
  return Math.max(0, line.orderedQuantity - line.receivedQuantity);
}

export function poPendingQuantity(lines: LineQuantities[]): number {
  return lines.reduce((sum, line) => sum + pendingQuantity(line), 0);
}

export function isFullyDelivered(lines: LineQuantities[]): boolean {
  if (lines.length === 0) return false;
  return lines.every((line) => pendingQuantity(line) <= 0);
}

export function hasPartialReceipt(lines: LineQuantities[]): boolean {
  if (lines.length === 0) return false;
  const anyReceived = lines.some((line) => line.receivedQuantity > 0);
  return anyReceived && !isFullyDelivered(lines);
}

export function transitionContextFromLines(lines: LineQuantities[]) {
  return {
    isFullyDelivered: isFullyDelivered(lines),
    hasPartialReceipt: hasPartialReceipt(lines),
  };
}
