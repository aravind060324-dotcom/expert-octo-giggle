"use client";

import Link from "next/link";
import { Menu, Search } from "lucide-react";

import { BrandMark } from "@/components/layout/brand-mark";
import { LogoutButton } from "@/components/layout/logout-button";
import { NotificationBell } from "@/components/layout/notification-bell";
import { GlobalSearch } from "@/components/shared/global-search";
import { initials, roleLabel } from "@/lib/format";
import type { UserRole } from "@/lib/types/database";

type AppHeaderProps = {
  organizationName: string;
  userName: string;
  userRole: UserRole | string;
  unreadNotificationCount?: number;
  onMenuClick?: () => void;
};

export function AppHeader({
  organizationName,
  userName,
  userRole,
  unreadNotificationCount = 0,
  onMenuClick,
}: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-outline-variant bg-card px-4 lg:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          aria-label="Toggle navigation"
          onClick={onMenuClick}
          className="inline-flex size-9 items-center justify-center rounded border border-outline-variant bg-card text-muted-foreground hover:bg-surface-low hover:text-foreground lg:hidden"
        >
          <Menu className="size-4" aria-hidden />
        </button>
        <Link
          href="/dashboard"
          className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <BrandMark />
        </Link>
        <span
          className="hidden h-4 w-px bg-outline-variant md:inline-block"
          aria-hidden
        />
        <span className="hidden max-w-[220px] truncate text-body-sm text-muted-foreground md:inline-block">
          {organizationName}
        </span>
      </div>

      <div className="hidden max-w-md flex-1 sm:block">
        <GlobalSearch />
      </div>

      <div className="flex items-center gap-3">
        <Link
          href="/search"
          aria-label="Open search"
          className="inline-flex size-9 items-center justify-center rounded border border-outline-variant bg-card text-muted-foreground hover:bg-surface-low hover:text-foreground sm:hidden"
        >
          <Search className="size-4" aria-hidden />
        </Link>
        <NotificationBell unreadCount={unreadNotificationCount} />

        <div className="inline-flex items-center gap-2 rounded border border-outline-variant bg-card py-1 pr-2 pl-1">
          <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary-container text-label-md text-on-primary-container">
            {initials(userName)}
          </span>
          <span className="hidden flex-col items-start text-left md:flex">
            <span className="leading-tight text-label-md text-foreground">
              {userName}
            </span>
            <span className="leading-tight text-label-sm text-muted-foreground">
              {roleLabel(userRole)}
            </span>
          </span>
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
