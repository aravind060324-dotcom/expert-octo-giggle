import Link from "next/link";
import { notFound } from "next/navigation";

import { CancelFollowUpButton } from "@/components/follow-ups/cancel-follow-up-button";
import { CompleteFollowUpForm } from "@/components/follow-ups/complete-follow-up-form";
import { PageHeader } from "@/components/layout/page-header";
import { Panel, PanelHeader } from "@/components/shared/panel";
import { StatusBadge } from "@/components/shared/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { requireWorkspace } from "@/lib/auth/workspace";
import {
  FOLLOW_UP_METHOD_LABELS,
  FOLLOW_UP_OUTCOME_LABELS,
  canManageFollowUp,
  classifyFollowUp,
  type FollowUpMethod,
  type FollowUpOutcome,
  type FollowUpStatus,
} from "@/lib/domain/follow-up";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type {
  FollowUpTask,
  Profile,
  PurchaseOrder,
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

export default async function FollowUpDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const workspace = await requireWorkspace();
  const { id } = await params;
  const supabase = await createClient();

  const { data: task } = await supabase
    .from("follow_up_tasks")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!task) notFound();
  const followUp = task as FollowUpTask;

  const [
    { data: supplier },
    { data: assignee },
    { data: creator },
    { data: purchaseOrder },
  ] = await Promise.all([
    supabase
      .from("suppliers")
      .select("*")
      .eq("id", followUp.supplier_id)
      .maybeSingle(),
    followUp.assigned_to
      ? supabase
          .from("profiles")
          .select("*")
          .eq("id", followUp.assigned_to)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    followUp.created_by
      ? supabase
          .from("profiles")
          .select("*")
          .eq("id", followUp.created_by)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    followUp.purchase_order_id
      ? supabase
          .from("purchase_orders")
          .select("*")
          .eq("id", followUp.purchase_order_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const bucket = classifyFollowUp(
    followUp.follow_up_at,
    followUp.status as FollowUpStatus,
  );
  const canManage = canManageFollowUp({
    role: workspace.profile.role,
    userId: workspace.userId,
    assignedTo: followUp.assigned_to,
    createdBy: followUp.created_by,
  });
  const open = followUp.status === "open";
  const supplierRow = supplier as Supplier | null;
  const poRow = purchaseOrder as PurchaseOrder | null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={followUp.purpose}
        description={supplierRow?.name ?? "Follow-up"}
        actions={
          open && canManage ? (
            <Link
              href={`/follow-ups/${followUp.id}/edit`}
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              Edit
            </Link>
          ) : null
        }
      />

      <Panel>
        <div className="grid gap-4 p-4 md:grid-cols-3">
          <MetaCell label="Status">
            <StatusBadge
              label={bucket}
              tone={
                bucket === "overdue"
                  ? "danger"
                  : bucket === "today"
                    ? "warning"
                    : bucket === "completed"
                      ? "success"
                      : "info"
              }
            />
          </MetaCell>
          <MetaCell label="When">
            <span className="tabular-nums">
              {formatDateTime(followUp.follow_up_at)}
            </span>
          </MetaCell>
          <MetaCell label="Method">
            {FOLLOW_UP_METHOD_LABELS[followUp.method as FollowUpMethod]}
          </MetaCell>
          <MetaCell label="Assignee">
            {(assignee as Profile | null)?.full_name ?? "Unassigned"}
          </MetaCell>
          <MetaCell label="Created by">
            {(creator as Profile | null)?.full_name ?? "—"}
          </MetaCell>
          <MetaCell label="Supplier">
            {supplierRow ? (
              <Link
                href={`/suppliers/${supplierRow.id}`}
                className="text-primary hover:underline"
              >
                {supplierRow.name}
              </Link>
            ) : (
              "—"
            )}
          </MetaCell>
          <MetaCell label="Purchase order">
            {poRow ? (
              <Link
                href={`/purchase-orders/${poRow.id}`}
                className="font-mono text-mono-sm text-primary hover:underline"
              >
                {poRow.po_number}
              </Link>
            ) : (
              "—"
            )}
          </MetaCell>
          {followUp.outcome ? (
            <MetaCell label="Outcome">
              {
                FOLLOW_UP_OUTCOME_LABELS[
                  followUp.outcome as FollowUpOutcome
                ]
              }
            </MetaCell>
          ) : null}
          {followUp.remarks ? (
            <div className="md:col-span-2">
              <MetaCell label="Remarks">{followUp.remarks}</MetaCell>
            </div>
          ) : null}
        </div>
      </Panel>

      {open && canManage ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-start">
          <Panel>
            <PanelHeader
              title="Complete follow-up"
              description="Capture outcome, optionally revise commitment, and schedule the next touch"
            />
            <div className="p-4">
              <CompleteFollowUpForm
                followUpId={followUp.id}
                hasPurchaseOrder={Boolean(followUp.purchase_order_id)}
                currentCommitmentDate={
                  poRow?.current_committed_delivery_date ?? null
                }
              />
            </div>
          </Panel>
          <CancelFollowUpButton followUpId={followUp.id} />
        </div>
      ) : null}
    </div>
  );
}
