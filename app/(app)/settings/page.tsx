import { PageHeader } from "@/components/layout/page-header";
import { OrganizationSettingsForm } from "@/components/settings/organization-settings-form";
import { requireAdmin } from "@/lib/auth/workspace";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types/database";

export default async function SettingsPage() {
  const workspace = await requireAdmin();
  const supabase = await createClient();
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, full_name")
    .eq("organization_id", workspace.organization.id)
    .order("full_name");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Company settings"
        description="Organization profile and assignment defaults."
      />
      <OrganizationSettingsForm
        organization={workspace.organization}
        members={(profiles ?? []) as Pick<Profile, "id" | "full_name">[]}
      />
    </div>
  );
}
