"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/actions/result";
import { requireWorkspace } from "@/lib/auth/workspace";
import { createClient } from "@/lib/supabase/server";
import { notificationIdSchema } from "@/lib/validations/common";

export async function markNotificationReadAction(
  notificationId: string,
): Promise<ActionResult> {
  const parsed = notificationIdSchema.safeParse({ notificationId });
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid notification id",
    };
  }

  const workspace = await requireWorkspace();
  const supabase = await createClient();

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", parsed.data.notificationId)
    .eq("user_id", workspace.userId)
    .eq("organization_id", workspace.organization.id)
    .is("read_at", null);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/notifications");
  revalidatePath("/dashboard");
  return { success: "Marked as read." };
}

export async function markAllNotificationsReadAction(): Promise<ActionResult> {
  const workspace = await requireWorkspace();
  const supabase = await createClient();

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", workspace.userId)
    .eq("organization_id", workspace.organization.id)
    .is("read_at", null);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/notifications");
  revalidatePath("/dashboard");
  return { success: "All notifications marked as read." };
}
