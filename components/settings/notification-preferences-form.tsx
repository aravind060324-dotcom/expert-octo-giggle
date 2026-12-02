"use client";

import { useActionState } from "react";

import { AuthFormMessage } from "@/components/auth/auth-form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  updateNotificationPreferencesAction,
} from "@/lib/actions/notification-preferences";
import type { ActionResult } from "@/lib/actions/result";
import type { NotificationPreference } from "@/lib/notifications/preferences";

const initialState: ActionResult = {};

export function NotificationPreferencesForm({
  preferences,
}: {
  preferences: NotificationPreference;
}) {
  const [state, formAction, pending] = useActionState(
    updateNotificationPreferencesAction,
    initialState,
  );

  return (
    <form
      action={formAction}
      className="max-w-xl space-y-4 rounded-md border border-outline-variant bg-card p-6"
    >
      <div className="border-b border-outline-variant pb-3">
        <h2 className="text-title-lg text-foreground">Notification channels</h2>
        <p className="text-body-sm text-muted-foreground">
          Quiet hours suppress email and WhatsApp; in-app alerts still appear.
        </p>
      </div>

      <label className="flex items-center gap-2 text-body-sm">
        <input
          type="checkbox"
          name="inAppEnabled"
          defaultChecked={preferences.in_app_enabled}
          className="size-4"
        />
        In-app notifications
      </label>
      <label className="flex items-center gap-2 text-body-sm">
        <input
          type="checkbox"
          name="emailEnabled"
          defaultChecked={preferences.email_enabled}
          className="size-4"
        />
        Email reminders
      </label>
      <label className="flex items-center gap-2 text-body-sm">
        <input
          type="checkbox"
          name="whatsappEnabled"
          defaultChecked={preferences.whatsapp_enabled}
          className="size-4"
        />
        WhatsApp reminders
      </label>

      <div className="space-y-1">
        <Label htmlFor="whatsappPhone">WhatsApp phone (E.164 digits)</Label>
        <Input
          id="whatsappPhone"
          name="whatsappPhone"
          placeholder="9198XXXXXXXX"
          defaultValue={preferences.whatsapp_phone ?? ""}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="quietHoursStart">Quiet hours start (HH:MM)</Label>
          <Input
            id="quietHoursStart"
            name="quietHoursStart"
            placeholder="22:00"
            defaultValue={preferences.quiet_hours_start?.slice(0, 5) ?? ""}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="quietHoursEnd">Quiet hours end (HH:MM)</Label>
          <Input
            id="quietHoursEnd"
            name="quietHoursEnd"
            placeholder="06:00"
            defaultValue={preferences.quiet_hours_end?.slice(0, 5) ?? ""}
          />
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor="timezone">Preference timezone</Label>
        <Input
          id="timezone"
          name="timezone"
          defaultValue={preferences.timezone}
          required
        />
      </div>

      <AuthFormMessage error={state.error} success={state.success} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save preferences"}
      </Button>
    </form>
  );
}
