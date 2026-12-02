"use client";

import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/lib/actions/notifications";

export function MarkNotificationReadButton({
  notificationId,
}: {
  notificationId: string;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() => {
        startTransition(async () => {
          await markNotificationReadAction(notificationId);
        });
      }}
    >
      {pending ? "…" : "Mark read"}
    </Button>
  );
}

export function MarkAllNotificationsReadButton() {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="outline"
      disabled={pending}
      onClick={() => {
        startTransition(async () => {
          await markAllNotificationsReadAction();
        });
      }}
    >
      {pending ? "Updating…" : "Mark all read"}
    </Button>
  );
}
