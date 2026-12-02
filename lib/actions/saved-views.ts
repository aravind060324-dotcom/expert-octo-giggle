"use server";

import { revalidatePath } from "next/cache";

import { formString, type ActionResult } from "@/lib/actions/result";
import { requireWorkspace } from "@/lib/auth/workspace";
import { canManageSavedViews } from "@/lib/domain/permissions";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

export type { ActionResult };

const saveViewSchema = z.object({
  name: z.string().trim().min(2).max(80),
  entityType: z.enum([
    "purchase_orders",
    "follow_ups",
    "suppliers",
    "performance",
  ]),
  filtersJson: z.string().min(2),
  isShared: z.boolean().default(false),
});

export async function saveViewAction(formData: FormData): Promise<void> {
  const workspace = await requireWorkspace();
  if (!canManageSavedViews(workspace.profile.role)) {
    return;
  }

  const parsed = saveViewSchema.safeParse({
    name: formString(formData, "name"),
    entityType: formString(formData, "entityType"),
    filtersJson: formString(formData, "filtersJson") || "{}",
    isShared: formString(formData, "isShared") === "on",
  });
  if (!parsed.success) return;

  let filters: Record<string, unknown> = {};
  try {
    filters = JSON.parse(parsed.data.filtersJson) as Record<string, unknown>;
  } catch {
    return;
  }

  const supabase = await createClient();
  await supabase.from("saved_views").insert({
    organization_id: workspace.organization.id,
    owner_id: workspace.userId,
    name: parsed.data.name,
    entity_type: parsed.data.entityType,
    filters,
    is_shared: parsed.data.isShared,
  });

  revalidatePath("/reports");
  revalidatePath("/purchase-orders");
  revalidatePath("/performance");
}

export async function deleteSavedViewAction(
  viewId: string,
): Promise<ActionResult> {
  const workspace = await requireWorkspace();
  const supabase = await createClient();
  const { error } = await supabase
    .from("saved_views")
    .delete()
    .eq("id", viewId)
    .eq("organization_id", workspace.organization.id)
    .eq("owner_id", workspace.userId);

  if (error) return { error: error.message };
  revalidatePath("/reports");
  return { success: "View deleted." };
}
