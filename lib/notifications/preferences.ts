import type { SupabaseClient } from "@supabase/supabase-js";

export type NotificationPreference = {
  user_id: string;
  organization_id: string;
  in_app_enabled: boolean;
  email_enabled: boolean;
  whatsapp_enabled: boolean;
  whatsapp_phone: string | null;
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
  timezone: string;
};

const DEFAULTS: Omit<
  NotificationPreference,
  "user_id" | "organization_id"
> = {
  in_app_enabled: true,
  email_enabled: true,
  whatsapp_enabled: false,
  whatsapp_phone: null,
  quiet_hours_start: null,
  quiet_hours_end: null,
  timezone: "Asia/Kolkata",
};

export function mergePreferenceDefaults(
  userId: string,
  organizationId: string,
  row: Partial<NotificationPreference> | null | undefined,
): NotificationPreference {
  return {
    user_id: userId,
    organization_id: organizationId,
    ...DEFAULTS,
    ...row,
  };
}

/**
 * Quiet hours use HH:MM(:SS) in the preference timezone wall clock.
 * If start == end or both null → never quiet.
 * Window may wrap midnight (e.g. 22:00–06:00).
 */
export function isInQuietHours(
  prefs: Pick<
    NotificationPreference,
    "quiet_hours_start" | "quiet_hours_end" | "timezone"
  >,
  now: Date = new Date(),
): boolean {
  const start = prefs.quiet_hours_start;
  const end = prefs.quiet_hours_end;
  if (!start || !end) return false;

  const startMin = timeToMinutes(start);
  const endMin = timeToMinutes(end);
  if (startMin === null || endMin === null || startMin === endMin) return false;

  const nowMin = wallClockMinutes(now, prefs.timezone || "Asia/Kolkata");
  if (startMin < endMin) {
    return nowMin >= startMin && nowMin < endMin;
  }
  return nowMin >= startMin || nowMin < endMin;
}

function timeToMinutes(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?/.exec(value.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 23 || m > 59) return null;
  return h * 60 + m;
}

function wallClockMinutes(now: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

export async function loadPreference(
  admin: SupabaseClient,
  userId: string,
  organizationId: string,
): Promise<NotificationPreference> {
  const { data } = await admin
    .from("notification_preferences")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  return mergePreferenceDefaults(
    userId,
    organizationId,
    data as NotificationPreference | null,
  );
}
