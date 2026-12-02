import { PageHeader } from "@/components/layout/page-header";
import { CreatePoForm } from "@/components/purchase-orders/create-po-form";
import { requireWorkspace } from "@/lib/auth/workspace";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Supplier } from "@/lib/types/database";

export default async function NewPurchaseOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ supplierId?: string }>;
}) {
  const workspace = await requireWorkspace();
  const params = await searchParams;
  const supabase = await createClient();

  const [{ data: suppliers }, { data: profiles }] = await Promise.all([
    supabase
      .from("suppliers")
      .select("*")
      .eq("status", "active")
      .order("name"),
    supabase
      .from("profiles")
      .select("*")
      .eq("organization_id", workspace.organization.id)
      .order("full_name"),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="New purchase order"
        description="Set the commitment date once — original date stays immutable."
      />
      <CreatePoForm
        suppliers={(suppliers ?? []) as Supplier[]}
        profiles={(profiles ?? []) as Profile[]}
        defaultSupplierId={params.supplierId}
        defaultOwnerId={workspace.userId}
      />
    </div>
  );
}
