/**
 * Follow-up schedule recommendations — always require human accept/edit.
 */

import type { PoRiskScore } from "@/lib/ai/risk";
import { istCalendarDate } from "@/lib/domain/performance";

export type FollowUpRecommendation = {
  purchaseOrderId: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  suggestedFollowUpAtIso: string;
  suggestedAssigneeId: string | null;
  purpose: string;
  rationale: string;
  riskScore: number;
  riskBand: string;
};

function addDaysIst(base: Date, days: number): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

function toIstNoonIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return new Date(`${y}-${m}-${day}T10:00:00+05:30`).toISOString();
}

/**
 * Suggest next follow-up timing from risk band.
 * Critical/high → tomorrow (or today if overdue); medium → +2 days; else +4.
 */
export function suggestFollowUpSchedule(opts: {
  risk: PoRiskScore;
  ownerId: string | null;
  defaultAssigneeId?: string | null;
  today?: Date;
}): FollowUpRecommendation {
  const today = opts.today ?? istCalendarDate();
  let offset = 4;
  if (opts.risk.overdue || opts.risk.band === "critical") offset = 0;
  else if (opts.risk.band === "high") offset = 1;
  else if (opts.risk.band === "medium") offset = 2;

  const when = addDaysIst(today, offset);
  const assignee =
    opts.ownerId || opts.defaultAssigneeId || null;

  return {
    purchaseOrderId: opts.risk.poId,
    poNumber: opts.risk.poNumber,
    supplierId: opts.risk.supplierId,
    supplierName: opts.risk.supplierName,
    suggestedFollowUpAtIso: toIstNoonIso(when),
    suggestedAssigneeId: assignee,
    purpose: opts.risk.overdue
      ? `Chase overdue delivery for ${opts.risk.poNumber}`
      : `Confirm commitment for ${opts.risk.poNumber}`,
    rationale: [
      `Risk ${opts.risk.band} (${opts.risk.score})`,
      ...opts.risk.reasons.slice(0, 3),
    ].join(" · "),
    riskScore: opts.risk.score,
    riskBand: opts.risk.band,
  };
}

export function buildFollowUpRecommendations(
  risks: PoRiskScore[],
  opts: {
    ownerByPoId: Map<string, string | null>;
    defaultAssigneeId?: string | null;
    minScore?: number;
    today?: Date;
  },
): FollowUpRecommendation[] {
  const minScore = opts.minScore ?? 40;
  return risks
    .filter((r) => r.score >= minScore)
    .slice(0, 25)
    .map((risk) =>
      suggestFollowUpSchedule({
        risk,
        ownerId: opts.ownerByPoId.get(risk.poId) ?? null,
        defaultAssigneeId: opts.defaultAssigneeId,
        today: opts.today,
      }),
    );
}
