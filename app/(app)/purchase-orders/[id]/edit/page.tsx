import { notFound, redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { EditPoForm } from "@/components/purchase-orders/edit-po-form";
import { requireWorkspace } from "@/lib/auth/workspace";
import { createClient } from "@/lib/supabase/server";
import type { Profile, PurchaseOrder, Supplier } from "@/lib/types/database";

export default async function EditPurchaseOrderPage({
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
  if (order.status === "delivered" || order.status === "cancelled") {
    redirect(`/purchase-orders/${id}`);
  }

  const [{ data: suppliers }, { data: profiles }] = await Promise.all([
    supabase.from("suppliers").select("*").order("name"),
    supabase
      .from("profiles")
      .select("*")
      .eq("organization_id", workspace.organization.id)
      .order("full_name"),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`Edit ${order.po_number}`}
        description="Header fields only — commitment changes use the revision flow."
      />
      <EditPoForm
        purchaseOrder={order}
        suppliers={(suppliers ?? []) as Supplier[]}
        profiles={(profiles ?? []) as Profile[]}
      />
    </div>
  );
}
