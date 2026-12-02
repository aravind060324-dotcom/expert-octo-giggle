import Link from "next/link";
import { notFound } from "next/navigation";

import { FollowUpDraftButton } from "@/components/ai/follow-up-draft-button";
import { FollowUpHistory } from "@/components/follow-ups/follow-up-history";
import { PageHeader } from "@/components/layout/page-header";
import { PoAttachmentsPanel } from "@/components/purchase-orders/po-attachments-panel";
import { RecordDeliveryForm } from "@/components/purchase-orders/record-delivery-form";
import { ReviseCommitmentForm } from "@/components/purchase-orders/revise-commitment-form";
import { StatusTransitionForm } from "@/components/purchase-orders/status-transition-form";
import { Panel, PanelHeader } from "@/components/shared/panel";
import {
  StatusBadge,
  poStatusTone,
  priorityTone,
} from "@/components/shared/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { requireWorkspace } from "@/lib/auth/workspace";
import { canUploadAttachments } from "@/lib/domain/permissions";
import { isOverdue } from "@/lib/domain/overdue";
import {
  getAllowedTransitions,
  PO_STATUS_LABELS,
  type PoStatus,
} from "@/lib/domain/po-status";
import {
  pendingQuantity,
  poPendingQuantity,
  transitionContextFromLines,
} from "@/lib/domain/quantities";
import { formatDate, formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type {
  CommitmentRevision,
  DeliveryUpdate,
  FollowUpTask,
  Profile,
  PurchaseOrder,
  PurchaseOrderAttachment,
  PurchaseOrderItem,
  Supplier,
} from "@/lib/types/database";
import { cn } from "@/lib/utils";

function MetaCell({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-label-md text-muted-foreground">{label}</p>
      <div className="text-body-sm text-foreground">{children}</div>
    </div>
  );
}

export default async function PurchaseOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const workspace = await requireWorkspace();
  const { id } = await params;
  const supabase = await createClient();

  const { data: po } = await supabase
    .from("purchase_orders")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!po) notFound();
  const order = po as PurchaseOrder;

  const [
    { data: supplier },
    { data: owner },
    { data: lines },
    { data: revisions },
    { data: deliveries },
    { data: followUps },
    { data: attachmentRows },
  ] = await Promise.all([
    supabase.from("suppliers").select("*").eq("id", order.supplier_id).maybeSingle(),
    order.owner_id
      ? supabase.from("profiles").select("*").eq("id", order.owner_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("purchase_order_items")
      .select("*")
      .eq("purchase_order_id", id)
      .order("created_at"),
    supabase
      .from("commitment_revisions")
      .select("*")
      .eq("purchase_order_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("delivery_updates")
      .select("*")
      .eq("purchase_order_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("follow_up_tasks")
      .select(
        "*, assignee:profiles!follow_up_tasks_assigned_to_fkey(full_name), purchase_orders(po_number)",
      )
      .eq("purchase_order_id", id)
      .order("follow_up_at", { ascending: false })
      .limit(25),
    supabase
      .from("purchase_order_attachments")
      .select("*")
      .eq("purchase_order_id", id)
      .order("created_at", { ascending: false }),
  ]);

  const items = (lines ?? []) as PurchaseOrderItem[];
  const lineQty = items.map((line) => ({
    orderedQuantity: Number(line.quantity_ordered),
    receivedQuantity: Number(line.quantity_received),
  }));
  const pending = poPendingQuantity(lineQty);
  const overdue = isOverdue({
    currentCommittedDeliveryDate: order.current_committed_delivery_date,
    pendingQuantity: pending,
    status: order.status as PoStatus,
  });
  const ctx = transitionContextFromLines(lineQty);
  const allowed = getAllowedTransitions(order.status as PoStatus, ctx);
  const closed = order.status === "delivered" || order.status === "cancelled";
  const supplierRow = supplier as Supplier | null;

  const timeline = [
    ...(revisions as CommitmentRevision[] | null ?? []).map((revision) => ({
      id: revision.id,
      at: revision.created_at,
      kind: "revision" as const,
      title: `Commitment ${formatDate(revision.previous_date)} → ${formatDate(revision.new_date)}`,
      detail: revision.reason,
    })),
    ...(deliveries as DeliveryUpdate[] | null ?? []).map((delivery) => ({
      id: delivery.id,
      at: delivery.created_at,
      kind: "delivery" as const,
      title: "Delivery update",
      detail: [
        delivery.dispatch_date
          ? `Dispatch ${formatDate(delivery.dispatch_date)}`
          : null,
        delivery.receipt_date
          ? `Receipt ${formatDate(delivery.receipt_date)}`
          : null,
        delivery.remarks,
      ]
        .filter(Boolean)
        .join(" · "),
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={order.po_number}
        description={supplierRow?.name ?? "Purchase order"}
        actions={
          !closed ? (
            <Link
              href={`/purchase-orders/${order.id}/edit`}
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              Edit header
            </Link>
          ) : null
        }
      />

      <Panel>
        <div className="grid gap-4 p-4 md:grid-cols-3">
          <MetaCell label="Status">
            <div className="flex flex-wrap gap-2">
              <StatusBadge
                label={PO_STATUS_LABELS[order.status as PoStatus]}
                tone={poStatusTone(order.status)}
              />
              {overdue ? <StatusBadge label="Overdue" tone="danger" /> : null}
            </div>
          </MetaCell>
          <MetaCell label="Priority">
            <StatusBadge
              label={order.priority}
              tone={priorityTone(order.priority)}
            />
          </MetaCell>
          <MetaCell label="Owner">
            {(owner as Profile | null)?.full_name ?? "Unassigned"}
          </MetaCell>
          <MetaCell label="PO date">
            <span className="tabular-nums">{formatDate(order.po_date)}</span>
          </MetaCell>
          <MetaCell label="Original commitment">
            <span className="tabular-nums">
              {formatDate(order.original_committed_delivery_date)}
            </span>
          </MetaCell>
          <MetaCell label="Current commitment">
            <span
              className={cn(
                "tabular-nums",
                overdue && "text-danger",
              )}
            >
              {formatDate(order.current_committed_delivery_date)}
            </span>
          </MetaCell>
          <MetaCell label="Pending quantity">
            <span className="tabular-nums">{pending}</span>
          </MetaCell>
          {supplierRow ? (
            <MetaCell label="Supplier">
              <Link
                href={`/suppliers/${supplierRow.id}`}
                className="text-primary hover:underline"
              >
                {supplierRow.name}
              </Link>
            </MetaCell>
          ) : null}
          {order.notes ? (
            <div className="md:col-span-2">
              <MetaCell label="Notes">{order.notes}</MetaCell>
            </div>
          ) : null}
        </div>
      </Panel>

      <Panel>
        <PanelHeader
          title="Documents"
          description="PO attachments stored under your organization path"
        />
        <PoAttachmentsPanel
          purchaseOrderId={order.id}
          attachments={(attachmentRows ?? []) as PurchaseOrderAttachment[]}
          canUpload={canUploadAttachments(workspace.profile.role)}
        />
      </Panel>

      <Panel>
        <PanelHeader title="Line items" />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead className="border-b border-outline-variant bg-surface-low">
              <tr>
                {["Material", "Part #", "Ordered", "Received", "Pending"].map(
                  (heading) => (
                    <th key={heading} scope="col" className="px-3 py-2">
                      <span className="text-label-md text-muted-foreground">
                        {heading}
                      </span>
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {items.map((line) => (
                <tr key={line.id} className="hover:bg-surface-low">
                  <td className="px-3 py-3 text-body-sm text-foreground">
                    {line.material}
                  </td>
                  <td className="px-3 py-3 font-mono text-mono-sm text-muted-foreground tabular-nums">
                    {line.part_number ?? "—"}
                  </td>
                  <td className="px-3 py-3 text-body-sm tabular-nums">
                    {line.quantity_ordered} {line.uom}
                  </td>
                  <td className="px-3 py-3 text-body-sm tabular-nums">
                    {line.quantity_received}
                  </td>
                  <td className="px-3 py-3 text-body-sm tabular-nums">
                    {pendingQuantity({
                      orderedQuantity: Number(line.quantity_ordered),
                      receivedQuantity: Number(line.quantity_received),
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      {!closed ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <StatusTransitionForm purchaseOrderId={order.id} allowed={allowed} />
          <ReviseCommitmentForm
            purchaseOrderId={order.id}
            currentDate={order.current_committed_delivery_date}
          />
          <RecordDeliveryForm purchaseOrderId={order.id} lines={items} />
        </div>
      ) : null}

      <Panel>
        <PanelHeader
          title="Delivery timeline"
          description="Commitment revisions and delivery updates in one history"
        />
        <div className="divide-y divide-outline-variant">
          {timeline.length === 0 ? (
            <p className="px-4 py-8 text-center text-body-sm text-muted-foreground">
              No revisions or delivery updates yet.
            </p>
          ) : (
            timeline.map((event) => (
              <div key={event.id} className="flex gap-3 px-4 py-3">
                <div className="mt-1 size-2 shrink-0 rounded-full bg-primary" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      label={event.kind}
                      tone={event.kind === "revision" ? "warning" : "info"}
                    />
                    <p className="text-title-md text-foreground">{event.title}</p>
                    <p className="text-label-sm text-muted-foreground tabular-nums">
                      {formatDateTime(event.at)}
                    </p>
                  </div>
                  {event.detail ? (
                    <p className="mt-1 text-body-sm text-muted-foreground">
                      {event.detail}
                    </p>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </div>
      </Panel>

      {!closed ? <FollowUpDraftButton purchaseOrderId={order.id} /> : null}

      <FollowUpHistory
        tasks={
          (followUps ?? []) as (FollowUpTask & {
            assignee?: Pick<Profile, "full_name"> | null;
            purchase_orders?: { po_number: string } | null;
          })[]
        }
        title="Follow-up history"
        description="Supplier touches linked to this purchase order"
        createHref={`/follow-ups/new?supplierId=${order.supplier_id}&purchaseOrderId=${order.id}`}
      />
    </div>
  );
}
