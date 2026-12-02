import type { SupabaseClient } from "@supabase/supabase-js";

import { sendEmail } from "@/lib/email/resend";
import { createNotification } from "@/lib/notifications/create";
import {
  isInQuietHours,
  loadPreference,
} from "@/lib/notifications/preferences";
import { isWhatsAppConfigured, sendWhatsAppText } from "@/lib/whatsapp/client";

export type ChannelDispatchSummary = {
  inApp: "created" | "skipped" | "failed" | "suppressed";
  email: "sent" | "skipped" | "failed" | "suppressed";
  whatsapp: "sent" | "skipped" | "failed" | "suppressed";
  errors: string[];
};

/**
 * Respect per-user channel prefs + quiet hours (Phase 2).
 * In-app still created when enabled even during quiet hours (user opens app).
 * Email/WhatsApp suppressed during quiet hours.
 */
export async function dispatchUserAlert(
  admin: SupabaseClient,
  opts: {
    organizationId: string;
    userId: string;
    type: string;
    title: string;
    body: string;
    entityType?: string;
    entityId?: string;
    dedupeKey: string;
    email?: { toName: string; subject: string; html: string; text: string };
    now?: Date;
  },
): Promise<ChannelDispatchSummary> {
  const summary: ChannelDispatchSummary = {
    inApp: "skipped",
    email: "skipped",
    whatsapp: "skipped",
    errors: [],
  };

  const prefs = await loadPreference(admin, opts.userId, opts.organizationId);
  const quiet = isInQuietHours(prefs, opts.now ?? new Date());

  if (prefs.in_app_enabled) {
    const result = await createNotification(admin, {
      organizationId: opts.organizationId,
      userId: opts.userId,
      type: opts.type,
      title: opts.title,
      body: opts.body,
      entityType: opts.entityType,
      entityId: opts.entityId,
      dedupeKey: opts.dedupeKey,
    });
    summary.inApp =
      result === "created"
        ? "created"
        : result === "skipped"
          ? "skipped"
          : "failed";
  } else {
    summary.inApp = "suppressed";
  }

  // Only fan out channels when in-app was newly created (or in-app off but we still want channels once)
  const shouldFanOut =
    summary.inApp === "created" ||
    (summary.inApp === "suppressed" && prefs.email_enabled);

  if (!shouldFanOut && summary.inApp === "skipped") {
    return summary;
  }

  if (summary.inApp === "skipped") {
    return summary;
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("full_name, email")
    .eq("id", opts.userId)
    .maybeSingle();

  if (prefs.email_enabled && opts.email && !quiet) {
    let email = profile?.email ?? null;
    if (!email) {
      const { data: authUser } = await admin.auth.admin.getUserById(opts.userId);
      email = authUser.user?.email ?? null;
    }
    if (email) {
      const emailResult = await sendEmail({
        to: email,
        subject: opts.email.subject,
        html: opts.email.html,
        text: opts.email.text,
      });
      if (emailResult.ok) summary.email = "sent";
      else if (emailResult.skipped) summary.email = "skipped";
      else {
        summary.email = "failed";
        summary.errors.push(emailResult.error);
      }
    } else {
      summary.email = "skipped";
    }
  } else if (quiet && prefs.email_enabled) {
    summary.email = "suppressed";
  } else if (!prefs.email_enabled) {
    summary.email = "suppressed";
  }

  if (
    prefs.whatsapp_enabled &&
    prefs.whatsapp_phone &&
    isWhatsAppConfigured() &&
    !quiet &&
    summary.inApp === "created"
  ) {
    const wa = await sendWhatsAppText({
      toPhoneE164: prefs.whatsapp_phone,
      body: `${opts.title}\n${opts.body}`.slice(0, 1000),
    });
    if (wa.ok) {
      if (wa.skipped) {
        summary.whatsapp = "skipped";
      } else {
        summary.whatsapp = "sent";
        await admin.from("whatsapp_message_logs").insert({
          organization_id: opts.organizationId,
          direction: "outbound",
          phone: prefs.whatsapp_phone,
          body: opts.body,
          external_id: wa.messageId,
          status: "sent",
          related_entity_type: opts.entityType ?? null,
          related_entity_id: opts.entityId ?? null,
        });
      }
    } else {
      summary.whatsapp = "failed";
      summary.errors.push(wa.error);
    }
  } else if (quiet && prefs.whatsapp_enabled) {
    summary.whatsapp = "suppressed";
  } else if (!prefs.whatsapp_enabled) {
    summary.whatsapp = "suppressed";
  }

  return summary;
}
