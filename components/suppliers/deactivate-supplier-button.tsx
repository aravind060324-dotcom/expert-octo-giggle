"use client";

import { useActionState } from "react";

import { AuthFormMessage } from "@/components/auth/auth-form-message";
import { Button } from "@/components/ui/button";
import {
  deactivateSupplierAction,
  type ActionResult,
} from "@/lib/actions/suppliers";

const initialState: ActionResult = {};

export function DeactivateSupplierButton({ supplierId }: { supplierId: string }) {
  const [state, formAction, pending] = useActionState(
    deactivateSupplierAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="supplierId" value={supplierId} />
      <Button type="submit" variant="destructive" disabled={pending}>
        {pending ? "Deactivating…" : "Deactivate supplier"}
      </Button>
      <AuthFormMessage error={state.error} success={state.success} />
    </form>
  );
}
