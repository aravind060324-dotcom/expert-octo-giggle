import { PageHeader } from "@/components/layout/page-header";
import { FollowUpForm } from "@/components/follow-ups/follow-up-form";
import { requireWorkspace } from "@/lib/auth/workspace";
import { createClient } from "@/lib/supabase/server";
import type { Profile, PurchaseOrder, Supplier } from "@/lib/types/database";

export default async function NewFollowUpPage({
  searchParams,
}: {
  searchParams: Promise<{ supplierId?: string; purchaseOrderId?: string }>;
}) {
  const workspace = await requireWorkspace();
  const params = await searchParams;
  const supabase = await createClient();

  const [{ data: suppliers }, { data: profiles }, { data: purchaseOrders }] =
    await Promise.all([
      supabase
        .from("suppliers")
        .select("*")
        .eq("status", "active")
        .order("name"),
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
        title="Add follow-up"
        description="Schedule a supplier call, email, or meeting with an optional PO link."
      />
      <FollowUpForm
        mode="create"
        suppliers={(suppliers ?? []) as Supplier[]}
        profiles={(profiles ?? []) as Profile[]}
        purchaseOrders={
          (purchaseOrders ?? []) as Pick<
            PurchaseOrder,
            "id" | "po_number" | "supplier_id"
          >[]
        }
        defaultSupplierId={params.supplierId}
        defaultPurchaseOrderId={params.purchaseOrderId}
        defaultAssigneeId={workspace.userId}
      />
    </div>
  );
}
