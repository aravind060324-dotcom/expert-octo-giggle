"use server";

import { revalidatePath } from "next/cache";

import { formString, type ActionResult } from "@/lib/actions/result";
import { requireWorkspace } from "@/lib/auth/workspace";
import { createClient } from "@/lib/supabase/server";
import { notificationPreferencesSchema } from "@/lib/validations/notification-preferences";

export async function updateNotificationPreferencesAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const workspace = await requireWorkspace();
  const parsed = notificationPreferencesSchema.safeParse({
    inAppEnabled: formString(formData, "inAppEnabled") === "on",
    emailEnabled: formString(formData, "emailEnabled") === "on",
    whatsappEnabled: formString(formData, "whatsappEnabled") === "on",
    whatsappPhone: formString(formData, "whatsappPhone"),
    quietHoursStart: formString(formData, "quietHoursStart"),
    quietHoursEnd: formString(formData, "quietHoursEnd"),
    timezone:
      formString(formData, "timezone") ||
      workspace.organization.timezone ||
      "Asia/Kolkata",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  if (parsed.data.whatsappEnabled && !parsed.data.whatsappPhone?.trim()) {
    return { error: "WhatsApp phone is required when WhatsApp is enabled" };
  }

  const supabase = await createClient();
  const row = {
    user_id: workspace.userId,
    organization_id: workspace.organization.id,
    in_app_enabled: parsed.data.inAppEnabled,
    email_enabled: parsed.data.emailEnabled,
    whatsapp_enabled: parsed.data.whatsappEnabled,
    whatsapp_phone: parsed.data.whatsappPhone || null,
    quiet_hours_start: parsed.data.quietHoursStart || null,
    quiet_hours_end: parsed.data.quietHoursEnd || null,
    timezone: parsed.data.timezone,
  };

  const { error } = await supabase
    .from("notification_preferences")
    .upsert(row, { onConflict: "user_id" });

  if (error) return { error: error.message };

  revalidatePath("/settings/notifications");
  return { success: "Notification preferences saved." };
}
