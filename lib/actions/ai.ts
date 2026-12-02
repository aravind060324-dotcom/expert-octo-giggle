"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { formString, type ActionResult } from "@/lib/actions/result";
import { answerProcurementQuestion } from "@/lib/ai/assistant";
import { buildFollowUpDraft } from "@/lib/ai/drafts";
import { loadInsightsBundle } from "@/lib/ai/insights-data";
import { requireWorkspace } from "@/lib/auth/workspace";
import { canMutateProcurement } from "@/lib/domain/permissions";
import { PO_STATUS_LABELS, type PoStatus } from "@/lib/domain/po-status";
import { poPendingQuantity } from "@/lib/domain/quantities";
import { isOverdue } from "@/lib/domain/overdue";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

export type { ActionResult };

const resolveSchema = z.object({
  recommendationId: z.string().uuid(),
  status: z.enum(["accepted", "edited", "dismissed"]),
});

export async function generateFollowUpDraftAction(
  purchaseOrderId: string,
): Promise<ActionResult & { draft?: string; source?: string }> {
  const workspace = await requireWorkspace();
  const supabase = await createClient();

  const { data: po } = await supabase
    .from("purchase_orders")
    .select(
      "*, suppliers(name), purchase_order_items(material, quantity_ordered, quantity_received), commitment_revisions(id)",
    )
    .eq("id", purchaseOrderId)
    .eq("organization_id", workspace.organization.id)
    .maybeSingle();

  if (!po) return { error: "Purchase order not found" };

  const items = (po.purchase_order_items ?? []) as Array<{
    material: string;
    quantity_ordered: number;
    quantity_received: number;
  }>;
  const pending = poPendingQuantity(
    items.map((line) => ({
      orderedQuantity: Number(line.quantity_ordered),
      receivedQuantity: Number(line.quantity_received),
    })),
  );
  const overdue = isOverdue({
    currentCommittedDeliveryDate: po.current_committed_delivery_date,
    pendingQuantity: pending,
    status: po.status as PoStatus,
  });

  const result = await buildFollowUpDraft({
    supplierName: (po.suppliers as { name?: string } | null)?.name ?? "Supplier",
    poNumber: po.po_number,
    materialSummary: items.map((i) => i.material).filter(Boolean).join(", "),
    currentCommitmentDate: po.current_committed_delivery_date,
    originalCommitmentDate: po.original_committed_delivery_date,
    statusLabel: PO_STATUS_LABELS[po.status as PoStatus] ?? po.status,
    pendingQuantity: pending,
    overdue,
    revisionCount: Array.isArray(po.commitment_revisions)
      ? po.commitment_revisions.length
      : 0,
  });

  await supabase.from("ai_recommendations").insert({
    organization_id: workspace.organization.id,
    kind: "follow_up_draft",
    status: "pending",
    entity_type: "purchase_order",
    entity_id: po.id,
    title: `Draft for ${po.po_number}`,
    rationale: `Source: ${result.source}`,
    payload: { draft: result.draft, source: result.source },
    created_by: workspace.userId,
  });

  return {
    success: "Draft generated — review before sending.",
    draft: result.draft,
    source: result.source,
  };
}

export async function persistFollowUpRecommendationAction(
  formData: FormData,
): Promise<void> {
  const workspace = await requireWorkspace();
  if (!canMutateProcurement(workspace.profile.role)) return;

  const payloadRaw = formString(formData, "payload");
  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(payloadRaw) as Record<string, unknown>;
  } catch {
    return;
  }

  const supabase = await createClient();
  await supabase.from("ai_recommendations").insert({
    organization_id: workspace.organization.id,
    kind: "follow_up_schedule",
    status: "pending",
    entity_type: "purchase_order",
    entity_id: String(payload.purchaseOrderId ?? ""),
    title: String(payload.purpose ?? "Follow-up suggestion"),
    rationale: String(payload.rationale ?? ""),
    payload,
    created_by: workspace.userId,
  });

  revalidatePath("/insights");
}

export async function resolveRecommendationAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const workspace = await requireWorkspace();
  if (!canMutateProcurement(workspace.profile.role)) {
    return { error: "Viewers cannot resolve recommendations." };
  }

  const parsed = resolveSchema.safeParse({
    recommendationId: formString(formData, "recommendationId"),
    status: formString(formData, "status"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const supabase = await createClient();
  const { data: row } = await supabase
    .from("ai_recommendations")
    .select("*")
    .eq("id", parsed.data.recommendationId)
    .eq("organization_id", workspace.organization.id)
    .maybeSingle();

  if (!row) return { error: "Recommendation not found" };
  if (row.status !== "pending") {
    return { error: "Recommendation already resolved" };
  }

  const { error } = await supabase
    .from("ai_recommendations")
    .update({
      status: parsed.data.status,
      resolved_by: workspace.userId,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", row.id);

  if (error) return { error: error.message };

  // Accept schedule → create follow-up (human confirmed; still editable via form values)
  if (
    parsed.data.status === "accepted" &&
    row.kind === "follow_up_schedule" &&
    row.payload
  ) {
    const payload = row.payload as {
      purchaseOrderId?: string;
      supplierId?: string;
      suggestedFollowUpAtIso?: string;
      suggestedAssigneeId?: string | null;
      purpose?: string;
    };

    if (
      payload.purchaseOrderId &&
      payload.supplierId &&
      payload.suggestedFollowUpAtIso
    ) {
      await supabase.from("follow_up_tasks").insert({
        organization_id: workspace.organization.id,
        supplier_id: payload.supplierId,
        purchase_order_id: payload.purchaseOrderId,
        follow_up_at: payload.suggestedFollowUpAtIso,
        assigned_to:
          payload.suggestedAssigneeId ||
          workspace.organization.default_follow_up_assignee_id ||
          workspace.userId,
        method: "phone",
        purpose: payload.purpose || `Follow-up for PO`,
        status: "open",
        created_by: workspace.userId,
      });
      revalidatePath("/follow-ups");
    }
  }

  await supabase.from("audit_logs").insert({
    organization_id: workspace.organization.id,
    actor_id: workspace.userId,
    action: `ai_recommendation.${parsed.data.status}`,
    entity_type: "ai_recommendation",
    entity_id: row.id,
    after_data: { kind: row.kind, status: parsed.data.status },
  });

  revalidatePath("/insights");
  return { success: `Recommendation ${parsed.data.status}.` };
}

export async function askAssistantAction(
  _prev: ActionResult & { answer?: string },
  formData: FormData,
): Promise<ActionResult & { answer?: string }> {
  const workspace = await requireWorkspace();
  const question = formString(formData, "question").trim();
  if (question.length < 2) {
    return { error: "Ask a question about your procurement data." };
  }

  const supabase = await createClient();
  const insights = await loadInsightsBundle(supabase, {
    defaultAssigneeId: workspace.organization.default_follow_up_assignee_id,
  });

  const result = await answerProcurementQuestion(question, {
    organizationName: workspace.organization.name,
    overduePos: insights.overduePos,
    openFollowUpsToday: insights.followUpsToday,
    openFollowUpsOverdue: insights.followUpsOverdue,
    topRisks: insights.rankedRisks.slice(0, 15),
    patterns: insights.patterns.slice(0, 10),
    productionImpact: insights.productionImpact,
  });

  await supabase.from("assistant_messages").insert([
    {
      organization_id: workspace.organization.id,
      user_id: workspace.userId,
      role: "user",
      content: question,
      citations: [],
    },
    {
      organization_id: workspace.organization.id,
      user_id: workspace.userId,
      role: "assistant",
      content: result.answer,
      citations: result.citations,
    },
  ]);

  revalidatePath("/assistant");
  return {
    success: `Answered via ${result.source}`,
    answer: result.answer,
  };
}

export async function acceptRecommendationRedirectAction(
  formData: FormData,
): Promise<void> {
  const result = await resolveRecommendationAction({}, formData);
  if (result.error) {
    redirect(`/insights?error=${encodeURIComponent(result.error)}`);
  }
  redirect("/insights?resolved=1");
}
