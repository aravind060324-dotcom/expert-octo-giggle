/** Build stable dedupe keys for cron / event notifications. */

export function followUpDueDedupeKey(taskId: string, day: string) {
  return `follow_up_due:${taskId}:${day}`;
}

export function poApproachingDedupeKey(
  poId: string,
  daysUntil: number,
  day: string,
) {
  return `po_approaching:${poId}:${daysUntil}:${day}`;
}

export function poNewlyOverdueDedupeKey(poId: string, day: string) {
  return `po_newly_overdue:${poId}:${day}`;
}

export function poCriticalUnconfirmedDedupeKey(poId: string, day: string) {
  return `po_critical_unconfirmed:${poId}:${day}`;
}

/** Stable per PO + new commitment date (NOT-01 — no Date.now() spam). */
export function commitmentRevisedDedupeKey(poId: string, newDate: string) {
  return `commitment_revised:${poId}:${newDate}`;
}
