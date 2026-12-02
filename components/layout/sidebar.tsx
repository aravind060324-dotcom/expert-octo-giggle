"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bot,
  FileText,
  Inbox,
  LayoutDashboard,
  PhoneOutgoing,
  Settings,
  Factory,
  Sparkles,
  Upload,
  Users,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";

const primaryNav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/follow-ups", label: "Follow-ups", icon: PhoneOutgoing },
  { href: "/purchase-orders", label: "Purchase orders", icon: FileText },
  { href: "/suppliers", label: "Suppliers", icon: Factory },
  { href: "/performance", label: "Performance", icon: BarChart3 },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/insights", label: "Insights", icon: Sparkles },
  { href: "/assistant", label: "Assistant", icon: Bot },
  { href: "/import", label: "Import", icon: Upload },
  { href: "/notifications", label: "Notifications", icon: Inbox },
] as const;

const secondaryNav = [
  { href: "/users", label: "Users", icon: Users },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/settings/notifications", label: "Alert prefs", icon: Inbox },
] as const;

type SidebarProps = {
  organizationName?: string;
  organizationAddress?: string | null;
  timezone?: string;
  open?: boolean;
  onClose?: () => void;
};

function NavLink({
  href,
  label,
  icon: Icon,
  onNavigate,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const isActive = pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "flex items-center justify-between rounded px-3 py-2 text-label-lg transition-colors duration-100",
        isActive
          ? "border-l-2 border-primary bg-primary-container text-on-primary-container"
          : "border-l-2 border-transparent text-muted-foreground hover:bg-surface-low hover:text-foreground",
      )}
    >
      <span className="flex items-center gap-2">
        <Icon className="size-4 shrink-0" aria-hidden />
        {label}
      </span>
    </Link>
  );
}

export function Sidebar({
  organizationName = "Your company",
  organizationAddress,
  timezone = "Asia/Kolkata",
  open = false,
  onClose,
}: SidebarProps) {
  const timezoneLabel =
    timezone === "Asia/Kolkata" || timezone === "IST"
      ? "Timezone: IST (UTC+5:30)"
      : `Timezone: ${timezone}`;

  const content = (
    <>
      <div className="flex flex-col gap-4 p-3">
        <div className="border-b border-outline-variant px-2 pt-1 pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-label-sm text-muted-foreground">Workspace</p>
              <p className="truncate text-title-md text-foreground">
                {organizationName}
              </p>
            </div>
            {onClose ? (
              <button
                type="button"
                aria-label="Close navigation"
                onClick={onClose}
                className="inline-flex size-8 items-center justify-center rounded border border-outline-variant text-muted-foreground hover:bg-surface-low lg:hidden"
              >
                <X className="size-4" aria-hidden />
              </button>
            ) : null}
          </div>
        </div>

        <nav aria-label="Primary navigation" className="flex flex-col gap-0.5">
          {primaryNav.map((item) => (
            <NavLink key={item.href} {...item} onNavigate={onClose} />
          ))}
          <div className="my-1 border-t border-outline-variant" />
          {secondaryNav.map((item) => (
            <NavLink key={item.href} {...item} onNavigate={onClose} />
          ))}
        </nav>
      </div>

      <div className="mt-auto border-t border-outline-variant p-3">
        <div className="rounded border border-outline-variant bg-surface-low px-2 py-1.5">
          <p className="text-label-sm text-muted-foreground">{timezoneLabel}</p>
          {organizationAddress ? (
            <p className="truncate text-body-sm text-foreground">
              {organizationAddress}
            </p>
          ) : (
            <p className="text-body-sm text-muted-foreground">
              Complete company address in Settings
            </p>
          )}
        </div>
      </div>
    </>
  );

  return (
    <>
      <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-outline-variant bg-card lg:flex">
        {content}
      </aside>

      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Dismiss navigation"
            className="absolute inset-0 bg-foreground/30"
            onClick={onClose}
          />
          <aside className="absolute inset-y-0 left-0 flex w-60 flex-col justify-between border-r border-outline-variant bg-card shadow-lg">
            {content}
          </aside>
        </div>
      ) : null}
    </>
  );
}
