"use client";

import { useActionState } from "react";

import { AuthFormMessage } from "@/components/auth/auth-form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  recordDeliveryAction,
  type ActionResult,
} from "@/lib/actions/purchase-orders";
import { pendingQuantity } from "@/lib/domain/quantities";
import type { PurchaseOrderItem } from "@/lib/types/database";

const initialState: ActionResult = {};

export function RecordDeliveryForm({
  purchaseOrderId,
  lines,
}: {
  purchaseOrderId: string;
  lines: PurchaseOrderItem[];
}) {
  const [state, formAction, pending] = useActionState(
    recordDeliveryAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-4 rounded-md border border-outline-variant bg-card p-4">
      <input type="hidden" name="purchaseOrderId" value={purchaseOrderId} />
      <p className="text-title-md text-foreground">Record delivery / receipt</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="dispatchDate">Dispatch date</Label>
          <Input id="dispatchDate" name="dispatchDate" type="date" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="receiptDate">Receipt date</Label>
          <Input id="receiptDate" name="receiptDate" type="date" />
        </div>
      </div>
      <div className="space-y-3">
        {lines.map((line) => {
          const pendingQty = pendingQuantity({
            orderedQuantity: Number(line.quantity_ordered),
            receivedQuantity: Number(line.quantity_received),
          });
          return (
            <div
              key={line.id}
              className="grid gap-2 rounded-md border border-outline-variant p-3 sm:grid-cols-[1fr_120px]"
            >
              <div>
                <p className="text-title-md text-foreground">{line.material}</p>
                <p className="text-label-sm text-muted-foreground">
                  Ordered {line.quantity_ordered} {line.uom} · Received{" "}
                  {line.quantity_received} · Pending {pendingQty}
                </p>
                <input type="hidden" name="lineItemId" value={line.id} />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`qty-${line.id}`}>Receive now</Label>
                <Input
                  id={`qty-${line.id}`}
                  name="quantityReceived"
                  type="number"
                  min="0"
                  step="any"
                  max={pendingQty}
                  defaultValue={0}
                />
              </div>
            </div>
          );
        })}
      </div>
      <div className="space-y-2">
        <Label htmlFor="remarks">Remarks</Label>
        <Input id="remarks" name="remarks" />
      </div>
      <AuthFormMessage error={state.error} success={state.success} />
      <Button type="submit" disabled={pending} size="sm">
        {pending ? "Recording…" : "Record delivery"}
      </Button>
    </form>
  );
}
