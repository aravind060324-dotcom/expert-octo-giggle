"use client";

import Link from "next/link";
import { useActionState } from "react";

import { AuthFormMessage } from "@/components/auth/auth-form-message";
import { PoLineEditor } from "@/components/purchase-orders/po-line-editor";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createPurchaseOrderAction,
  type ActionResult,
} from "@/lib/actions/purchase-orders";
import type { Profile, Supplier } from "@/lib/types/database";
import { cn } from "@/lib/utils";

const initialState: ActionResult = {};

export function CreatePoForm({
  suppliers,
  profiles,
  defaultSupplierId,
  defaultOwnerId,
}: {
  suppliers: Supplier[];
  profiles: Profile[];
  defaultSupplierId?: string;
  defaultOwnerId: string;
}) {
  const [state, formAction, pending] = useActionState(
    createPurchaseOrderAction,
    initialState,
  );

  const today = new Date().toISOString().slice(0, 10);

  return (
    <form action={formAction} className="space-y-6 rounded-md border border-outline-variant bg-card p-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="supplierId">Supplier</Label>
          <select
            id="supplierId"
            name="supplierId"
            required
            defaultValue={defaultSupplierId ?? ""}
            className="h-9 w-full rounded border border-outline-variant bg-card px-3 text-body-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          >
            <option value="" disabled>
              Select supplier
            </option>
            {suppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="poNumber">PO number</Label>
          <Input id="poNumber" name="poNumber" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="poDate">PO date</Label>
          <Input id="poDate" name="poDate" type="date" defaultValue={today} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="committedDeliveryDate">Committed delivery date</Label>
          <Input
            id="committedDeliveryDate"
            name="committedDeliveryDate"
            type="date"
            required
          />
          <p className="text-label-sm text-muted-foreground">
            Saved as both original and current commitment. Original becomes immutable.
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="priority">Priority</Label>
          <select
            id="priority"
            name="priority"
            defaultValue="medium"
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
            defaultValue={defaultOwnerId}
            className="h-9 w-full rounded border border-outline-variant bg-card px-3 text-body-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          >
            {profiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.full_name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="notes">Notes</Label>
          <Input id="notes" name="notes" />
        </div>
      </div>

      <PoLineEditor />

      <AuthFormMessage error={state.error} />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending || suppliers.length === 0}>
          {pending ? "Creating…" : "Create purchase order"}
        </Button>
        <Link href="/purchase-orders" className={cn(buttonVariants({ variant: "outline" }))}>
          Cancel
        </Link>
      </div>
      {suppliers.length === 0 ? (
        <p className="text-body-sm text-muted-foreground">
          Add an active supplier before creating a purchase order.
        </p>
      ) : null}
    </form>
  );
}
