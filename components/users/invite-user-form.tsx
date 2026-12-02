"use client";

import { useActionState } from "react";

import { AuthFormMessage } from "@/components/auth/auth-form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { inviteUserAction, type ActionResult } from "@/lib/actions/users";

const initialState: ActionResult = {};

const selectClassName =
  "h-9 w-full rounded border border-outline-variant bg-card px-3 text-body-sm text-foreground focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none";

export function InviteUserForm() {
  const [state, formAction, pending] = useActionState(inviteUserAction, initialState);

  return (
    <form
      action={formAction}
      className="space-y-4 rounded-md border border-outline-variant bg-card p-6"
    >
      <div className="border-b border-outline-variant pb-3">
        <p className="text-title-lg text-foreground">Add workspace user</p>
        <p className="text-body-sm text-muted-foreground">
          Invite a teammate with a temporary password.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="fullName">
            Full name <span className="text-danger">*</span>
          </Label>
          <Input id="fullName" name="fullName" required />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="email">
            Work email <span className="text-danger">*</span>
          </Label>
          <Input id="email" name="email" type="email" required />
        </div>
        <div className="space-y-1">
          <Label htmlFor="password">
            Temporary password <span className="text-danger">*</span>
          </Label>
          <Input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="role">Role</Label>
          <select
            id="role"
            name="role"
            defaultValue="procurement_executive"
            className={selectClassName}
          >
            <option value="admin">Admin</option>
            <option value="procurement_manager">Procurement manager</option>
            <option value="procurement_executive">Procurement executive</option>
            <option value="viewer">Viewer (read-only)</option>
          </select>
        </div>
      </div>
      <AuthFormMessage error={state.error} success={state.success} />
      <Button type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add user"}
      </Button>
    </form>
  );
}
