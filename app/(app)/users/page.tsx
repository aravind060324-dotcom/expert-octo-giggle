import { PageHeader } from "@/components/layout/page-header";
import {
  EmptyState,
  Panel,
  PanelHeader,
  TableScroll,
} from "@/components/shared/panel";
import { StatusBadge } from "@/components/shared/status-badge";
import { InviteUserForm } from "@/components/users/invite-user-form";
import { RoleChangeForm } from "@/components/users/role-change-form";
import { requireAdmin } from "@/lib/auth/workspace";
import { formatDate, roleLabel } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types/database";

export default async function UsersPage() {
  const workspace = await requireAdmin();
  const supabase = await createClient();

  const { data: profiles } = await supabase
    .from("profiles")
    .select("*")
    .eq("organization_id", workspace.organization.id)
    .order("created_at", { ascending: true });

  const members = (profiles ?? []) as Profile[];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Users"
        description="Manage workspace members and roles."
      />

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <Panel>
            <PanelHeader
              title="Workspace members"
              description={`${members.length} people in ${workspace.organization.name}`}
            />
            <TableScroll>
              <table className="w-full min-w-[36rem] border-collapse text-left">
                <thead className="border-b border-outline-variant bg-surface-low">
                  <tr>
                    {["Name", "Email", "Role", "Change role", "Joined"].map(
                      (heading) => (
                      <th key={heading} scope="col" className="px-3 py-2">
                        <span className="text-label-md text-muted-foreground">
                          {heading}
                        </span>
                      </th>
                    ),
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {members.map((member) => (
                    <tr key={member.id} className="hover:bg-surface-low">
                      <td className="px-3 py-3 text-title-md text-foreground">
                        {member.full_name}
                      </td>
                      <td className="px-3 py-3 text-body-sm text-muted-foreground">
                        {member.email ?? "—"}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge
                          label={roleLabel(member.role)}
                          tone={
                            member.role === "admin" ? "info" : "neutral"
                          }
                        />
                      </td>
                      <td className="px-3 py-3">
                        <RoleChangeForm userId={member.id} role={member.role} />
                      </td>
                      <td className="px-3 py-3 text-label-sm text-muted-foreground tabular-nums">
                        {formatDate(member.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
              {members.length === 0 ? (
                <EmptyState title="No users found" />
              ) : null}
          </Panel>
        </div>

        <div className="xl:col-span-5">
          <InviteUserForm />
        </div>
      </div>
    </div>
  );
}
