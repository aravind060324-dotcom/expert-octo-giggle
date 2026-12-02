/**
 * Purchase order workflow status helpers.
 * Overdue is never a status — date pass must not auto-deliver.
 */

export const PO_STATUSES = [
  "created",
  "awaiting_confirmation",
  "confirmed",
  "in_production",
  "dispatched",
  "partially_delivered",
  "delivered",
  "cancelled",
] as const;

export type PoStatus = (typeof PO_STATUSES)[number];

export const PO_PRIORITIES = ["low", "medium", "high", "critical"] as const;

export type PoPriority = (typeof PO_PRIORITIES)[number];

export const PO_STATUS_LABELS: Record<PoStatus, string> = {
  created: "Created",
  awaiting_confirmation: "Awaiting confirmation",
  confirmed: "Confirmed",
  in_production: "In production",
  dispatched: "Dispatched",
  partially_delivered: "Partially delivered",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/** Linear procurement workflow (excluding cancel / delivery shortcuts). */
const FORWARD: Partial<Record<PoStatus, PoStatus>> = {
  created: "awaiting_confirmation",
  awaiting_confirmation: "confirmed",
  confirmed: "in_production",
  in_production: "dispatched",
  dispatched: "partially_delivered",
  partially_delivered: "delivered",
};

export function isTerminalStatus(status: PoStatus): boolean {
  return status === "delivered" || status === "cancelled";
}

export type TransitionContext = {
  /** True when all lines are fully received. */
  isFullyDelivered: boolean;
  /** True when some (but not all) quantity has been received. */
  hasPartialReceipt: boolean;
};

/**
 * Allowed next statuses for guided UI / server validation.
 * Never includes auto-delivery solely because a date passed.
 */
export function getAllowedTransitions(
  current: PoStatus,
  ctx: TransitionContext,
): PoStatus[] {
  if (isTerminalStatus(current)) {
    return [];
  }

  const next = new Set<PoStatus>();

  const forward = FORWARD[current];
  if (forward) {
    if (forward === "delivered") {
      if (ctx.isFullyDelivered) next.add("delivered");
    } else if (forward === "partially_delivered") {
      if (ctx.hasPartialReceipt || ctx.isFullyDelivered) {
        next.add("partially_delivered");
      }
      if (ctx.isFullyDelivered) next.add("delivered");
      // Allow marking dispatched → next workflow without receipt yet stays at dispatched only via no-op;
      // users can still move to in_production path already passed.
    } else {
      next.add(forward);
    }
  }

  // From dispatched, allow staying in logistics without requiring receipt first:
  // user can keep status until receipts arrive; partial/full gated above.
  if (current === "dispatched" && !ctx.hasPartialReceipt && !ctx.isFullyDelivered) {
    // No delivery statuses until receipts exist.
  }

  // From earlier statuses, allow jumping to partially_delivered / delivered when receipts exist
  // (delivery recording usually sets this automatically).
  if (ctx.isFullyDelivered) {
    next.add("delivered");
  } else if (ctx.hasPartialReceipt) {
    next.add("partially_delivered");
  }

  next.add("cancelled");
  next.delete(current);

  return [...next];
}

export function canTransitionTo(
  current: PoStatus,
  target: PoStatus,
  ctx: TransitionContext,
): boolean {
  if (current === target) return false;
  return getAllowedTransitions(current, ctx).includes(target);
}

/**
 * Status after recording receipts. Does not invent delivery from a past due date.
 */
export function statusAfterReceipt(
  current: PoStatus,
  ctx: TransitionContext,
): PoStatus {
  if (current === "cancelled") return current;
  if (ctx.isFullyDelivered) return "delivered";
  if (ctx.hasPartialReceipt) return "partially_delivered";
  return current;
}
