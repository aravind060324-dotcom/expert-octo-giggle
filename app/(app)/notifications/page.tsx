import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { MarkAllNotificationsReadButton, MarkNotificationReadButton } from "@/components/notifications/mark-read-buttons";
import { EmptyState, Panel, PanelHeader } from "@/components/shared/panel";
import { StatusBadge } from "@/components/shared/status-badge";
import { requireWorkspace } from "@/lib/auth/workspace";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { AppNotification } from "@/lib/types/database";

function entityHref(notification: AppNotification): string | null {
  if (!notification.entity_type || !notification.entity_id) return null;
  if (notification.entity_type === "follow_up_task") {
    return `/follow-ups/${notification.entity_id}`;
  }
  if (notification.entity_type === "purchase_order") {
    return `/purchase-orders/${notification.entity_id}`;
  }
  if (notification.entity_type === "supplier") {
    return `/suppliers/${notification.entity_id}`;
  }
  return null;
}

export default async function NotificationsPage() {
  const workspace = await requireWorkspace();
  const supabase = await createClient();

  const { data } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", workspace.userId)
    .order("created_at", { ascending: false })
    .limit(100);

  const notifications = (data ?? []) as AppNotification[];
  const unread = notifications.filter((item) => !item.read_at).length;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Notifications"
        description="In-app alerts for overdue risk, commitment changes, and follow-ups."
        actions={
          unread > 0 ? <MarkAllNotificationsReadButton /> : null
        }
      />

      <Panel>
        <PanelHeader
          title="Inbox"
          description={
            unread > 0
              ? `${unread} unread`
              : "All caught up — recent alerts stay here for reference"
          }
        />
        {notifications.length === 0 ? (
          <EmptyState
            title="No notifications yet"
            description="When follow-ups and commitment revisions notify your team, they will land in this inbox."
          />
        ) : (
          <div className="divide-y divide-outline-variant">
            {notifications.map((notification) => {
              const href = entityHref(notification);
              return (
                <div
                  key={notification.id}
                  className="flex flex-wrap items-start justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!notification.read_at ? (
                        <StatusBadge label="Unread" tone="info" />
                      ) : null}
                      <StatusBadge
                        label={notification.type.replaceAll("_", " ")}
                        tone="neutral"
                      />
                      <p className="text-title-md text-foreground">
                        {href ? (
                          <Link
                            href={href}
                            className="hover:text-primary hover:underline"
                          >
                            {notification.title}
                          </Link>
                        ) : (
                          notification.title
                        )}
                      </p>
                    </div>
                    {notification.body ? (
                      <p className="mt-1 text-body-sm text-muted-foreground">
                        {notification.body}
                      </p>
                    ) : null}
                    <p className="mt-1 text-label-sm text-muted-foreground tabular-nums">
                      {formatDateTime(notification.created_at)}
                    </p>
                  </div>
                  {!notification.read_at ? (
                    <MarkNotificationReadButton
                      notificationId={notification.id}
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}
