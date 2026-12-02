"use client";

import Link from "next/link";
import { useActionState } from "react";

import { AuthFormMessage } from "@/components/auth/auth-form-message";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  updatePurchaseOrderAction,
  type ActionResult,
} from "@/lib/actions/purchase-orders";
import type { Profile, PurchaseOrder, Supplier } from "@/lib/types/database";
import { cn } from "@/lib/utils";

const initialState: ActionResult = {};

export function EditPoForm({
  purchaseOrder,
  suppliers,
  profiles,
}: {
  purchaseOrder: PurchaseOrder;
  suppliers: Supplier[];
  profiles: Profile[];
}) {
  const [state, formAction, pending] = useActionState(
    updatePurchaseOrderAction,
    initialState,
  );

  return (
    <form action={formAction} className="max-w-2xl space-y-4 rounded-md border border-outline-variant bg-card p-6">
      <input type="hidden" name="purchaseOrderId" value={purchaseOrder.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="supplierId">Supplier</Label>
          <select
            id="supplierId"
            name="supplierId"
            defaultValue={purchaseOrder.supplier_id}
            className="h-9 w-full rounded border border-outline-variant bg-card px-3 text-body-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            required
          >
            {suppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="poNumber">PO number</Label>
          <Input
            id="poNumber"
            name="poNumber"
            defaultValue={purchaseOrder.po_number}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="poDate">PO date</Label>
          <Input
            id="poDate"
            name="poDate"
            type="date"
            defaultValue={purchaseOrder.po_date}
            required
          />
        </div>
        <div className="space-y-2">
          <Label>Original commitment</Label>
          <Input
            value={purchaseOrder.original_committed_delivery_date}
            disabled
            readOnly
          />
          <p className="text-label-sm text-muted-foreground">Immutable after create.</p>
        </div>
        <div className="space-y-2">
          <Label>Current commitment</Label>
          <Input
            value={purchaseOrder.current_committed_delivery_date}
            disabled
            readOnly
          />
          <p className="text-label-sm text-muted-foreground">
            Change only via Revise commitment on the PO detail page.
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="priority">Priority</Label>
          <select
            id="priority"
            name="priority"
            defaultValue={purchaseOrder.priority}
            className="h-9 w-full rounded border border-outline-variant bg-card px-3 text-body-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="ownerId">Owner</Label>
          <select
            id="ownerId"
            name="ownerId"
            defaultValue={purchaseOrder.owner_id ?? ""}
            className="h-9 w-full rounded border border-outline-variant bg-card px-3 text-body-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          >
            <option value="">Unassigned</option>
            {profiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.full_name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="notes">Notes</Label>
          <Input id="notes" name="notes" defaultValue={purchaseOrder.notes ?? ""} />
        </div>
      </div>
      <AuthFormMessage error={state.error} success={state.success} />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
        <Link
          href={`/purchase-orders/${purchaseOrder.id}`}
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
