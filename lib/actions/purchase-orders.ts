"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { formString, type ActionResult } from "@/lib/actions/result";

export type { ActionResult };
import { requireWorkspace } from "@/lib/auth/workspace";
import {
  canEditPurchaseOrder,
  canMutateProcurement,
} from "@/lib/domain/permissions";
import {
  canTransitionTo,
  type PoStatus,
  statusAfterReceipt,
} from "@/lib/domain/po-status";
import {
  transitionContextFromLines,
  type LineQuantities,
} from "@/lib/domain/quantities";
import { createNotification } from "@/lib/notifications/create";
import { commitmentRevisedDedupeKey } from "@/lib/notifications/dedupe";
import { createClient } from "@/lib/supabase/server";
import { recordDeliverySchema } from "@/lib/validations/delivery";
import {
  createPurchaseOrderSchema,
  reviseCommitmentSchema,
  transitionStatusSchema,
  updatePurchaseOrderSchema,
} from "@/lib/validations/purchase-order";

function parseCreateLines(formData: FormData) {
  const materials = formData.getAll("lineMaterial");
  const partNumbers = formData.getAll("linePartNumber");
  const descriptions = formData.getAll("lineDescription");
  const quantities = formData.getAll("lineQuantity");
  const uoms = formData.getAll("lineUom");
  const prices = formData.getAll("lineUnitPrice");

  return materials.map((_, index) => ({
    material: String(materials[index] ?? ""),
    partNumber: String(partNumbers[index] ?? ""),
    description: String(descriptions[index] ?? ""),
    quantityOrdered: String(quantities[index] ?? ""),
    uom: String(uoms[index] ?? "pcs") || "pcs",
    unitPrice: String(prices[index] ?? ""),
  }));
}

async function loadPoLines(
  purchaseOrderId: string,
  organizationId: string,
): Promise<LineQuantities[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("purchase_order_items")
    .select("quantity_ordered, quantity_received")
    .eq("purchase_order_id", purchaseOrderId)
    .eq("organization_id", organizationId);

  return (data ?? []).map((line) => ({
    orderedQuantity: Number(line.quantity_ordered),
    receivedQuantity: Number(line.quantity_received),
  }));
}

export async function createPurchaseOrderAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const workspace = await requireWorkspace();
  if (!canMutateProcurement(workspace.profile.role)) {
    return { error: "Viewers cannot create purchase orders." };
  }
  const parsed = createPurchaseOrderSchema.safeParse({
    supplierId: formString(formData, "supplierId"),
    poNumber: formString(formData, "poNumber"),
    poDate: formString(formData, "poDate"),
    committedDeliveryDate: formString(formData, "committedDeliveryDate"),
    priority: formString(formData, "priority") || "medium",
    ownerId: formString(formData, "ownerId"),
    notes: formString(formData, "notes"),
    lines: parseCreateLines(formData),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const supabase = await createClient();

  const { data: supplier } = await supabase
    .from("suppliers")
    .select("id, status")
    .eq("id", parsed.data.supplierId)
    .eq("organization_id", workspace.organization.id)
    .maybeSingle();

  if (!supplier) {
    return { error: "Supplier not found" };
  }
  if (supplier.status !== "active") {
    return { error: "Cannot create a PO against an inactive supplier" };
  }

  const { data: po, error: poError } = await supabase
    .from("purchase_orders")
    .insert({
      organization_id: workspace.organization.id,
      supplier_id: parsed.data.supplierId,
      po_number: parsed.data.poNumber,
      po_date: parsed.data.poDate,
      original_committed_delivery_date: parsed.data.committedDeliveryDate,
      current_committed_delivery_date: parsed.data.committedDeliveryDate,
      priority: parsed.data.priority,
      owner_id:
        parsed.data.ownerId ||
        workspace.organization.default_po_owner_id ||
        workspace.userId,
      status: "created",
      notes: parsed.data.notes || null,
    })
    .select("id")
    .single();

  if (poError || !po) {
    if (poError?.code === "23505") {
      return { error: "A purchase order with this number already exists." };
    }
    return { error: poError?.message ?? "Could not create purchase order" };
  }

  const lineRows = parsed.data.lines.map((line) => ({
    organization_id: workspace.organization.id,
    purchase_order_id: po.id,
    material: line.material,
    part_number: line.partNumber || null,
    description: line.description || null,
    quantity_ordered: line.quantityOrdered,
    quantity_received: 0,
    uom: line.uom || "pcs",
    unit_price:
      line.unitPrice === "" || line.unitPrice === undefined
        ? null
        : Number(line.unitPrice),
  }));

  const { error: linesError } = await supabase
    .from("purchase_order_items")
    .insert(lineRows);

  if (linesError) {
    await supabase.from("purchase_orders").delete().eq("id", po.id);
    return { error: linesError.message };
  }

  await supabase.from("audit_logs").insert({
    organization_id: workspace.organization.id,
    actor_id: workspace.userId,
    action: "purchase_order.created",
    entity_type: "purchase_order",
    entity_id: po.id,
    after_data: {
      po_number: parsed.data.poNumber,
      supplier_id: parsed.data.supplierId,
      line_count: lineRows.length,
    },
  });

  revalidatePath("/purchase-orders");
  redirect(`/purchase-orders/${po.id}`);
}

export async function updatePurchaseOrderAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const workspace = await requireWorkspace();
  const purchaseOrderId = formString(formData, "purchaseOrderId");
  if (!purchaseOrderId) {
    return { error: "Missing purchase order id" };
  }

  const parsed = updatePurchaseOrderSchema.safeParse({
    supplierId: formString(formData, "supplierId"),
    poNumber: formString(formData, "poNumber"),
    poDate: formString(formData, "poDate"),
    priority: formString(formData, "priority") || "medium",
    ownerId: formString(formData, "ownerId"),
    notes: formString(formData, "notes"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("purchase_orders")
    .select("*")
    .eq("id", purchaseOrderId)
    .eq("organization_id", workspace.organization.id)
    .maybeSingle();

  if (!existing) {
    return { error: "Purchase order not found" };
  }
  if (existing.status === "cancelled" || existing.status === "delivered") {
    return { error: "Closed purchase orders cannot be edited." };
  }
  if (
    !canEditPurchaseOrder({
      role: workspace.profile.role,
      userId: workspace.userId,
      ownerId: existing.owner_id,
    })
  ) {
    return { error: "You can only edit purchase orders assigned to you." };
  }

  const { error } = await supabase
    .from("purchase_orders")
    .update({
      supplier_id: parsed.data.supplierId,
      po_number: parsed.data.poNumber,
      po_date: parsed.data.poDate,
      priority: parsed.data.priority,
      owner_id: parsed.data.ownerId || null,
      notes: parsed.data.notes || null,
      // original_committed_delivery_date intentionally never updated
    })
    .eq("id", purchaseOrderId)
    .eq("organization_id", workspace.organization.id);

  if (error) {
    if (error.code === "23505") {
      return { error: "A purchase order with this number already exists." };
    }
    return { error: error.message };
  }

  await supabase.from("audit_logs").insert({
    organization_id: workspace.organization.id,
    actor_id: workspace.userId,
    action: "purchase_order.updated",
    entity_type: "purchase_order",
    entity_id: purchaseOrderId,
    before_data: existing,
    after_data: parsed.data,
  });

  revalidatePath("/purchase-orders");
  revalidatePath(`/purchase-orders/${purchaseOrderId}`);
  return { success: "Purchase order saved." };
}

export async function transitionPurchaseOrderStatusAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const workspace = await requireWorkspace();
  const parsed = transitionStatusSchema.safeParse({
    purchaseOrderId: formString(formData, "purchaseOrderId"),
    status: formString(formData, "status"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid status" };
  }

  const supabase = await createClient();
  const { data: po } = await supabase
    .from("purchase_orders")
    .select("id, status")
    .eq("id", parsed.data.purchaseOrderId)
    .eq("organization_id", workspace.organization.id)
    .maybeSingle();

  if (!po) {
    return { error: "Purchase order not found" };
  }

  const lines = await loadPoLines(
    parsed.data.purchaseOrderId,
    workspace.organization.id,
  );
  const ctx = transitionContextFromLines(lines);
  const current = po.status as PoStatus;
  const target = parsed.data.status as PoStatus;

  if (!canTransitionTo(current, target, ctx)) {
    return {
      error: `Cannot change status from ${current} to ${target} with current quantities.`,
    };
  }

  if (target === "delivered" && !ctx.isFullyDelivered) {
    return { error: "Cannot mark delivered while quantity is still pending." };
  }

  const { error } = await supabase
    .from("purchase_orders")
    .update({ status: target })
    .eq("id", parsed.data.purchaseOrderId)
    .eq("organization_id", workspace.organization.id);

  if (error) {
    return { error: error.message };
  }

  await supabase.from("audit_logs").insert({
    organization_id: workspace.organization.id,
    actor_id: workspace.userId,
    action: "purchase_order.status_changed",
    entity_type: "purchase_order",
    entity_id: parsed.data.purchaseOrderId,
    before_data: { status: current },
    after_data: { status: target },
  });

  revalidatePath("/purchase-orders");
  revalidatePath(`/purchase-orders/${parsed.data.purchaseOrderId}`);
  return { success: `Status updated to ${target.replaceAll("_", " ")}.` };
}

export async function reviseCommitmentAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const workspace = await requireWorkspace();
  const parsed = reviseCommitmentSchema.safeParse({
    purchaseOrderId: formString(formData, "purchaseOrderId"),
    newDate: formString(formData, "newDate"),
    reason: formString(formData, "reason"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const supabase = await createClient();
  const { data: po } = await supabase
    .from("purchase_orders")
    .select("*")
    .eq("id", parsed.data.purchaseOrderId)
    .eq("organization_id", workspace.organization.id)
    .maybeSingle();

  if (!po) {
    return { error: "Purchase order not found" };
  }
  if (po.status === "delivered" || po.status === "cancelled") {
    return { error: "Cannot revise commitment on a closed purchase order." };
  }
  if (parsed.data.newDate === po.current_committed_delivery_date) {
    return { error: "New date must differ from the current commitment." };
  }

  const previousDate = po.current_committed_delivery_date;

  const { error: revisionError } = await supabase
    .from("commitment_revisions")
    .insert({
      organization_id: workspace.organization.id,
      purchase_order_id: po.id,
      previous_date: previousDate,
      new_date: parsed.data.newDate,
      reason: parsed.data.reason,
      changed_by: workspace.userId,
    });

  if (revisionError) {
    return { error: revisionError.message };
  }

  const { error: updateError } = await supabase
    .from("purchase_orders")
    .update({ current_committed_delivery_date: parsed.data.newDate })
    .eq("id", po.id)
    .eq("organization_id", workspace.organization.id);

  if (updateError) {
    return { error: updateError.message };
  }

  await supabase.from("audit_logs").insert({
    organization_id: workspace.organization.id,
    actor_id: workspace.userId,
    action: "purchase_order.commitment_revised",
    entity_type: "purchase_order",
    entity_id: po.id,
    before_data: { current_committed_delivery_date: previousDate },
    after_data: {
      current_committed_delivery_date: parsed.data.newDate,
      reason: parsed.data.reason,
      original_committed_delivery_date: po.original_committed_delivery_date,
    },
  });

  await createNotification(supabase, {
    organizationId: workspace.organization.id,
    userId: po.owner_id ?? workspace.userId,
    type: "commitment_revised",
    title: `Commitment revised on ${po.po_number}`,
    body: `New date ${parsed.data.newDate}: ${parsed.data.reason}`,
    entityType: "purchase_order",
    entityId: po.id,
    dedupeKey: commitmentRevisedDedupeKey(po.id, parsed.data.newDate),
  });

  revalidatePath(`/purchase-orders/${po.id}`);
  revalidatePath("/purchase-orders");
  revalidatePath("/notifications");
  return { success: "Commitment date revised." };
}

export async function recordDeliveryAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const workspace = await requireWorkspace();

  const lineItemIds = formData.getAll("lineItemId").map(String);
  const quantities = formData.getAll("quantityReceived").map(String);
  const lines = lineItemIds.map((lineItemId, index) => ({
    lineItemId,
    quantityReceived: quantities[index] ?? "0",
  }));

  const parsed = recordDeliverySchema.safeParse({
    purchaseOrderId: formString(formData, "purchaseOrderId"),
    dispatchDate: formString(formData, "dispatchDate"),
    receiptDate: formString(formData, "receiptDate"),
    remarks: formString(formData, "remarks"),
    lines,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const supabase = await createClient();
  const { data: po } = await supabase
    .from("purchase_orders")
    .select("*")
    .eq("id", parsed.data.purchaseOrderId)
    .eq("organization_id", workspace.organization.id)
    .maybeSingle();

  if (!po) {
    return { error: "Purchase order not found" };
  }
  if (po.status === "cancelled") {
    return { error: "Cannot record delivery on a cancelled purchase order." };
  }
  if (po.status === "delivered") {
    return { error: "Purchase order is already fully delivered." };
  }

  // DEL-01 — receipt before PO date is rejected.
  if (parsed.data.receiptDate) {
    const receipt = parsed.data.receiptDate.slice(0, 10);
    const poDate = String(po.po_date).slice(0, 10);
    if (receipt < poDate) {
      return {
        error: `Receipt date cannot be before the PO date (${poDate}).`,
      };
    }
  }

  const { data: existingLines } = await supabase
    .from("purchase_order_items")
    .select("*")
    .eq("purchase_order_id", po.id)
    .eq("organization_id", workspace.organization.id);

  if (!existingLines?.length) {
    return { error: "Purchase order has no line items." };
  }

  const byId = new Map(existingLines.map((line) => [line.id, line]));

  for (const receipt of parsed.data.lines) {
    if (receipt.quantityReceived <= 0) continue;
    const line = byId.get(receipt.lineItemId);
    if (!line) {
      return { error: "Invalid line item on delivery." };
    }
    const nextReceived =
      Number(line.quantity_received) + receipt.quantityReceived;
    if (nextReceived > Number(line.quantity_ordered)) {
      return {
        error: `Received quantity for ${line.material} would exceed ordered quantity.`,
      };
    }
  }

  const { error: deliveryError } = await supabase.from("delivery_updates").insert({
    organization_id: workspace.organization.id,
    purchase_order_id: po.id,
    dispatch_date: parsed.data.dispatchDate || null,
    receipt_date: parsed.data.receiptDate || null,
    remarks: parsed.data.remarks || null,
    created_by: workspace.userId,
  });

  if (deliveryError) {
    return { error: deliveryError.message };
  }

  for (const receipt of parsed.data.lines) {
    if (receipt.quantityReceived <= 0) continue;
    const line = byId.get(receipt.lineItemId)!;
    const nextReceived =
      Number(line.quantity_received) + receipt.quantityReceived;
    const { error } = await supabase
      .from("purchase_order_items")
      .update({ quantity_received: nextReceived })
      .eq("id", line.id)
      .eq("organization_id", workspace.organization.id);
    if (error) {
      return { error: error.message };
    }
  }

  const refreshed = await loadPoLines(po.id, workspace.organization.id);
  const ctx = transitionContextFromLines(refreshed);
  const nextStatus = statusAfterReceipt(po.status as PoStatus, ctx);

  if (nextStatus !== po.status) {
    await supabase
      .from("purchase_orders")
      .update({ status: nextStatus })
      .eq("id", po.id)
      .eq("organization_id", workspace.organization.id);
  }

  await supabase.from("audit_logs").insert({
    organization_id: workspace.organization.id,
    actor_id: workspace.userId,
    action: "purchase_order.delivery_recorded",
    entity_type: "purchase_order",
    entity_id: po.id,
    after_data: {
      lines: parsed.data.lines,
      status: nextStatus,
    },
  });

  revalidatePath(`/purchase-orders/${po.id}`);
  revalidatePath("/purchase-orders");
  return { success: "Delivery update recorded." };
}
