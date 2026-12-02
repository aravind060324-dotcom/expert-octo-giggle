"use client";

import { useActionState } from "react";

import { AuthFormMessage } from "@/components/auth/auth-form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  importPurchaseOrdersAction,
  importSuppliersAction,
  type ImportActionResult,
} from "@/lib/actions/import";

const initial: ImportActionResult = {};

function Report({ report }: { report: NonNullable<ImportActionResult["report"]> }) {
  return (
    <div className="space-y-2 rounded border border-outline-variant bg-surface-low p-3 text-body-sm">
      <p>
        Rows: {report.totalRows} · Created: {report.created} · Failed:{" "}
        {report.failed}
      </p>
      {report.issues.length > 0 ? (
        <ul className="max-h-48 list-disc space-y-1 overflow-auto pl-5 text-danger">
          {report.issues.slice(0, 40).map((issue, index) => (
            <li key={`${issue.row}-${index}`}>
              Row {issue.row}
              {issue.field ? ` (${issue.field})` : ""}: {issue.message}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function SupplierImportForm() {
  const [state, action, pending] = useActionState(importSuppliersAction, initial);
  return (
    <form action={action} className="space-y-3">
      <p className="text-body-sm text-muted-foreground">
        Columns: <code>name</code>, optional{" "}
        <code>contact_name, email, phone, address, category, payment_terms, notes, status</code>
      </p>
      <div className="space-y-1">
        <Label htmlFor="supplier-file">CSV / Excel file</Label>
        <Input
          id="supplier-file"
          name="file"
          type="file"
          accept=".csv,.xlsx,.xls"
          required
        />
      </div>
      <AuthFormMessage error={state.error} success={state.success} />
      {state.report ? <Report report={state.report} /> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Importing…" : "Import suppliers"}
      </Button>
    </form>
  );
}

export function PurchaseOrderImportForm() {
  const [state, action, pending] = useActionState(
    importPurchaseOrdersAction,
    initial,
  );
  return (
    <form action={action} className="space-y-3">
      <p className="text-body-sm text-muted-foreground">
        Columns: <code>po_number, supplier_name, committed_delivery_date, material, quantity_ordered</code>
        . Optional: <code>po_date, priority, part_number, description, uom, unit_price, notes</code>.
        Multiple rows with the same <code>po_number</code> become line items.
      </p>
      <div className="space-y-1">
        <Label htmlFor="po-file">CSV / Excel file</Label>
        <Input
          id="po-file"
          name="file"
          type="file"
          accept=".csv,.xlsx,.xls"
          required
        />
      </div>
      <AuthFormMessage error={state.error} success={state.success} />
      {state.report ? <Report report={state.report} /> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Importing…" : "Import purchase orders"}
      </Button>
    </form>
  );
}
