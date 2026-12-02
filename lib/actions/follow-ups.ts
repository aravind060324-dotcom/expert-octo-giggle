"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { formString, type ActionResult } from "@/lib/actions/result";
import { requireWorkspace } from "@/lib/auth/workspace";
import {
  canManageFollowUp,
  datetimeLocalIstToIso,
} from "@/lib/domain/follow-up";
import { canMutateProcurement } from "@/lib/domain/permissions";
import { createNotification } from "@/lib/notifications/create";
import { commitmentRevisedDedupeKey } from "@/lib/notifications/dedupe";
import { createClient } from "@/lib/supabase/server";
import { followUpIdSchema } from "@/lib/validations/common";
import {
  completeFollowUpSchema,
  createFollowUpSchema,
  updateFollowUpSchema,
} from "@/lib/validations/follow-up";

export type { ActionResult };

function revalidateFollowUpPaths(opts: {
  followUpId?: string;
  supplierId?: string | null;
  purchaseOrderId?: string | null;
}) {
  revalidatePath("/follow-ups");
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
  if (opts.followUpId) {
    revalidatePath(`/follow-ups/${opts.followUpId}`);
  }
  if (opts.supplierId) {
    revalidatePath(`/suppliers/${opts.supplierId}`);
  }
  if (opts.purchaseOrderId) {
    revalidatePath(`/purchase-orders/${opts.purchaseOrderId}`);
  }
}

async function parseFollowUpAt(raw: string): Promise<string | null> {
  if (raw.includes("T") && !raw.includes("Z") && !raw.includes("+")) {
    return datetimeLocalIstToIso(raw);
  }
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export async function createFollowUpAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const workspace = await requireWorkspace();
  if (!canMutateProcurement(workspace.profile.role)) {
    return { error: "Viewers cannot create follow-ups." };
  }
  const parsed = createFollowUpSchema.safeParse({
    supplierId: formString(formData, "supplierId"),
    purchaseOrderId: formString(formData, "purchaseOrderId"),
    followUpAt: formString(formData, "followUpAt"),
    assignedTo: formString(formData, "assignedTo"),
    method: formString(formData, "method") || "phone",
    purpose: formString(formData, "purpose"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const followUpAt = await parseFollowUpAt(parsed.data.followUpAt);
  if (!followUpAt) {
    return { error: "Invalid follow-up date/time" };
  }

  const supabase = await createClient();
  const orgId = workspace.organization.id;

  const { data: supplier } = await supabase
    .from("suppliers")
    .select("id, name")
    .eq("id", parsed.data.supplierId)
    .eq("organization_id", orgId)
    .maybeSingle();

  if (!supplier) {
    return { error: "Supplier not found" };
  }

  let purchaseOrderId: string | null = parsed.data.purchaseOrderId || null;
  let poOwnerId: string | null = null;
  if (purchaseOrderId) {
    const { data: po } = await supabase
      .from("purchase_orders")
      .select("id, supplier_id, owner_id")
      .eq("id", purchaseOrderId)
      .eq("organization_id", orgId)
      .maybeSingle();

    if (!po) {
      return { error: "Purchase order not found" };
    }
    if (po.supplier_id !== supplier.id) {
      return { error: "Purchase order does not belong to this supplier" };
    }
    poOwnerId = po.owner_id;
  }

  const assignedTo =
    parsed.data.assignedTo ||
    (workspace.organization.auto_assign_follow_ups_to_po_owner !== false &&
    poOwnerId
      ? poOwnerId
      : null) ||
    workspace.organization.default_follow_up_assignee_id ||
    workspace.userId;

  const { data: task, error } = await supabase
    .from("follow_up_tasks")
    .insert({
      organization_id: orgId,
      supplier_id: supplier.id,
      purchase_order_id: purchaseOrderId,
      follow_up_at: followUpAt,
      assigned_to: assignedTo,
      method: parsed.data.method,
      purpose: parsed.data.purpose,
      status: "open",
      created_by: workspace.userId,
    })
    .select("id")
    .single();

  if (error || !task) {
    return { error: error?.message ?? "Could not create follow-up" };
  }

  await supabase.from("audit_logs").insert({
    organization_id: orgId,
    actor_id: workspace.userId,
    action: "follow_up.created",
    entity_type: "follow_up_task",
    entity_id: task.id,
    after_data: {
      supplier_id: supplier.id,
      purchase_order_id: purchaseOrderId,
      follow_up_at: followUpAt,
      assigned_to: assignedTo,
      purpose: parsed.data.purpose,
    },
  });

  if (assignedTo !== workspace.userId) {
    await createNotification(supabase, {
      organizationId: orgId,
      userId: assignedTo,
      type: "follow_up_assigned",
      title: `Follow-up assigned: ${supplier.name}`,
      body: parsed.data.purpose,
      entityType: "follow_up_task",
      entityId: task.id,
      dedupeKey: `follow_up_assigned:${task.id}`,
    });
  }

  revalidateFollowUpPaths({
    followUpId: task.id,
    supplierId: supplier.id,
    purchaseOrderId,
  });
  redirect(`/follow-ups/${task.id}`);
}

export async function updateFollowUpAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const workspace = await requireWorkspace();
  const parsed = updateFollowUpSchema.safeParse({
    followUpId: formString(formData, "followUpId"),
    supplierId: formString(formData, "supplierId"),
    purchaseOrderId: formString(formData, "purchaseOrderId"),
    followUpAt: formString(formData, "followUpAt"),
    assignedTo: formString(formData, "assignedTo"),
    method: formString(formData, "method") || "phone",
    purpose: formString(formData, "purpose"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const followUpAt = await parseFollowUpAt(parsed.data.followUpAt);
  if (!followUpAt) {
    return { error: "Invalid follow-up date/time" };
  }

  const supabase = await createClient();
  const orgId = workspace.organization.id;

  const { data: existing } = await supabase
    .from("follow_up_tasks")
    .select("*")
    .eq("id", parsed.data.followUpId)
    .eq("organization_id", orgId)
    .maybeSingle();

  if (!existing) {
    return { error: "Follow-up not found" };
  }
  if (existing.status !== "open") {
    return { error: "Only open follow-ups can be edited" };
  }
  if (
    !canManageFollowUp({
      role: workspace.profile.role,
      userId: workspace.userId,
      assignedTo: existing.assigned_to,
      createdBy: existing.created_by,
    })
  ) {
    return { error: "You can only edit follow-ups assigned to you." };
  }

  const assignedTo = parsed.data.assignedTo || existing.assigned_to;
  const purchaseOrderId = parsed.data.purchaseOrderId || null;

  const { error } = await supabase
    .from("follow_up_tasks")
    .update({
      supplier_id: parsed.data.supplierId,
      purchase_order_id: purchaseOrderId,
      follow_up_at: followUpAt,
      assigned_to: assignedTo,
      method: parsed.data.method,
      purpose: parsed.data.purpose,
    })
    .eq("id", existing.id)
    .eq("organization_id", orgId);

  if (error) {
    return { error: error.message };
  }

  await supabase.from("audit_logs").insert({
    organization_id: orgId,
    actor_id: workspace.userId,
    action: "follow_up.updated",
    entity_type: "follow_up_task",
    entity_id: existing.id,
    before_data: existing,
    after_data: {
      supplier_id: parsed.data.supplierId,
      purchase_order_id: purchaseOrderId,
      follow_up_at: followUpAt,
      assigned_to: assignedTo,
      purpose: parsed.data.purpose,
    },
  });

  revalidateFollowUpPaths({
    followUpId: existing.id,
    supplierId: parsed.data.supplierId,
    purchaseOrderId,
  });
  return { success: "Follow-up updated." };
}

export async function completeFollowUpAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const workspace = await requireWorkspace();
  const parsed = completeFollowUpSchema.safeParse({
    followUpId: formString(formData, "followUpId"),
    outcome: formString(formData, "outcome"),
    remarks: formString(formData, "remarks"),
    reviseCommitment: formString(formData, "reviseCommitment") === "on",
    newCommitmentDate: formString(formData, "newCommitmentDate"),
    commitmentReason: formString(formData, "commitmentReason"),
    scheduleNext: formString(formData, "scheduleNext") === "on",
    nextFollowUpAt: formString(formData, "nextFollowUpAt"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const supabase = await createClient();
  const orgId = workspace.organization.id;

  const { data: existing } = await supabase
    .from("follow_up_tasks")
    .select("*")
    .eq("id", parsed.data.followUpId)
    .eq("organization_id", orgId)
    .maybeSingle();

  if (!existing) {
    return { error: "Follow-up not found" };
  }
  if (existing.status !== "open") {
    return { error: "Follow-up is already closed" };
  }
  if (
    !canManageFollowUp({
      role: workspace.profile.role,
      userId: workspace.userId,
      assignedTo: existing.assigned_to,
      createdBy: existing.created_by,
    })
  ) {
    return { error: "You can only complete follow-ups assigned to you." };
  }

  let nextFollowUpAtIso: string | null = null;
  if (parsed.data.scheduleNext && parsed.data.nextFollowUpAt) {
    nextFollowUpAtIso = await parseFollowUpAt(parsed.data.nextFollowUpAt);
    if (!nextFollowUpAtIso) {
      return { error: "Invalid next follow-up date/time" };
    }
  }

  if (parsed.data.reviseCommitment) {
    if (!existing.purchase_order_id) {
      return {
        error: "Link a purchase order before revising a commitment date.",
      };
    }

    const { data: po } = await supabase
      .from("purchase_orders")
      .select("*")
      .eq("id", existing.purchase_order_id)
      .eq("organization_id", orgId)
      .maybeSingle();

    if (!po) {
      return { error: "Purchase order not found" };
    }
    if (po.status === "delivered" || po.status === "cancelled") {
      return { error: "Cannot revise commitment on a closed purchase order." };
    }
    if (parsed.data.newCommitmentDate === po.current_committed_delivery_date) {
      return { error: "New date must differ from the current commitment." };
    }

    const previousDate = po.current_committed_delivery_date;
    const newDate = parsed.data.newCommitmentDate!;
    const reason =
      parsed.data.commitmentReason ||
      `Revised from follow-up outcome: ${parsed.data.outcome}`;

    const { error: revisionError } = await supabase
      .from("commitment_revisions")
      .insert({
        organization_id: orgId,
        purchase_order_id: po.id,
        previous_date: previousDate,
        new_date: newDate,
        reason,
        changed_by: workspace.userId,
      });

    if (revisionError) {
      return { error: revisionError.message };
    }

    const { error: poUpdateError } = await supabase
      .from("purchase_orders")
      .update({ current_committed_delivery_date: newDate })
      .eq("id", po.id)
      .eq("organization_id", orgId);

    if (poUpdateError) {
      return { error: poUpdateError.message };
    }

    await supabase.from("audit_logs").insert({
      organization_id: orgId,
      actor_id: workspace.userId,
      action: "purchase_order.commitment_revised",
      entity_type: "purchase_order",
      entity_id: po.id,
      before_data: { current_committed_delivery_date: previousDate },
      after_data: {
        current_committed_delivery_date: newDate,
        reason,
        source: "follow_up_complete",
        follow_up_id: existing.id,
      },
    });

    await createNotification(supabase, {
      organizationId: orgId,
      userId: po.owner_id ?? workspace.userId,
      type: "commitment_revised",
      title: `Commitment revised on ${po.po_number}`,
      body: `New date ${newDate}: ${reason}`,
      entityType: "purchase_order",
      entityId: po.id,
      dedupeKey: commitmentRevisedDedupeKey(po.id, newDate),
    });
  }

  const { error: completeError } = await supabase
    .from("follow_up_tasks")
    .update({
      status: "completed",
      outcome: parsed.data.outcome,
      remarks: parsed.data.remarks || null,
      next_follow_up_at: nextFollowUpAtIso,
    })
    .eq("id", existing.id)
    .eq("organization_id", orgId);

  if (completeError) {
    return { error: completeError.message };
  }

  let nextTaskId: string | null = null;
  if (nextFollowUpAtIso) {
    const { data: nextTask, error: nextError } = await supabase
      .from("follow_up_tasks")
      .insert({
        organization_id: orgId,
        supplier_id: existing.supplier_id,
        purchase_order_id: existing.purchase_order_id,
        follow_up_at: nextFollowUpAtIso,
        assigned_to: existing.assigned_to ?? workspace.userId,
        method: existing.method,
        purpose: `Follow-up after: ${existing.purpose}`,
        status: "open",
        created_by: workspace.userId,
      })
      .select("id")
      .single();

    if (nextError) {
      return {
        error: `Completed, but next follow-up failed: ${nextError.message}`,
      };
    }
    nextTaskId = nextTask?.id ?? null;
  }

  await supabase.from("audit_logs").insert({
    organization_id: orgId,
    actor_id: workspace.userId,
    action: "follow_up.completed",
    entity_type: "follow_up_task",
    entity_id: existing.id,
    before_data: { status: existing.status },
    after_data: {
      outcome: parsed.data.outcome,
      remarks: parsed.data.remarks || null,
      next_follow_up_at: nextFollowUpAtIso,
      next_task_id: nextTaskId,
      revised_commitment: parsed.data.reviseCommitment,
    },
  });

  revalidateFollowUpPaths({
    followUpId: existing.id,
    supplierId: existing.supplier_id,
    purchaseOrderId: existing.purchase_order_id,
  });
  if (nextTaskId) {
    revalidatePath(`/follow-ups/${nextTaskId}`);
  }

  return {
    success: nextTaskId
      ? "Follow-up completed and next task scheduled."
      : "Follow-up completed.",
  };
}

export async function cancelFollowUpAction(
  followUpId: string,
): Promise<ActionResult> {
  const parsed = followUpIdSchema.safeParse({ followUpId });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid follow-up id" };
  }

  const workspace = await requireWorkspace();
  const supabase = await createClient();
  const orgId = workspace.organization.id;

  const { data: existing } = await supabase
    .from("follow_up_tasks")
    .select("*")
    .eq("id", parsed.data.followUpId)
    .eq("organization_id", orgId)
    .maybeSingle();

  if (!existing) {
    return { error: "Follow-up not found" };
  }
  if (existing.status !== "open") {
    return { error: "Follow-up is already closed" };
  }
  if (
    !canManageFollowUp({
      role: workspace.profile.role,
      userId: workspace.userId,
      assignedTo: existing.assigned_to,
      createdBy: existing.created_by,
    })
  ) {
    return { error: "You can only cancel follow-ups assigned to you." };
  }

  const { error } = await supabase
    .from("follow_up_tasks")
    .update({ status: "cancelled" })
    .eq("id", existing.id)
    .eq("organization_id", orgId);

  if (error) {
    return { error: error.message };
  }

  await supabase.from("audit_logs").insert({
    organization_id: orgId,
    actor_id: workspace.userId,
    action: "follow_up.cancelled",
    entity_type: "follow_up_task",
    entity_id: existing.id,
    before_data: { status: existing.status },
    after_data: { status: "cancelled" },
  });

  revalidateFollowUpPaths({
    followUpId: existing.id,
    supplierId: existing.supplier_id,
    purchaseOrderId: existing.purchase_order_id,
  });
  return { success: "Follow-up cancelled." };
}
