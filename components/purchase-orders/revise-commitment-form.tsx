"use client";

import { useActionState } from "react";

import { AuthFormMessage } from "@/components/auth/auth-form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  reviseCommitmentAction,
  type ActionResult,
} from "@/lib/actions/purchase-orders";

const initialState: ActionResult = {};

export function ReviseCommitmentForm({
  purchaseOrderId,
  currentDate,
}: {
  purchaseOrderId: string;
  currentDate: string;
}) {
  const [state, formAction, pending] = useActionState(
    reviseCommitmentAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-3 rounded-md border border-outline-variant bg-card p-4">
      <input type="hidden" name="purchaseOrderId" value={purchaseOrderId} />
      <p className="text-title-md text-foreground">Revise commitment date</p>
      <p className="text-label-sm text-muted-foreground">
        Current: {currentDate}. Original commitment stays unchanged.
      </p>
      <div className="space-y-2">
        <Label htmlFor="newDate">New date</Label>
        <Input id="newDate" name="newDate" type="date" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="reason">Reason</Label>
        <Input id="reason" name="reason" required placeholder="Supplier delay, material hold…" />
      </div>
      <AuthFormMessage error={state.error} success={state.success} />
      <Button type="submit" disabled={pending} size="sm">
        {pending ? "Saving…" : "Save revision"}
      </Button>
    </form>
  );
}
