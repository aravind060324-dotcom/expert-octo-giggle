import { AppShell } from "@/components/layout/app-shell";
import { requireWorkspace } from "@/lib/auth/workspace";
import { createClient } from "@/lib/supabase/server";

// Auth + tenant context are request-bound; no useful static shell for this segment.
export const instant = false;

export default async function AppShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const workspace = await requireWorkspace();
  const supabase = await createClient();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", workspace.userId)
    .is("read_at", null);

  return (
    <AppShell
      organizationName={workspace.organization.name}
      organizationAddress={workspace.organization.address}
      timezone={workspace.organization.timezone}
      userName={workspace.profile.full_name}
      userRole={workspace.profile.role}
      unreadNotificationCount={count ?? 0}
    >
      {children}
    </AppShell>
  );
}
