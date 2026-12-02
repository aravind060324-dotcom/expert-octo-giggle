"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { formString, type ActionResult } from "@/lib/actions/result";

export type { ActionResult };
import { requireWorkspace } from "@/lib/auth/workspace";
import { canMutateProcurement } from "@/lib/domain/permissions";
import { createClient } from "@/lib/supabase/server";
import { supplierIdSchema } from "@/lib/validations/common";
import { supplierSchema } from "@/lib/validations/supplier";

function mapSupplierRow(data: {
  name: string;
  contactName?: string;
  email?: string;
  phone?: string;
  address?: string;
  category?: string;
  paymentTerms?: string;
  notes?: string;
  status: "active" | "inactive";
}) {
  return {
    name: data.name,
    contact_name: data.contactName || null,
    email: data.email || null,
    phone: data.phone || null,
    address: data.address || null,
    category: data.category || null,
    payment_terms: data.paymentTerms || null,
    notes: data.notes || null,
    status: data.status,
  };
}

export async function createSupplierAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const workspace = await requireWorkspace();
  if (!canMutateProcurement(workspace.profile.role)) {
    return { error: "Viewers cannot create suppliers." };
  }
  const parsed = supplierSchema.safeParse({
    name: formString(formData, "name"),
    contactName: formString(formData, "contactName"),
    email: formString(formData, "email"),
    phone: formString(formData, "phone"),
    address: formString(formData, "address"),
    category: formString(formData, "category"),
    paymentTerms: formString(formData, "paymentTerms"),
    notes: formString(formData, "notes"),
    status: formString(formData, "status") || "active",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("suppliers")
    .insert({
      organization_id: workspace.organization.id,
      ...mapSupplierRow(parsed.data),
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Could not create supplier" };
  }

  await supabase.from("audit_logs").insert({
    organization_id: workspace.organization.id,
    actor_id: workspace.userId,
    action: "supplier.created",
    entity_type: "supplier",
    entity_id: data.id,
    after_data: parsed.data,
  });

  revalidatePath("/suppliers");
  redirect(`/suppliers/${data.id}`);
}

export async function updateSupplierAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const workspace = await requireWorkspace();
  const idParsed = supplierIdSchema.safeParse({
    supplierId: formString(formData, "supplierId"),
  });
  if (!idParsed.success) {
    return {
      error: idParsed.error.issues[0]?.message ?? "Invalid supplier id",
    };
  }
  const { supplierId } = idParsed.data;

  const parsed = supplierSchema.safeParse({
    name: formString(formData, "name"),
    contactName: formString(formData, "contactName"),
    email: formString(formData, "email"),
    phone: formString(formData, "phone"),
    address: formString(formData, "address"),
    category: formString(formData, "category"),
    paymentTerms: formString(formData, "paymentTerms"),
    notes: formString(formData, "notes"),
    status: formString(formData, "status") || "active",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const supabase = await createClient();
  const { data: before } = await supabase
    .from("suppliers")
    .select("*")
    .eq("id", supplierId)
    .eq("organization_id", workspace.organization.id)
    .maybeSingle();

  if (!before) {
    return { error: "Supplier not found" };
  }

  const { error } = await supabase
    .from("suppliers")
    .update(mapSupplierRow(parsed.data))
    .eq("id", supplierId)
    .eq("organization_id", workspace.organization.id);

  if (error) {
    return { error: error.message };
  }

  await supabase.from("audit_logs").insert({
    organization_id: workspace.organization.id,
    actor_id: workspace.userId,
    action: "supplier.updated",
    entity_type: "supplier",
    entity_id: supplierId,
    before_data: before,
    after_data: parsed.data,
  });

  revalidatePath("/suppliers");
  revalidatePath(`/suppliers/${supplierId}`);
  return { success: "Supplier saved." };
}

export async function deactivateSupplierAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const workspace = await requireWorkspace();
  const parsed = supplierIdSchema.safeParse({
    supplierId: formString(formData, "supplierId"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid supplier id" };
  }
  const { supplierId } = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("suppliers")
    .update({ status: "inactive" })
    .eq("id", supplierId)
    .eq("organization_id", workspace.organization.id);

  if (error) {
    return { error: error.message };
  }

  await supabase.from("audit_logs").insert({
    organization_id: workspace.organization.id,
    actor_id: workspace.userId,
    action: "supplier.deactivated",
    entity_type: "supplier",
    entity_id: supplierId,
  });

  revalidatePath("/suppliers");
  revalidatePath(`/suppliers/${supplierId}`);
  return { success: "Supplier deactivated." };
}
