"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/auth/workspace";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  inviteUserSchema,
  updateUserRoleSchema,
} from "@/lib/validations/user";

export type ActionResult = {
  error?: string;
  success?: string;
};

function formString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function inviteUserAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const workspace = await requireAdmin();

  const parsed = inviteUserSchema.safeParse({
    fullName: formString(formData, "fullName"),
    email: formString(formData, "email"),
    password: formString(formData, "password"),
    role: formString(formData, "role"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return {
      error:
        "Server is missing Supabase credentials. Copy .env.example to .env.local and fill the keys.",
    };
  }

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: { full_name: parsed.data.fullName },
  });

  if (createError || !created.user) {
    const message = createError?.message ?? "Could not create user";
    if (/already|registered|exists/i.test(message)) {
      return {
        error:
          "A user with this email already exists. Multi-org membership is not supported in MVP — use a different email.",
      };
    }
    return { error: message };
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: created.user.id,
    organization_id: workspace.organization.id,
    full_name: parsed.data.fullName,
    role: parsed.data.role,
    email: parsed.data.email,
  });

  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return { error: profileError.message };
  }

  const supabase = await createClient();
  await supabase.from("audit_logs").insert({
    organization_id: workspace.organization.id,
    actor_id: workspace.userId,
    action: "user.invited",
    entity_type: "profile",
    entity_id: created.user.id,
    after_data: {
      email: parsed.data.email,
      role: parsed.data.role,
      full_name: parsed.data.fullName,
    },
  });

  revalidatePath("/users");
  return { success: `Added ${parsed.data.fullName} to the workspace.` };
}

/** AUTH-06 — block demoting the sole admin. */
export async function updateUserRoleAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const workspace = await requireAdmin();
  const parsed = updateUserRoleSchema.safeParse({
    userId: formString(formData, "userId"),
    role: formString(formData, "role"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const supabase = await createClient();
  const orgId = workspace.organization.id;

  const { data: target } = await supabase
    .from("profiles")
    .select("id, role, full_name")
    .eq("id", parsed.data.userId)
    .eq("organization_id", orgId)
    .maybeSingle();

  if (!target) return { error: "User not found" };

  if (target.role === "admin" && parsed.data.role !== "admin") {
    const { count } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("role", "admin");
    if ((count ?? 0) <= 1) {
      return {
        error:
          "Cannot demote the sole admin. Promote another admin first (AUTH-06).",
      };
    }
  }

  const { error } = await supabase
    .from("profiles")
    .update({ role: parsed.data.role })
    .eq("id", target.id)
    .eq("organization_id", orgId);

  if (error) return { error: error.message };

  await supabase.from("audit_logs").insert({
    organization_id: orgId,
    actor_id: workspace.userId,
    action: "user.role_changed",
    entity_type: "profile",
    entity_id: target.id,
    before_data: { role: target.role },
    after_data: { role: parsed.data.role },
  });

  revalidatePath("/users");
  return { success: `Updated role for ${target.full_name}.` };
}
