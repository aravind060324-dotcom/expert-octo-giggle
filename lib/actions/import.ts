"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/actions/result";
import { requireWorkspace } from "@/lib/auth/workspace";
import { canRunBulkImport } from "@/lib/domain/permissions";
import {
  normalizeHeader,
  parseTabularFile,
  type ImportIssue,
  type ImportReport,
} from "@/lib/import/parse-tabular";
import { createClient } from "@/lib/supabase/server";
import { createPurchaseOrderSchema } from "@/lib/validations/purchase-order";
import { supplierSchema } from "@/lib/validations/supplier";

export type ImportActionResult = ActionResult & { report?: ImportReport };

function emptyReport(totalRows: number): ImportReport {
  return { totalRows, created: 0, skipped: 0, failed: 0, issues: [] };
}

function pushIssue(
  report: ImportReport,
  row: number,
  message: string,
  field?: string,
) {
  report.failed += 1;
  report.issues.push({ row, field, message });
}

async function readUpload(formData: FormData): Promise<
  | { ok: true; buffer: ArrayBuffer; fileName: string }
  | { ok: false; error: string }
> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Choose a CSV or Excel file" };
  }
  if (file.size > 5 * 1024 * 1024) {
    return { ok: false, error: "Import file must be 5 MB or smaller" };
  }
  return {
    ok: true,
    buffer: await file.arrayBuffer(),
    fileName: file.name || "import.xlsx",
  };
}

export async function importSuppliersAction(
  _prev: ImportActionResult,
  formData: FormData,
): Promise<ImportActionResult> {
  const workspace = await requireWorkspace();
  if (!canRunBulkImport(workspace.profile.role)) {
    return { error: "Only admins and managers can import suppliers." };
  }

  const upload = await readUpload(formData);
  if (!upload.ok) return { error: upload.error };

  const parsed = parseTabularFile(upload.buffer, upload.fileName);
  if (parsed.error) return { error: parsed.error };

  const report = emptyReport(parsed.rows.length);
  const supabase = await createClient();
  const orgId = workspace.organization.id;

  for (let index = 0; index < parsed.rows.length; index += 1) {
    const row = parsed.rows[index]!;
    const rowNum = index + 2; // header is row 1
    const input = {
      name: row.name || row.supplier_name || "",
      contactName: row.contact_name || row.contact || "",
      email: row.email || "",
      phone: row.phone || "",
      address: row.address || "",
      category: row.category || "",
      paymentTerms: row.payment_terms || row.terms || "",
      notes: row.notes || "",
      status: (row.status || "active").toLowerCase() === "inactive"
        ? "inactive"
        : "active",
    };

    const validated = supplierSchema.safeParse(input);
    if (!validated.success) {
      pushIssue(
        report,
        rowNum,
        validated.error.issues[0]?.message ?? "Invalid row",
        validated.error.issues[0]?.path?.[0]?.toString(),
      );
      continue;
    }

    const { error } = await supabase.from("suppliers").insert({
      organization_id: orgId,
      name: validated.data.name,
      contact_name: validated.data.contactName || null,
      email: validated.data.email || null,
      phone: validated.data.phone || null,
      address: validated.data.address || null,
      category: validated.data.category || null,
      payment_terms: validated.data.paymentTerms || null,
      notes: validated.data.notes || null,
      status: validated.data.status,
    });

    if (error) {
      pushIssue(report, rowNum, error.message);
      continue;
    }
    report.created += 1;
  }

  await supabase.from("audit_logs").insert({
    organization_id: orgId,
    actor_id: workspace.userId,
    action: "import.suppliers",
    entity_type: "supplier",
    entity_id: orgId,
    after_data: report,
  });

  revalidatePath("/suppliers");
  revalidatePath("/import");
  return {
    success: `Imported ${report.created} supplier(s). ${report.failed} failed.`,
    report,
  };
}

export async function importPurchaseOrdersAction(
  _prev: ImportActionResult,
  formData: FormData,
): Promise<ImportActionResult> {
  const workspace = await requireWorkspace();
  if (!canRunBulkImport(workspace.profile.role)) {
    return { error: "Only admins and managers can import purchase orders." };
  }

  const upload = await readUpload(formData);
  if (!upload.ok) return { error: upload.error };

  const parsed = parseTabularFile(upload.buffer, upload.fileName);
  if (parsed.error) return { error: parsed.error };

  const report = emptyReport(parsed.rows.length);
  const supabase = await createClient();
  const orgId = workspace.organization.id;

  const { data: suppliers } = await supabase
    .from("suppliers")
    .select("id, name, status")
    .eq("organization_id", orgId);

  const byName = new Map(
    (suppliers ?? []).map((s) => [normalizeHeader(s.name), s]),
  );

  // Group multi-line POs by po_number
  const groups = new Map<string, typeof parsed.rows>();
  for (const row of parsed.rows) {
    const key = row.po_number || row.ponumber || "";
    if (!key) continue;
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }

  if (groups.size === 0) {
    return {
      error:
        "No PO rows found. Required columns include po_number, supplier_name, committed_delivery_date, material, quantity_ordered.",
    };
  }

  report.totalRows = parsed.rows.length;

  for (const [poNumber, rows] of groups) {
    const first = rows[0]!;
    const rowNum = parsed.rows.indexOf(first) + 2;
    const supplierKey = normalizeHeader(
      first.supplier_name || first.supplier || "",
    );
    const supplier = byName.get(supplierKey);
    if (!supplier || supplier.status !== "active") {
      pushIssue(
        report,
        rowNum,
        `Active supplier not found for "${first.supplier_name || first.supplier}"`,
        "supplier_name",
      );
      continue;
    }

    const lines = rows.map((row) => ({
      material: row.material || row.item || "",
      partNumber: row.part_number || row.part || "",
      description: row.description || "",
      quantityOrdered: row.quantity_ordered || row.qty || row.quantity || "0",
      uom: row.uom || "pcs",
      unitPrice: row.unit_price || row.price || "",
    }));

    const validated = createPurchaseOrderSchema.safeParse({
      supplierId: supplier.id,
      poNumber,
      poDate: first.po_date || first.date || new Date().toISOString().slice(0, 10),
      committedDeliveryDate:
        first.committed_delivery_date ||
        first.commitment_date ||
        first.delivery_date ||
        "",
      priority: (first.priority || "medium").toLowerCase(),
      ownerId: "",
      notes: first.notes || "",
      lines,
    });

    if (!validated.success) {
      pushIssue(
        report,
        rowNum,
        validated.error.issues[0]?.message ?? "Invalid PO",
      );
      continue;
    }

    const data = validated.data;
    const defaultOwner =
      workspace.organization.default_po_owner_id ?? workspace.userId;

    const { data: created, error: poError } = await supabase
      .from("purchase_orders")
      .insert({
        organization_id: orgId,
        supplier_id: data.supplierId,
        po_number: data.poNumber,
        po_date: data.poDate,
        original_committed_delivery_date: data.committedDeliveryDate,
        current_committed_delivery_date: data.committedDeliveryDate,
        priority: data.priority,
        owner_id: defaultOwner,
        status: "created",
        notes: data.notes || null,
      })
      .select("id")
      .single();

    if (poError || !created) {
      pushIssue(report, rowNum, poError?.message ?? "Could not create PO");
      continue;
    }

    const { error: lineError } = await supabase.from("purchase_order_items").insert(
      data.lines.map((line) => ({
        organization_id: orgId,
        purchase_order_id: created.id,
        material: line.material,
        part_number: line.partNumber || null,
        description: line.description || null,
        quantity_ordered: line.quantityOrdered,
        quantity_received: 0,
        uom: line.uom,
        unit_price:
          line.unitPrice === "" || line.unitPrice === undefined
            ? null
            : Number(line.unitPrice),
      })),
    );

    if (lineError) {
      await supabase.from("purchase_orders").delete().eq("id", created.id);
      pushIssue(report, rowNum, lineError.message);
      continue;
    }

    report.created += 1;
  }

  // Recount failed vs created at PO level for message clarity
  const issues: ImportIssue[] = report.issues;

  await supabase.from("audit_logs").insert({
    organization_id: orgId,
    actor_id: workspace.userId,
    action: "import.purchase_orders",
    entity_type: "purchase_order",
    entity_id: orgId,
    after_data: { ...report, groups: groups.size },
  });

  revalidatePath("/purchase-orders");
  revalidatePath("/import");
  return {
    success: `Imported ${report.created} purchase order(s). ${issues.length} issue(s).`,
    report: { ...report, failed: issues.length },
  };
}
