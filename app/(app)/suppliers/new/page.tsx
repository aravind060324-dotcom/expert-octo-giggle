import { PageHeader } from "@/components/layout/page-header";
import { SupplierForm } from "@/components/suppliers/supplier-form";
import { requireWorkspace } from "@/lib/auth/workspace";

export default async function NewSupplierPage() {
  await requireWorkspace();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Add supplier"
        description="Create a supplier master record for purchase orders."
      />
      <SupplierForm mode="create" />
    </div>
  );
}
