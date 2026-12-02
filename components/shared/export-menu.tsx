import { Download } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const REPORT_LINKS = [
  { href: "/api/export/open-pos", label: "Open POs" },
  { href: "/api/export/overdue-pos", label: "Overdue POs" },
  { href: "/api/export/upcoming-deliveries", label: "Upcoming deliveries" },
  {
    href: "/api/export/supplier-performance",
    label: "Supplier performance",
  },
  { href: "/api/export/follow-up-activity", label: "Follow-up activity" },
  { href: "/api/export/monthly-summary", label: "Monthly summary" },
] as const;

type ExportMenuProps = {
  className?: string;
  period?: string;
};

export function ExportMenu({ className, period }: ExportMenuProps) {
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <span className="inline-flex items-center gap-1 text-label-md text-muted-foreground">
        <Download className="size-3.5" aria-hidden />
        Export CSV
      </span>
      {REPORT_LINKS.map((link) => {
        const href =
          period && link.href.includes("supplier-performance")
            ? `${link.href}?period=${encodeURIComponent(period)}`
            : link.href;
        return (
          <a
            key={link.href}
            href={href}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            {link.label}
          </a>
        );
      })}
    </div>
  );
}

type SingleExportProps = {
  href: string;
  label?: string;
};

export function ExportLink({ href, label = "Export CSV" }: SingleExportProps) {
  return (
    <a href={href} className={cn(buttonVariants({ variant: "outline" }))}>
      <Download className="size-4 text-muted-foreground" aria-hidden />
      {label}
    </a>
  );
}
