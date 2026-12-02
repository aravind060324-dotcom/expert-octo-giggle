"use client";

import { useActionState } from "react";

import { AuthFormMessage } from "@/components/auth/auth-form-message";
import { Button } from "@/components/ui/button";
import {
  transitionPurchaseOrderStatusAction,
  type ActionResult,
} from "@/lib/actions/purchase-orders";
import { PO_STATUS_LABELS, type PoStatus } from "@/lib/domain/po-status";

const initialState: ActionResult = {};

export function StatusTransitionForm({
  purchaseOrderId,
  allowed,
}: {
  purchaseOrderId: string;
  allowed: PoStatus[];
}) {
  const [state, formAction, pending] = useActionState(
    transitionPurchaseOrderStatusAction,
    initialState,
  );

  if (allowed.length === 0) {
    return (
      <p className="text-body-sm text-muted-foreground">No further status changes available.</p>
    );
  }

  return (
    <form action={formAction} className="space-y-3 rounded-md border border-outline-variant bg-card p-4">
      <input type="hidden" name="purchaseOrderId" value={purchaseOrderId} />
      <p className="text-title-md text-foreground">Update status</p>
      <select
        name="status"
        className="h-9 w-full rounded border border-outline-variant bg-card px-3 text-body-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
        defaultValue={allowed[0]}
      >
        {allowed.map((status) => (
          <option key={status} value={status}>
            {PO_STATUS_LABELS[status]}
          </option>
        ))}
      </select>
      <AuthFormMessage error={state.error} success={state.success} />
      <Button type="submit" disabled={pending} size="sm">
        {pending ? "Updating…" : "Apply status"}
      </Button>
    </form>
  );
}
