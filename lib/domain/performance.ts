/**
 * Supplier performance helpers — OTD, delay, revisions, pending orders.
 * Shared by dashboard, performance reports, and supplier detail (PERF-08).
 */

export type PerformancePeriod = "all" | "month" | "quarter" | "year";

export type CompletedOrderForPerformance = {
  originalCommittedDeliveryDate: string | Date;
  currentCommittedDeliveryDate: string | Date;
  actualDeliveryDate: string | Date;
  /** When the delivery completed (receipt) — used for period filters. */
  completedAt?: string | Date;
  cancelled?: boolean;
  /** Workflow status; only delivered counts as completed. */
  status?: string;
};

export type PerformanceSummary = {
  eligibleCompletedCount: number;
  originalOnTimeCount: number;
  latestOnTimeCount: number;
  lateCount: number;
  originalOnTimePercent: number | null;
  latestOnTimePercent: number | null;
  /** Mean delay days among late deliveries; 0 when all on-time; null when no eligible. */
  averageDelayDays: number | null;
};

export type SupplierPerformanceMetrics = PerformanceSummary & {
  supplierId: string;
  supplierName: string;
  revisionCount: number;
  pendingOrderCount: number;
};

export type PeriodBounds = {
  period: PerformancePeriod;
  /** Inclusive start YYYY-MM-DD in org calendar (IST). Null when period=all. */
  startDate: string | null;
  /** Exclusive end YYYY-MM-DD. Null when period=all. */
  endDate: string | null;
  label: string;
};

function toDateOnly(value: string | Date): Date {
  if (value instanceof Date) {
    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const date = new Date(value);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function formatYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Calendar day in Asia/Kolkata as a local Date (Y/M/D only). */
export function istCalendarDate(now: Date = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = Number(parts.find((p) => p.type === "year")?.value ?? "1970");
  const month = Number(parts.find((p) => p.type === "month")?.value ?? "01");
  const day = Number(parts.find((p) => p.type === "day")?.value ?? "01");
  return new Date(year, month - 1, day);
}

/**
 * Month / quarter / year bounds in IST calendar dates (PERF-06).
 * endDate is exclusive.
 */
export function periodBounds(
  period: PerformancePeriod,
  now: Date = new Date(),
): PeriodBounds {
  const today = istCalendarDate(now);

  if (period === "all") {
    return {
      period,
      startDate: null,
      endDate: null,
      label: "All time",
    };
  }

  if (period === "month") {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    const end = new Date(today.getFullYear(), today.getMonth() + 1, 1);
    const label = start.toLocaleString("en-GB", {
      month: "long",
      year: "numeric",
    });
    return {
      period,
      startDate: formatYmd(start),
      endDate: formatYmd(end),
      label,
    };
  }

  if (period === "quarter") {
    const quarterIndex = Math.floor(today.getMonth() / 3);
    const start = new Date(today.getFullYear(), quarterIndex * 3, 1);
    const end = new Date(today.getFullYear(), quarterIndex * 3 + 3, 1);
    return {
      period,
      startDate: formatYmd(start),
      endDate: formatYmd(end),
      label: `Q${quarterIndex + 1} ${today.getFullYear()}`,
    };
  }

  const start = new Date(today.getFullYear(), 0, 1);
  const end = new Date(today.getFullYear() + 1, 0, 1);
  return {
    period,
    startDate: formatYmd(start),
    endDate: formatYmd(end),
    label: String(today.getFullYear()),
  };
}

export function dayDiff(later: string | Date, earlier: string | Date): number {
  const ms = toDateOnly(later).getTime() - toDateOnly(earlier).getTime();
  return Math.round(ms / (1000 * 60 * 60 * 24));
}

/**
 * Completed = delivered with a receipt date; cancelled never eligible (PERF-02, PERF-03).
 */
export function isEligibleCompleted(
  order: CompletedOrderForPerformance,
): boolean {
  if (order.cancelled) return false;
  if (order.status && order.status !== "delivered") return false;
  if (!order.actualDeliveryDate) return false;
  return true;
}

function inPeriod(
  completedAt: string | Date | undefined,
  bounds: PeriodBounds,
): boolean {
  if (!bounds.startDate || !bounds.endDate) return true;
  if (!completedAt) return false;
  const day = formatYmd(toDateOnly(completedAt));
  return day >= bounds.startDate && day < bounds.endDate;
}

export function filterOrdersForPeriod(
  orders: CompletedOrderForPerformance[],
  bounds: PeriodBounds,
): CompletedOrderForPerformance[] {
  return orders.filter(
    (order) =>
      isEligibleCompleted(order) &&
      inPeriod(order.completedAt ?? order.actualDeliveryDate, bounds),
  );
}

/**
 * OTD and delay from completed eligible orders.
 * Cancelled and non-delivered are excluded (PERF-01 / PERF-02 / PERF-03).
 */
export function summarizePerformance(
  orders: CompletedOrderForPerformance[],
  bounds: PeriodBounds = periodBounds("all"),
): PerformanceSummary {
  const eligible = filterOrdersForPeriod(orders, bounds);
  const count = eligible.length;

  if (count === 0) {
    return {
      eligibleCompletedCount: 0,
      originalOnTimeCount: 0,
      latestOnTimeCount: 0,
      lateCount: 0,
      originalOnTimePercent: null,
      latestOnTimePercent: null,
      averageDelayDays: null,
    };
  }

  const originalOnTimeCount = eligible.filter(
    (order) =>
      dayDiff(order.actualDeliveryDate, order.originalCommittedDeliveryDate) <=
      0,
  ).length;

  const latestOnTimeCount = eligible.filter(
    (order) =>
      dayDiff(order.actualDeliveryDate, order.currentCommittedDeliveryDate) <=
      0,
  ).length;

  const lateDelays = eligible
    .map((order) =>
      Math.max(
        0,
        dayDiff(order.actualDeliveryDate, order.currentCommittedDeliveryDate),
      ),
    )
    .filter((days) => days > 0);

  const lateCount = lateDelays.length;
  const averageDelayDays =
    lateCount === 0
      ? 0
      : lateDelays.reduce((sum, days) => sum + days, 0) / lateCount;

  return {
    eligibleCompletedCount: count,
    originalOnTimeCount,
    latestOnTimeCount,
    lateCount,
    originalOnTimePercent: (originalOnTimeCount / count) * 100,
    latestOnTimePercent: (latestOnTimeCount / count) * 100,
    averageDelayDays,
  };
}

/** Display helper — never shows 0% / NaN when there is no sample (PERF-01, SUP-05). */
export function formatPercent(
  value: number | null | undefined,
  digits = 0,
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  return `${value.toFixed(digits)}%`;
}

export function formatDelayDays(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(1);
}

/**
 * Pick actual delivery date from receipt rows (PERF-09).
 * Uses the latest non-null receipt_date.
 */
export function resolveActualDeliveryDate(
  receiptDates: Array<string | Date | null | undefined>,
  fallback?: string | Date | null,
): string | null {
  let latest: Date | null = null;
  for (const value of receiptDates) {
    if (!value) continue;
    const date = toDateOnly(value);
    if (!latest || date.getTime() > latest.getTime()) {
      latest = date;
    }
  }
  if (latest) return formatYmd(latest);
  if (fallback) return formatYmd(toDateOnly(fallback));
  return null;
}

export function parsePerformancePeriod(
  value: string | null | undefined,
): PerformancePeriod {
  if (value === "month" || value === "quarter" || value === "year") {
    return value;
  }
  return "all";
}
