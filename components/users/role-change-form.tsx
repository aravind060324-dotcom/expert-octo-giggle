"use client";

import { useActionState } from "react";

import { updateUserRoleAction, type ActionResult } from "@/lib/actions/users";

const initialState: ActionResult = {};

const selectClassName =
  "h-8 rounded border border-outline-variant bg-card px-2 text-label-sm text-foreground";

export function RoleChangeForm({
  userId,
  role,
}: {
  userId: string;
  role: string;
}) {
  const [state, formAction, pending] = useActionState(
    updateUserRoleAction,
    initialState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-1">
      <input type="hidden" name="userId" value={userId} />
      <select
        name="role"
        defaultValue={role}
        className={selectClassName}
        disabled={pending}
        onChange={(event) => event.currentTarget.form?.requestSubmit()}
      >
        <option value="admin">Admin</option>
        <option value="procurement_manager">Manager</option>
        <option value="procurement_executive">Executive</option>
        <option value="viewer">Viewer</option>
      </select>
      {state.error ? (
        <p className="text-label-sm text-danger">{state.error}</p>
      ) : null}
      {state.success ? (
        <p className="text-label-sm text-muted-foreground">{state.success}</p>
      ) : null}
    </form>
  );
}
