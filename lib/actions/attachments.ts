"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/actions/result";
import { requireWorkspace } from "@/lib/auth/workspace";
import { canUploadAttachments } from "@/lib/domain/permissions";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validations/common";

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

function sanitizeFileName(name: string): string {
  return name.replace(/[^\w.\- ()]+/g, "_").slice(0, 180);
}

export async function uploadPoAttachmentAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const workspace = await requireWorkspace();
  if (!canUploadAttachments(workspace.profile.role)) {
    return { error: "You do not have permission to upload attachments." };
  }

  const poParsed = uuidSchema.safeParse(formData.get("purchaseOrderId"));
  if (!poParsed.success) {
    return { error: "Invalid purchase order id" };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a file to upload" };
  }
  if (file.size > MAX_BYTES) {
    return { error: "File must be 10 MB or smaller" };
  }
  const contentType = file.type || "application/octet-stream";
  if (file.type && !ALLOWED_TYPES.has(file.type)) {
    return {
      error:
        "Unsupported file type. Use PDF, image, Word, Excel, or plain text.",
    };
  }

  const supabase = await createClient();
  const orgId = workspace.organization.id;
  const poId = poParsed.data;

  const { data: po } = await supabase
    .from("purchase_orders")
    .select("id")
    .eq("id", poId)
    .eq("organization_id", orgId)
    .maybeSingle();
  if (!po) return { error: "Purchase order not found" };

  const safeName = sanitizeFileName(file.name || "attachment");
  const storagePath = `${orgId}/purchase_orders/${poId}/${crypto.randomUUID()}-${safeName}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await supabase.storage
    .from("organization-files")
    .upload(storagePath, buffer, {
      contentType,
      upsert: false,
    });

  if (uploadError) {
    return { error: uploadError.message };
  }

  const { error: rowError } = await supabase
    .from("purchase_order_attachments")
    .insert({
      organization_id: orgId,
      purchase_order_id: poId,
      storage_path: storagePath,
      file_name: safeName,
      content_type: contentType,
      size_bytes: file.size,
      uploaded_by: workspace.userId,
    });

  if (rowError) {
    await supabase.storage.from("organization-files").remove([storagePath]);
    return { error: rowError.message };
  }

  await supabase.from("audit_logs").insert({
    organization_id: orgId,
    actor_id: workspace.userId,
    action: "attachment.uploaded",
    entity_type: "purchase_order",
    entity_id: poId,
    after_data: { file_name: safeName, storage_path: storagePath },
  });

  revalidatePath(`/purchase-orders/${poId}`);
  return { success: "Attachment uploaded." };
}

export async function deletePoAttachmentAction(
  attachmentId: string,
): Promise<ActionResult> {
  const workspace = await requireWorkspace();
  if (!canUploadAttachments(workspace.profile.role)) {
    return { error: "You do not have permission to delete attachments." };
  }

  const idParsed = uuidSchema.safeParse(attachmentId);
  if (!idParsed.success) return { error: "Invalid attachment id" };

  const supabase = await createClient();
  const orgId = workspace.organization.id;

  const { data: row } = await supabase
    .from("purchase_order_attachments")
    .select("*")
    .eq("id", idParsed.data)
    .eq("organization_id", orgId)
    .maybeSingle();

  if (!row) return { error: "Attachment not found" };

  await supabase.storage.from("organization-files").remove([row.storage_path]);
  const { error } = await supabase
    .from("purchase_order_attachments")
    .delete()
    .eq("id", row.id)
    .eq("organization_id", orgId);

  if (error) return { error: error.message };

  await supabase.from("audit_logs").insert({
    organization_id: orgId,
    actor_id: workspace.userId,
    action: "attachment.deleted",
    entity_type: "purchase_order",
    entity_id: row.purchase_order_id,
    before_data: { file_name: row.file_name, storage_path: row.storage_path },
  });

  revalidatePath(`/purchase-orders/${row.purchase_order_id}`);
  return { success: "Attachment deleted." };
}

export async function getPoAttachmentSignedUrl(
  attachmentId: string,
): Promise<{ url?: string; error?: string }> {
  const workspace = await requireWorkspace();
  const idParsed = uuidSchema.safeParse(attachmentId);
  if (!idParsed.success) return { error: "Invalid attachment id" };

  const supabase = await createClient();
  const { data: row } = await supabase
    .from("purchase_order_attachments")
    .select("storage_path")
    .eq("id", idParsed.data)
    .eq("organization_id", workspace.organization.id)
    .maybeSingle();

  if (!row) return { error: "Attachment not found" };

  const { data, error } = await supabase.storage
    .from("organization-files")
    .createSignedUrl(row.storage_path, 60 * 10);

  if (error || !data?.signedUrl) {
    return { error: error?.message ?? "Could not create download link" };
  }
  return { url: data.signedUrl };
}
