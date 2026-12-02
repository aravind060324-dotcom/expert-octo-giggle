import { redirect } from "next/navigation";

import {
  PurchaseOrderImportForm,
  SupplierImportForm,
} from "@/components/import/import-panel";
import { PageHeader } from "@/components/layout/page-header";
import { Panel, PanelHeader } from "@/components/shared/panel";
import { requireWorkspace } from "@/lib/auth/workspace";
import { canRunBulkImport } from "@/lib/domain/permissions";

export default async function ImportPage() {
  const workspace = await requireWorkspace();
  if (!canRunBulkImport(workspace.profile.role)) {
    redirect("/dashboard");
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Bulk import"
        description="Import suppliers and purchase orders from CSV or Excel with a validation report."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel>
          <PanelHeader
            title="Suppliers"
            description="One supplier per row. Duplicate names are allowed."
          />
          <div className="p-4">
            <SupplierImportForm />
          </div>
        </Panel>
        <Panel>
          <PanelHeader
            title="Purchase orders"
            description="Supplier must already exist and be active. Same PO number groups line items."
          />
          <div className="p-4">
            <PurchaseOrderImportForm />
          </div>
        </Panel>
      </div>
    </div>
  );
}
