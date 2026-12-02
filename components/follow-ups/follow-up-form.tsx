"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";

import { AuthFormMessage } from "@/components/auth/auth-form-message";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createFollowUpAction,
  updateFollowUpAction,
  type ActionResult,
} from "@/lib/actions/follow-ups";
import {
  FOLLOW_UP_METHOD_LABELS,
  FOLLOW_UP_METHODS,
  isoToDatetimeLocalIst,
} from "@/lib/domain/follow-up";
import type {
  FollowUpTask,
  Profile,
  PurchaseOrder,
  Supplier,
} from "@/lib/types/database";
import { cn } from "@/lib/utils";

const initialState: ActionResult = {};
const selectClass =
  "h-9 w-full rounded border border-outline-variant bg-card px-3 text-body-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none";

export function FollowUpForm({
  mode,
  suppliers,
  profiles,
  purchaseOrders,
  followUp,
  defaultSupplierId,
  defaultPurchaseOrderId,
  defaultAssigneeId,
}: {
  mode: "create" | "edit";
  suppliers: Supplier[];
  profiles: Profile[];
  purchaseOrders: Pick<PurchaseOrder, "id" | "po_number" | "supplier_id">[];
  followUp?: FollowUpTask;
  defaultSupplierId?: string;
  defaultPurchaseOrderId?: string;
  defaultAssigneeId: string;
}) {
  const action = mode === "create" ? createFollowUpAction : updateFollowUpAction;
  const [state, formAction, pending] = useActionState(action, initialState);

  const [supplierId, setSupplierId] = useState(
    followUp?.supplier_id ?? defaultSupplierId ?? "",
  );

  const filteredPos = useMemo(
    () =>
      purchaseOrders.filter(
        (po) => !supplierId || po.supplier_id === supplierId,
      ),
    [purchaseOrders, supplierId],
  );

  return (
    <form
      action={formAction}
      className="max-w-2xl space-y-4 rounded-md border border-outline-variant bg-card p-6"
    >
      {followUp ? (
        <input type="hidden" name="followUpId" value={followUp.id} />
      ) : null}

      <AuthFormMessage error={state.error} success={state.success} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="supplierId">Supplier</Label>
          <select
            id="supplierId"
            name="supplierId"
            required
            value={supplierId}
            onChange={(event) => setSupplierId(event.target.value)}
            className={selectClass}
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

        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="purchaseOrderId">Purchase order (optional)</Label>
          <select
            id="purchaseOrderId"
            name="purchaseOrderId"
            defaultValue={
              followUp?.purchase_order_id ?? defaultPurchaseOrderId ?? ""
            }
            className={selectClass}
          >
            <option value="">None</option>
            {filteredPos.map((po) => (
              <option key={po.id} value={po.id}>
                {po.po_number}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="followUpAt">Follow-up at (IST)</Label>
          <Input
            id="followUpAt"
            name="followUpAt"
            type="datetime-local"
            required
            defaultValue={
              followUp
                ? isoToDatetimeLocalIst(followUp.follow_up_at)
                : isoToDatetimeLocalIst(new Date())
            }
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="method">Method</Label>
          <select
            id="method"
            name="method"
            defaultValue={followUp?.method ?? "phone"}
            className={selectClass}
          >
            {FOLLOW_UP_METHODS.map((method) => (
              <option key={method} value={method}>
                {FOLLOW_UP_METHOD_LABELS[method]}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="assignedTo">Assignee</Label>
          <select
            id="assignedTo"
            name="assignedTo"
            defaultValue={followUp?.assigned_to ?? defaultAssigneeId}
            className={selectClass}
          >
            {profiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.full_name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="purpose">Purpose</Label>
          <textarea
            id="purpose"
            name="purpose"
            required
            rows={3}
            defaultValue={followUp?.purpose ?? ""}
            className="w-full rounded border border-outline-variant bg-card px-3 py-2 text-body-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            placeholder="Confirm dispatch date, escalate delay…"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending
            ? "Saving…"
            : mode === "create"
              ? "Create follow-up"
              : "Save changes"}
        </Button>
        <Link
          href={followUp ? `/follow-ups/${followUp.id}` : "/follow-ups"}
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
