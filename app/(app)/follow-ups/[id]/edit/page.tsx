import { notFound } from "next/navigation";

import { FollowUpForm } from "@/components/follow-ups/follow-up-form";
import { PageHeader } from "@/components/layout/page-header";
import { requireWorkspace } from "@/lib/auth/workspace";
import { canManageFollowUp } from "@/lib/domain/follow-up";
import { createClient } from "@/lib/supabase/server";
import type {
  FollowUpTask,
  Profile,
  PurchaseOrder,
  Supplier,
} from "@/lib/types/database";

export default async function EditFollowUpPage({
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

  if (followUp.status !== "open") notFound();
  if (
    !canManageFollowUp({
      role: workspace.profile.role,
      userId: workspace.userId,
      assignedTo: followUp.assigned_to,
      createdBy: followUp.created_by,
    })
  ) {
    notFound();
  }

  const [{ data: suppliers }, { data: profiles }, { data: purchaseOrders }] =
    await Promise.all([
      supabase.from("suppliers").select("*").order("name"),
      supabase.from("profiles").select("*").order("full_name"),
      supabase
        .from("purchase_orders")
        .select("id, po_number, supplier_id")
        .not("status", "eq", "cancelled")
        .order("po_date", { ascending: false })
        .limit(200),
    ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Edit follow-up"
        description="Update timing, assignee, method, or purpose while the task is open."
      />
      <FollowUpForm
        mode="edit"
        followUp={followUp}
        suppliers={(suppliers ?? []) as Supplier[]}
        profiles={(profiles ?? []) as Profile[]}
        purchaseOrders={
          (purchaseOrders ?? []) as Pick<
            PurchaseOrder,
            "id" | "po_number" | "supplier_id"
          >[]
        }
        defaultAssigneeId={followUp.assigned_to ?? workspace.userId}
      />
    </div>
  );
}
