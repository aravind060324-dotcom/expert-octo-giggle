import { PageHeader } from "@/components/layout/page-header";
import { NotificationPreferencesForm } from "@/components/settings/notification-preferences-form";
import { requireWorkspace } from "@/lib/auth/workspace";
import { mergePreferenceDefaults } from "@/lib/notifications/preferences";
import { createClient } from "@/lib/supabase/server";

export default async function NotificationSettingsPage() {
  const workspace = await requireWorkspace();
  const supabase = await createClient();
  const { data } = await supabase
    .from("notification_preferences")
    .select("*")
    .eq("user_id", workspace.userId)
    .maybeSingle();

  const preferences = mergePreferenceDefaults(
    workspace.userId,
    workspace.organization.id,
    data,
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Notification preferences"
        description="Choose channels and quiet hours for reminders."
      />
      <NotificationPreferencesForm preferences={preferences} />
    </div>
  );
}
