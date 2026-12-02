import { cn } from "@/lib/utils";

export function StatusBadge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "neutral" | "success" | "warning" | "danger" | "info";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm px-2 py-0.5 text-label-sm capitalize",
        tone === "neutral" &&
          "bg-surface-container text-muted-foreground",
        tone === "success" &&
          "bg-success-container text-on-success-container",
        tone === "warning" &&
          "bg-warning-container text-on-warning-container",
        tone === "danger" && "bg-danger-container text-on-danger-container",
        tone === "info" &&
          "bg-primary-container text-on-primary-container",
      )}
    >
      {label}
    </span>
  );
}

export function poStatusTone(
  status: string,
): "neutral" | "success" | "warning" | "danger" | "info" {
  switch (status) {
    case "delivered":
      return "success";
    case "cancelled":
      return "neutral";
    case "partially_delivered":
    case "dispatched":
      return "info";
    case "awaiting_confirmation":
      return "warning";
    default:
      return "neutral";
  }
}

export function priorityTone(
  priority: string,
): "neutral" | "success" | "warning" | "danger" | "info" {
  switch (priority) {
    case "critical":
      return "danger";
    case "high":
      return "warning";
    case "medium":
      return "info";
    default:
      return "neutral";
  }
}
