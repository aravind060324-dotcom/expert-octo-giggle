"use client";

import { useState } from "react";

import { AppHeader } from "@/components/layout/app-header";
import { Sidebar } from "@/components/layout/sidebar";
import type { UserRole } from "@/lib/types/database";

type AppShellProps = {
  organizationName: string;
  organizationAddress?: string | null;
  timezone?: string;
  userName: string;
  userRole: UserRole | string;
  unreadNotificationCount?: number;
  children: React.ReactNode;
};

export function AppShell({
  organizationName,
  organizationAddress,
  timezone,
  userName,
  userRole,
  unreadNotificationCount = 0,
  children,
}: AppShellProps) {
  const [navOpen, setNavOpen] = useState(false);

  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <AppHeader
        organizationName={organizationName}
        userName={userName}
        userRole={userRole}
        unreadNotificationCount={unreadNotificationCount}
        onMenuClick={() => setNavOpen(true)}
      />
      <div className="flex min-h-0 flex-1">
        <Sidebar
          organizationName={organizationName}
          organizationAddress={organizationAddress}
          timezone={timezone}
          open={navOpen}
          onClose={() => setNavOpen(false)}
        />
        <main className="flex min-w-0 flex-1 flex-col gap-6 overflow-auto p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
