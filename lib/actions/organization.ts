"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getWorkspace, requireAdmin, requireWorkspace } from "@/lib/auth/workspace";
import { createClient } from "@/lib/supabase/server";
import {
  onboardingSchema,
  organizationSettingsSchema,
} from "@/lib/validations/organization";

export type ActionResult = {
  error?: string;
  success?: string;
};

function formString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function completeOnboardingAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const workspace = await getWorkspace();
  if (!workspace) {
    redirect("/login");
  }

  const parsed = onboardingSchema.safeParse({
    companyName: formString(formData, "companyName"),
    industry: formString(formData, "industry"),
    address: formString(formData, "address"),
    contact: formString(formData, "contact"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("organizations")
    .update({
      name: parsed.data.companyName,
      industry: parsed.data.industry || null,
      address: parsed.data.address || null,
      contact: parsed.data.contact || null,
      onboarding_completed: true,
    })
    .eq("id", workspace.organization.id);

  if (error) {
    return { error: error.message };
  }

  await supabase.from("audit_logs").insert({
    organization_id: workspace.organization.id,
    actor_id: workspace.userId,
    action: "organization.onboarded",
    entity_type: "organization",
    entity_id: workspace.organization.id,
    after_data: parsed.data,
  });

  redirect("/dashboard");
}

export async function updateOrganizationSettingsAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  const workspace = await requireWorkspace();

  const parsed = organizationSettingsSchema.safeParse({
    name: formString(formData, "name"),
    industry: formString(formData, "industry"),
    address: formString(formData, "address"),
    contact: formString(formData, "contact"),
    timezone: formString(formData, "timezone") || "Asia/Kolkata",
    defaultPoOwnerId: formString(formData, "defaultPoOwnerId"),
    defaultFollowUpAssigneeId: formString(
      formData,
      "defaultFollowUpAssigneeId",
    ),
    autoAssignFollowUpsToPoOwner:
      formString(formData, "autoAssignFollowUpsToPoOwner") === "on",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const supabase = await createClient();
  const before = {
    name: workspace.organization.name,
    industry: workspace.organization.industry,
    address: workspace.organization.address,
    contact: workspace.organization.contact,
    timezone: workspace.organization.timezone,
    default_po_owner_id: workspace.organization.default_po_owner_id ?? null,
    default_follow_up_assignee_id:
      workspace.organization.default_follow_up_assignee_id ?? null,
    auto_assign_follow_ups_to_po_owner:
      workspace.organization.auto_assign_follow_ups_to_po_owner ?? true,
  };

  const { error } = await supabase
    .from("organizations")
    .update({
      name: parsed.data.name,
      industry: parsed.data.industry || null,
      address: parsed.data.address || null,
      contact: parsed.data.contact || null,
      timezone: parsed.data.timezone,
      default_po_owner_id: parsed.data.defaultPoOwnerId || null,
      default_follow_up_assignee_id:
        parsed.data.defaultFollowUpAssigneeId || null,
      auto_assign_follow_ups_to_po_owner:
        parsed.data.autoAssignFollowUpsToPoOwner,
    })
    .eq("id", workspace.organization.id);

  if (error) {
    return { error: error.message };
  }

  await supabase.from("audit_logs").insert({
    organization_id: workspace.organization.id,
    actor_id: workspace.userId,
    action: "organization.updated",
    entity_type: "organization",
    entity_id: workspace.organization.id,
    before_data: before,
    after_data: parsed.data,
  });

  revalidatePath("/settings");
  return { success: "Company settings saved." };
}
