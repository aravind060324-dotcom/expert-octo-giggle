import { cn } from "@/lib/utils";

export function LoadingState({
  label = "Loading…",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-col gap-4 rounded-md border border-outline-variant bg-card p-4",
        className,
      )}
    >
      <p className="text-label-sm text-muted-foreground">{label}</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-20 animate-pulse rounded border border-outline-variant bg-surface-low"
          />
        ))}
      </div>
      <div className="h-48 animate-pulse rounded border border-outline-variant bg-surface-low" />
    </div>
  );
}
