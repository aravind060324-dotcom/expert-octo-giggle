/**
 * Follow-up queue classification and labels (shared by UI + cron).
 */

export const FOLLOW_UP_METHODS = [
  "phone",
  "email",
  "whatsapp",
  "meeting",
] as const;

export type FollowUpMethod = (typeof FOLLOW_UP_METHODS)[number];

export const FOLLOW_UP_OUTCOMES = [
  "reached",
  "no_answer",
  "promised_date",
  "escalated",
  "other",
] as const;

export type FollowUpOutcome = (typeof FOLLOW_UP_OUTCOMES)[number];

export const FOLLOW_UP_STATUSES = ["open", "completed", "cancelled"] as const;

export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number];

export type FollowUpQueueTab =
  | "overdue"
  | "today"
  | "upcoming"
  | "completed"
  | "mine";

export const FOLLOW_UP_METHOD_LABELS: Record<FollowUpMethod, string> = {
  phone: "Phone",
  email: "Email",
  whatsapp: "WhatsApp",
  meeting: "Meeting",
};

export const FOLLOW_UP_OUTCOME_LABELS: Record<FollowUpOutcome, string> = {
  reached: "Reached",
  no_answer: "No answer",
  promised_date: "Promised date",
  escalated: "Escalated",
  other: "Other",
};

export type IstDayBounds = {
  /** Calendar day in Asia/Kolkata as YYYY-MM-DD */
  day: string;
  start: Date;
  end: Date;
};

/** Start/end of the current IST calendar day as absolute instants. */
export function istDayBounds(now: Date = new Date()): IstDayBounds {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const dayPart = parts.find((p) => p.type === "day")?.value ?? "01";
  const day = `${year}-${month}-${dayPart}`;

  const start = new Date(`${day}T00:00:00+05:30`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

  return { day, start, end };
}

/**
 * Classify an open follow-up relative to IST day bounds.
 * Completed/cancelled tasks are not overdue/today/upcoming.
 */
export function classifyFollowUp(
  followUpAt: string | Date,
  status: FollowUpStatus,
  now: Date = new Date(),
): "overdue" | "today" | "upcoming" | "completed" | "cancelled" {
  if (status === "completed") return "completed";
  if (status === "cancelled") return "cancelled";

  const at = followUpAt instanceof Date ? followUpAt : new Date(followUpAt);
  const { start, end } = istDayBounds(now);

  if (at.getTime() < start.getTime()) return "overdue";
  if (at.getTime() < end.getTime()) return "today";
  return "upcoming";
}

export function canManageFollowUp(opts: {
  role: string;
  userId: string;
  assignedTo: string | null;
  createdBy: string | null;
}): boolean {
  if (opts.role === "admin" || opts.role === "procurement_manager") {
    return true;
  }
  return (
    opts.assignedTo === opts.userId || opts.createdBy === opts.userId
  );
}

/** Parse datetime-local value as IST wall time → ISO UTC string. */
export function datetimeLocalIstToIso(value: string): string | null {
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(trimmed)) return null;
  const base = trimmed.length === 16 ? `${trimmed}:00` : trimmed.slice(0, 19);
  const date = new Date(`${base}+05:30`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

/** Format an ISO instant for datetime-local in IST. */
export function isoToDatetimeLocalIst(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "00";

  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}
