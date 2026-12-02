import { Layers } from "lucide-react";

import { cn } from "@/lib/utils";

type BrandMarkProps = {
  size?: "sm" | "md";
  showWordmark?: boolean;
  className?: string;
};

export function BrandMark({
  size = "sm",
  showWordmark = true,
  className,
}: BrandMarkProps) {
  const iconBox = size === "md" ? "size-9" : "size-7";
  const icon = size === "md" ? "size-5" : "size-4";
  const word = size === "md" ? "text-headline-lg" : "text-title-lg";

  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span
        className={cn(
          "inline-flex items-center justify-center rounded bg-primary text-primary-foreground",
          iconBox,
        )}
      >
        <Layers className={icon} aria-hidden />
      </span>
      {showWordmark ? (
        <span className={cn("tracking-tight text-foreground", word)}>
          VendorTrack
        </span>
      ) : null}
    </span>
  );
}
