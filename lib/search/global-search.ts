import { PO_STATUS_LABELS, type PoStatus } from "@/lib/domain/po-status";
import type { SupabaseClient } from "@supabase/supabase-js";

export type SearchResultKind = "supplier" | "purchase_order" | "follow_up";

export type SearchResult = {
  kind: SearchResultKind;
  id: string;
  title: string;
  subtitle: string;
  href: string;
};

function normalizeQuery(q: string): string {
  return q.trim().replace(/\s+/g, " ").slice(0, 80);
}

/** Strip PostgREST filter metacharacters from user input. */
function sanitizeForFilter(q: string): string {
  return q.replace(/[%_,.()"'\\]/g, " ").replace(/\s+/g, " ").trim();
}

function matches(haystack: string | null | undefined, needle: string): boolean {
  if (!haystack) return false;
  return haystack.toLowerCase().includes(needle.toLowerCase());
}

/**
 * Org-scoped search across suppliers, POs (number / material / part / status / owner),
 * and follow-up assignees. RLS still applies via the user-scoped client.
 */
export async function runGlobalSearch(
  supabase: SupabaseClient,
  rawQuery: string,
  opts?: { limit?: number },
): Promise<SearchResult[]> {
  const q = normalizeQuery(rawQuery);
  const safe = sanitizeForFilter(q);
  if (safe.length < 2) return [];

  const limit = opts?.limit ?? 40;
  const pattern = `%${safe}%`;

  const [
    { data: suppliers },
    { data: purchaseOrders },
    { data: lineItems },
    { data: profiles },
    { data: followUps },
  ] = await Promise.all([
    supabase
      .from("suppliers")
      .select("id, name, category, status")
      .or(
        `name.ilike.${pattern},category.ilike.${pattern},contact_name.ilike.${pattern}`,
      )
      .limit(15),
    supabase
      .from("purchase_orders")
      .select(
        "id, po_number, status, priority, suppliers(name), owner:profiles!purchase_orders_owner_id_fkey(full_name)",
      )
      .ilike("po_number", pattern)
      .limit(20),
    supabase
      .from("purchase_order_items")
      .select(
        "material, part_number, purchase_order_id, purchase_orders(id, po_number, status, suppliers(name))",
      )
      .or(`material.ilike.${pattern},part_number.ilike.${pattern}`)
      .limit(20),
    supabase
      .from("profiles")
      .select("id, full_name")
      .ilike("full_name", pattern)
      .limit(10),
    supabase
      .from("follow_up_tasks")
      .select(
        "id, purpose, status, suppliers(name), assignee:profiles!follow_up_tasks_assigned_to_fkey(full_name), purchase_orders(po_number)",
      )
      .ilike("purpose", pattern)
      .limit(15),
  ]);

  const results: SearchResult[] = [];
  const seenPo = new Set<string>();
  const seenFollowUp = new Set<string>();

  for (const supplier of suppliers ?? []) {
    results.push({
      kind: "supplier",
      id: supplier.id,
      title: supplier.name,
      subtitle: [supplier.category, supplier.status].filter(Boolean).join(" · "),
      href: `/suppliers/${supplier.id}`,
    });
  }

  for (const po of purchaseOrders ?? []) {
    seenPo.add(po.id);
    const supplierName =
      (po.suppliers as { name?: string } | null)?.name ?? null;
    const ownerName =
      (po.owner as { full_name?: string } | null)?.full_name ?? null;
    const statusLabel =
      PO_STATUS_LABELS[po.status as PoStatus] ?? String(po.status);
    results.push({
      kind: "purchase_order",
      id: po.id,
      title: po.po_number,
      subtitle: [supplierName, statusLabel, ownerName]
        .filter(Boolean)
        .join(" · "),
      href: `/purchase-orders/${po.id}`,
    });
  }

  for (const line of lineItems ?? []) {
    const rawPo = line.purchase_orders as unknown;
    const po = (
      Array.isArray(rawPo) ? rawPo[0] : rawPo
    ) as {
      id: string;
      po_number: string;
      status: string;
      suppliers: { name?: string } | null;
    } | null;
    if (!po?.id || seenPo.has(po.id)) continue;
    seenPo.add(po.id);
    const supplierRel = po.suppliers as unknown;
    const supplierName = Array.isArray(supplierRel)
      ? (supplierRel[0] as { name?: string } | undefined)?.name
      : (supplierRel as { name?: string } | null)?.name;
    results.push({
      kind: "purchase_order",
      id: po.id,
      title: po.po_number,
      subtitle: [line.material, line.part_number, supplierName]
        .filter(Boolean)
        .join(" · "),
      href: `/purchase-orders/${po.id}`,
    });
  }

  const assigneeIds = (profiles ?? []).map((p) => p.id);
  if (assigneeIds.length > 0) {
    const { data: assignedFollowUps } = await supabase
      .from("follow_up_tasks")
      .select(
        "id, purpose, status, assigned_to, suppliers(name), assignee:profiles!follow_up_tasks_assigned_to_fkey(full_name), purchase_orders(po_number)",
      )
      .in("assigned_to", assigneeIds)
      .limit(15);

    for (const task of assignedFollowUps ?? []) {
      if (seenFollowUp.has(task.id)) continue;
      seenFollowUp.add(task.id);
      results.push({
        kind: "follow_up",
        id: task.id,
        title: task.purpose,
        subtitle: [
          (task.suppliers as { name?: string } | null)?.name,
          (task.assignee as { full_name?: string } | null)?.full_name,
          (task.purchase_orders as { po_number?: string } | null)?.po_number,
        ]
          .filter(Boolean)
          .join(" · "),
        href: `/follow-ups/${task.id}`,
      });
    }

    const { data: ownedPos } = await supabase
      .from("purchase_orders")
      .select(
        "id, po_number, status, suppliers(name), owner:profiles!purchase_orders_owner_id_fkey(full_name)",
      )
      .in("owner_id", assigneeIds)
      .limit(15);

    for (const po of ownedPos ?? []) {
      if (seenPo.has(po.id)) continue;
      seenPo.add(po.id);
      results.push({
        kind: "purchase_order",
        id: po.id,
        title: po.po_number,
        subtitle: [
          (po.suppliers as { name?: string } | null)?.name,
          PO_STATUS_LABELS[po.status as PoStatus] ?? po.status,
          (po.owner as { full_name?: string } | null)?.full_name,
        ]
          .filter(Boolean)
          .join(" · "),
        href: `/purchase-orders/${po.id}`,
      });
    }
  }

  for (const task of followUps ?? []) {
    if (seenFollowUp.has(task.id)) continue;
    seenFollowUp.add(task.id);
    results.push({
      kind: "follow_up",
      id: task.id,
      title: task.purpose,
      subtitle: [
        (task.suppliers as { name?: string } | null)?.name,
        (task.assignee as { full_name?: string } | null)?.full_name,
        (task.purchase_orders as { po_number?: string } | null)?.po_number,
      ]
        .filter(Boolean)
        .join(" · "),
      href: `/follow-ups/${task.id}`,
    });
  }

  const statusHit = (
    Object.entries(PO_STATUS_LABELS) as [PoStatus, string][]
  )
    .filter(
      ([status, label]) =>
        matches(label, q) ||
        matches(status, q) ||
        matches(status.replaceAll("_", " "), q),
    )
    .map(([status]) => status);

  if (statusHit.length > 0) {
    const { data: statusPos } = await supabase
      .from("purchase_orders")
      .select(
        "id, po_number, status, suppliers(name), owner:profiles!purchase_orders_owner_id_fkey(full_name)",
      )
      .in("status", statusHit)
      .limit(15);

    for (const po of statusPos ?? []) {
      if (seenPo.has(po.id)) continue;
      seenPo.add(po.id);
      results.push({
        kind: "purchase_order",
        id: po.id,
        title: po.po_number,
        subtitle: [
          (po.suppliers as { name?: string } | null)?.name,
          PO_STATUS_LABELS[po.status as PoStatus],
        ]
          .filter(Boolean)
          .join(" · "),
        href: `/purchase-orders/${po.id}`,
      });
    }
  }

  return results.slice(0, limit);
}
