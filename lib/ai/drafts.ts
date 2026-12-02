/**
 * Follow-up message drafts from PO + history context.
 * Uses templates by default; optional LLM polish when AI_API_KEY is set.
 */

import { completeChat } from "@/lib/ai/llm";
import { formatDate } from "@/lib/format";

export type DraftContext = {
  supplierName: string;
  poNumber: string;
  materialSummary?: string | null;
  currentCommitmentDate: string;
  originalCommitmentDate: string;
  statusLabel: string;
  pendingQuantity: number;
  overdue: boolean;
  lastFollowUpOutcome?: string | null;
  revisionCount?: number;
};

export function buildFollowUpDraftTemplate(ctx: DraftContext): string {
  const materials = ctx.materialSummary?.trim() || "the ordered materials";
  const commitment = formatDate(ctx.currentCommitmentDate);
  const greeting = `Dear ${ctx.supplierName} team,`;

  if (ctx.overdue) {
    return [
      greeting,
      "",
      `This is a follow-up on purchase order ${ctx.poNumber} for ${materials}.`,
      `The current committed delivery date of ${commitment} has passed and ${ctx.pendingQuantity} quantity remains pending (status: ${ctx.statusLabel}).`,
      "",
      "Please confirm:",
      "1) Revised dispatch / delivery date",
      "2) Quantity planned for the next shipment",
      "3) Any blockers we should escalate internally",
      "",
      "Kind regards,",
      "Procurement",
    ].join("\n");
  }

  return [
    greeting,
    "",
    `Please confirm the delivery commitment for purchase order ${ctx.poNumber} (${materials}).`,
    `Current committed date: ${commitment} (original: ${formatDate(ctx.originalCommitmentDate)}).`,
    `Open quantity: ${ctx.pendingQuantity}. Workflow status: ${ctx.statusLabel}.`,
    ctx.revisionCount && ctx.revisionCount > 0
      ? `Note: this commitment has been revised ${ctx.revisionCount} time(s).`
      : null,
    ctx.lastFollowUpOutcome
      ? `Last recorded outcome: ${ctx.lastFollowUpOutcome}.`
      : null,
    "",
    "Kindly reply with confirmation or an updated date with reason.",
    "",
    "Kind regards,",
    "Procurement",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function buildFollowUpDraft(
  ctx: DraftContext,
): Promise<{ draft: string; source: "template" | "llm" }> {
  const template = buildFollowUpDraftTemplate(ctx);
  const polished = await completeChat({
    system:
      "You write concise supplier follow-up emails for manufacturing procurement. Keep factual, polite, and actionable. Do not invent dates or quantities. Return only the message body.",
    user: `Improve this draft slightly for clarity without changing facts:\n\n${template}`,
  });

  if (polished) {
    return { draft: polished.trim(), source: "llm" };
  }
  return { draft: template, source: "template" };
}
