/**
 * Overdue helpers (Step 0 stub).
 * Shared overdue definition for UI, cron, and reports (Step 2+).
 */

import { istCalendarDate } from "./performance";
import { isTerminalStatus, type PoStatus } from "./po-status";

export type OverduePoInput = {
  currentCommittedDeliveryDate: string | Date;
  pendingQuantity: number;
  status: PoStatus;
};

function toDateOnly(value: string | Date): Date {
  if (value instanceof Date) {
    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }
  // Parse YYYY-MM-DD as a local calendar date (avoid UTC shift from Date.parse).
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const date = new Date(value);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * A PO is overdue when today (org default IST) is after the current commitment,
 * outstanding quantity remains, and the PO is not delivered/cancelled.
 * OD-01 / OD-06 / REV-08 — “today” is IST calendar, not server local TZ.
 */
export function isOverdue(
  po: OverduePoInput,
  today: Date = istCalendarDate(),
): boolean {
  if (isTerminalStatus(po.status)) return false;
  if (po.pendingQuantity <= 0) return false;

  const commitment = toDateOnly(po.currentCommittedDeliveryDate);
  const current = toDateOnly(today);
  return current.getTime() > commitment.getTime();
}
