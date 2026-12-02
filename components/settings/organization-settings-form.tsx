"use client";

import { useActionState } from "react";

import { AuthFormMessage } from "@/components/auth/auth-form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  updateOrganizationSettingsAction,
  type ActionResult,
} from "@/lib/actions/organization";
import type { Organization, Profile } from "@/lib/types/database";

const initialState: ActionResult = {};

const selectClassName =
  "h-9 w-full rounded border border-outline-variant bg-card px-3 text-body-sm text-foreground focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none";

export function OrganizationSettingsForm({
  organization,
  members,
}: {
  organization: Organization;
  members: Pick<Profile, "id" | "full_name">[];
}) {
  const [state, formAction, pending] = useActionState(
    updateOrganizationSettingsAction,
    initialState,
  );

  return (
    <form
      action={formAction}
      className="max-w-xl space-y-4 rounded-md border border-outline-variant bg-card p-6"
    >
      <div className="border-b border-outline-variant pb-3">
        <h2 className="text-title-lg text-foreground">Organization profile</h2>
        <p className="text-body-sm text-muted-foreground">
          Shown in the app shell and on operational documents.
        </p>
      </div>
      <div className="space-y-1">
        <Label htmlFor="name">
          Company name <span className="text-danger">*</span>
        </Label>
        <Input id="name" name="name" defaultValue={organization.name} required />
      </div>
      <div className="space-y-1">
        <Label htmlFor="industry">Industry</Label>
        <Input
          id="industry"
          name="industry"
          defaultValue={organization.industry ?? ""}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="address">Plant / Office address</Label>
        <Input
          id="address"
          name="address"
          defaultValue={organization.address ?? ""}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="contact">Contact</Label>
        <Input
          id="contact"
          name="contact"
          defaultValue={organization.contact ?? ""}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="timezone">
          Timezone <span className="text-danger">*</span>
        </Label>
        <Input
          id="timezone"
          name="timezone"
          defaultValue={organization.timezone}
          required
        />
      </div>

      <div className="border-t border-outline-variant pt-4">
        <h3 className="text-title-md text-foreground">Assignment rules</h3>
        <p className="mb-3 text-body-sm text-muted-foreground">
          Defaults for new POs and follow-ups (Phase 2).
        </p>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="defaultPoOwnerId">Default PO owner</Label>
            <select
              id="defaultPoOwnerId"
              name="defaultPoOwnerId"
              className={selectClassName}
              defaultValue={organization.default_po_owner_id ?? ""}
            >
              <option value="">Creator (current user)</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.full_name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="defaultFollowUpAssigneeId">
              Default follow-up assignee
            </Label>
            <select
              id="defaultFollowUpAssigneeId"
              name="defaultFollowUpAssigneeId"
              className={selectClassName}
              defaultValue={organization.default_follow_up_assignee_id ?? ""}
            >
              <option value="">Creator (current user)</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.full_name}
                </option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2 text-body-sm">
            <input
              type="checkbox"
              name="autoAssignFollowUpsToPoOwner"
              defaultChecked={
                organization.auto_assign_follow_ups_to_po_owner ?? true
              }
              className="size-4"
            />
            Prefer PO owner when scheduling follow-ups linked to a PO
          </label>
        </div>
      </div>

      <AuthFormMessage error={state.error} success={state.success} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save settings"}
      </Button>
    </form>
  );
}
