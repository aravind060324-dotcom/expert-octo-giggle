/**
 * Org-scoped procurement assistant.
 * Answers from retrieved org facts only; never invents other tenants' data.
 */

import { completeChat } from "@/lib/ai/llm";
import type { PoRiskScore } from "@/lib/ai/risk";
import type { SupplierDelayPattern } from "@/lib/ai/patterns";
import { formatDate } from "@/lib/format";

export type AssistantCitation = {
  type: "purchase_order" | "supplier" | "follow_up" | "metric";
  id?: string;
  label: string;
};

export type AssistantContext = {
  organizationName: string;
  overduePos: Array<{ poNumber: string; supplierName: string; commitment: string }>;
  openFollowUpsToday: number;
  openFollowUpsOverdue: number;
  topRisks: PoRiskScore[];
  patterns: SupplierDelayPattern[];
  productionImpact: PoRiskScore[];
};

export function buildDeterministicAnswer(
  question: string,
  ctx: AssistantContext,
): { answer: string; citations: AssistantCitation[] } {
  const q = question.toLowerCase();
  const citations: AssistantCitation[] = [];

  if (/overdue|late|delay/.test(q)) {
    const lines = ctx.overduePos.slice(0, 8).map((po) => {
      citations.push({
        type: "purchase_order",
        label: po.poNumber,
      });
      return `• ${po.poNumber} (${po.supplierName}) — commitment ${formatDate(po.commitment)}`;
    });
    return {
      answer:
        lines.length === 0
          ? "No overdue open purchase orders in the current org snapshot."
          : `Overdue open POs (${ctx.overduePos.length}):\n${lines.join("\n")}`,
      citations,
    };
  }

  if (/risk|at risk|score/.test(q)) {
    const lines = ctx.topRisks.slice(0, 8).map((r) => {
      citations.push({ type: "purchase_order", id: r.poId, label: r.poNumber });
      return `• ${r.poNumber} — ${r.band} (${r.score}) · ${r.supplierName}`;
    });
    return {
      answer:
        lines.length === 0
          ? "No elevated-risk open POs right now."
          : `Highest delay-risk POs:\n${lines.join("\n")}`,
      citations,
    };
  }

  if (/follow-?up/.test(q)) {
    return {
      answer: `Open follow-ups: ${ctx.openFollowUpsToday} due today, ${ctx.openFollowUpsOverdue} overdue (org-scoped).`,
      citations: [{ type: "metric", label: "follow_up_queue" }],
    };
  }

  if (/pattern|supplier performance|recurring/.test(q)) {
    const lines = ctx.patterns.slice(0, 6).map((p) => {
      citations.push({ type: "supplier", id: p.supplierId, label: p.supplierName });
      return `• ${p.supplierName}: ${p.insight} (n=${p.sampleSize})`;
    });
    return {
      answer:
        lines.length === 0
          ? "Not enough completed deliveries yet for pattern analysis."
          : `Supplier delay patterns:\n${lines.join("\n")}`,
      citations,
    };
  }

  if (/critical|production|impact/.test(q)) {
    const lines = ctx.productionImpact.slice(0, 8).map((r) => {
      citations.push({ type: "purchase_order", id: r.poId, label: r.poNumber });
      return `• ${r.poNumber} (${r.supplierName}) — ${r.materialSummary ?? "materials"} · risk ${r.band}`;
    });
    return {
      answer:
        lines.length === 0
          ? "No critical/high POs currently flagged for production impact."
          : `Production impact alerts:\n${lines.join("\n")}`,
      citations,
    };
  }

  return {
    answer: [
      `I can answer org-scoped questions for ${ctx.organizationName} about:`,
      "• overdue POs",
      "• delay risk rankings",
      "• follow-up queue",
      "• supplier delay patterns",
      "• production impact alerts",
      "",
      "Ask one of those, or open Insights for the full ranked view. I will not change commitments without your confirmation.",
    ].join("\n"),
    citations: [],
  };
}

export async function answerProcurementQuestion(
  question: string,
  ctx: AssistantContext,
): Promise<{ answer: string; citations: AssistantCitation[]; source: "rules" | "llm" }> {
  const deterministic = buildDeterministicAnswer(question, ctx);

  const llm = await completeChat({
    system: [
      "You are VendorTrack's procurement assistant.",
      "Answer ONLY using the provided org facts. If unknown, say so.",
      "Never invent PO numbers, dates, or other companies' data.",
      "Never silently change commitments; advise users to confirm in the UI.",
      "Be concise.",
    ].join(" "),
    user: [
      `Org: ${ctx.organizationName}`,
      `Question: ${question}`,
      "",
      "Facts:",
      deterministic.answer,
      "",
      `Top risks JSON: ${JSON.stringify(ctx.topRisks.slice(0, 5))}`,
      `Patterns JSON: ${JSON.stringify(ctx.patterns.slice(0, 5))}`,
    ].join("\n"),
  });

  if (llm) {
    return { answer: llm, citations: deterministic.citations, source: "llm" };
  }
  return { ...deterministic, source: "rules" };
}
