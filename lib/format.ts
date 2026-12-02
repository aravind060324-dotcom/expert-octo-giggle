import type { UserRole } from "@/lib/types/database";

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

const dateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Kolkata",
});

/** Formats ISO / YYYY-MM-DD dates as `DD MMM YYYY` in IST. */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date =
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T12:00:00+05:30`)
      : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return dateFormatter.format(date).replace(/ /g, " ");
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return dateTimeFormatter.format(date);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Admin",
  procurement_manager: "Procurement manager",
  procurement_executive: "Procurement executive",
  viewer: "Viewer",
};

export function roleLabel(role: UserRole | string): string {
  return ROLE_LABELS[role as UserRole] ?? role.replaceAll("_", " ");
}

export function todayLabelIst(now = new Date()): string {
  return `${formatDate(now)} (IST)`;
}
