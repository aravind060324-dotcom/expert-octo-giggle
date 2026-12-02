import { NextResponse } from "next/server";

import { getWorkspace } from "@/lib/auth/workspace";
import { isOverdue } from "@/lib/domain/overdue";
import { PO_STATUS_LABELS, type PoStatus } from "@/lib/domain/po-status";
import { poPendingQuantity } from "@/lib/domain/quantities";
import {
  formatDelayDays,
  formatPercent,
  parsePerformancePeriod,
} from "@/lib/domain/performance";
import { classifyFollowUp } from "@/lib/domain/follow-up";
import { csvResponse } from "@/lib/export/csv";
import {
  buildOrgPerformance,
  loadPurchaseOrdersForPerformance,
  performanceCsvRows,
} from "@/lib/reports/performance-data";
import { createClient } from "@/lib/supabase/server";
import type {
  FollowUpTask,
  PurchaseOrder,
  PurchaseOrderItem,
  Supplier,
} from "@/lib/types/database";

const REPORTS = [
  "open-pos",
  "overdue-pos",
  "upcoming-deliveries",
  "supplier-performance",
  "follow-up-activity",
  "monthly-summary",
] as const;

type ReportId = (typeof REPORTS)[number];

type PoRow = PurchaseOrder & {
  suppliers: Pick<Supplier, "name"> | null;
  purchase_order_items: Pick<
    PurchaseOrderItem,
    "quantity_ordered" | "quantity_received" | "material" | "uom"
  >[];
};

function isReportId(value: string): value is ReportId {
  return (REPORTS as readonly string[]).includes(value);
}

function daysUntil(dateStr: string, today: Date): number {
  const target = new Date(`${dateStr}T12:00:00+05:30`);
  const start = new Date(today);
  start.setHours(12, 0, 0, 0);
  return Math.ceil((target.getTime() - start.getTime()) / 86_400_000);
}

function annotate(row: PoRow, today: Date) {
  const pending = poPendingQuantity(
    (row.purchase_order_items ?? []).map((line) => ({
      orderedQuantity: Number(line.quantity_ordered),
      receivedQuantity: Number(line.quantity_received),
    })),
  );
  const overdue = isOverdue(
    {
      currentCommittedDeliveryDate: row.current_committed_delivery_date,
      pendingQuantity: pending,
      status: row.status as PoStatus,
    },
    today,
  );
  return { row, pending, overdue };
}

export async function GET(
  request: Request,
  context: { params: Promise<{ report: string }> },
) {
  const workspace = await getWorkspace();
  if (!workspace || !workspace.organization.onboarding_completed) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { report } = await context.params;
  if (!isReportId(report)) {
    return NextResponse.json({ error: "Unknown report" }, { status: 404 });
  }

  const url = new URL(request.url);
  const period = parsePerformancePeriod(url.searchParams.get("period"));
  const supabase = await createClient();
  const today = new Date();

  if (report === "supplier-performance") {
    const rows = await loadPurchaseOrdersForPerformance(supabase);
    const bundle = buildOrgPerformance(rows, period, today);
    return csvResponse(
      `supplier-performance-${period}.csv`,
      [
        "Supplier",
        "Completed",
        "Original OTD %",
        "Latest OTD %",
        "Avg delay (days)",
        "Revisions",
        "Pending orders",
      ],
      performanceCsvRows(bundle.suppliers),
    );
  }

  if (report === "follow-up-activity") {
    const { data } = await supabase
      .from("follow_up_tasks")
      .select(
        "*, suppliers(name), assignee:profiles!follow_up_tasks_assigned_to_fkey(full_name), purchase_orders(po_number)",
      )
      .order("follow_up_at", { ascending: false })
      .limit(1000);

    const rows = (data ?? []) as (FollowUpTask & {
      suppliers: { name?: string } | null;
      assignee: { full_name?: string } | null;
      purchase_orders: { po_number?: string } | null;
    })[];

    return csvResponse(
      "follow-up-activity.csv",
      [
        "Follow-up at",
        "Supplier",
        "PO",
        "Assignee",
        "Method",
        "Purpose",
        "Status",
        "Outcome",
        "Bucket",
      ],
      rows.map((row) => [
        row.follow_up_at,
        row.suppliers?.name ?? "",
        row.purchase_orders?.po_number ?? "",
        row.assignee?.full_name ?? "",
        row.method,
        row.purpose,
        row.status,
        row.outcome ?? "",
        classifyFollowUp(row.follow_up_at, row.status, today),
      ]),
    );
  }

  if (report === "monthly-summary") {
    const rows = await loadPurchaseOrdersForPerformance(supabase);
    const bundle = buildOrgPerformance(rows, "all", today);
    const { count: activeSuppliers } = await supabase
      .from("suppliers")
      .select("*", { count: "exact", head: true })
      .eq("status", "active");

    const open = rows.filter((r) =>
      [
        "created",
        "awaiting_confirmation",
        "confirmed",
        "in_production",
        "dispatched",
        "partially_delivered",
      ].includes(r.status),
    ).length;

    const overdueCount = rows.filter((r) => {
      const pending = poPendingQuantity(
        (r.purchase_order_items ?? []).map((line) => ({
          orderedQuantity: Number(line.quantity_ordered),
          receivedQuantity: Number(line.quantity_received),
        })),
      );
      return isOverdue(
        {
          currentCommittedDeliveryDate: r.current_committed_delivery_date,
          pendingQuantity: pending,
          status: r.status as PoStatus,
        },
        today,
      );
    }).length;

    const monthRows = bundle.monthlyDeliveries.map((m) => [
      m.month,
      m.delivered,
      m.onTime,
      m.delivered === 0
        ? "—"
        : formatPercent((m.onTime / m.delivered) * 100, 1),
    ]);

    return csvResponse(
      "monthly-procurement-summary.csv",
      ["Metric", "Value", "Notes", "Extra"],
      [
        ["Active suppliers", activeSuppliers ?? 0, "", ""],
        ["Open POs", open, "", ""],
        ["Overdue POs", overdueCount, "", ""],
        [
          "Org latest OTD %",
          formatPercent(bundle.orgSummary.latestOnTimePercent, 1),
          `n=${bundle.orgSummary.eligibleCompletedCount}`,
          "",
        ],
        [
          "Org original OTD %",
          formatPercent(bundle.orgSummary.originalOnTimePercent, 1),
          "",
          "",
        ],
        [
          "Avg delay days",
          formatDelayDays(bundle.orgSummary.averageDelayDays),
          "",
          "",
        ],
        ["Month", "Delivered", "On-time", "OTD %"],
        ...monthRows,
      ],
    );
  }

  const { data } = await supabase
    .from("purchase_orders")
    .select(
      "*, suppliers(name), purchase_order_items(quantity_ordered, quantity_received, material, uom)",
    )
    .order("current_committed_delivery_date", { ascending: true })
    .limit(1000);

  const annotated = ((data ?? []) as unknown as PoRow[]).map((row) =>
    annotate(row, today),
  );

  const openStatuses = new Set([
    "created",
    "awaiting_confirmation",
    "confirmed",
    "in_production",
    "dispatched",
    "partially_delivered",
  ]);

  let filtered = annotated;
  let filename = "purchase-orders.csv";

  if (report === "open-pos") {
    filtered = annotated.filter((item) => openStatuses.has(item.row.status));
    filename = "open-pos.csv";
  } else if (report === "overdue-pos") {
    filtered = annotated.filter((item) => item.overdue);
    filename = "overdue-pos.csv";
  } else if (report === "upcoming-deliveries") {
    filtered = annotated.filter((item) => {
      if (!openStatuses.has(item.row.status) || item.overdue) return false;
      const days = daysUntil(item.row.current_committed_delivery_date, today);
      return days >= 0 && days <= 14;
    });
    filename = "upcoming-deliveries.csv";
  }

  return csvResponse(
    filename,
    [
      "PO number",
      "Supplier",
      "Status",
      "Priority",
      "Commitment date",
      "Original commitment",
      "Pending qty",
      "Material",
      "Overdue",
    ],
    filtered.map(({ row, pending, overdue }) => [
      row.po_number,
      row.suppliers?.name ?? "",
      PO_STATUS_LABELS[row.status as PoStatus] ?? row.status,
      row.priority,
      row.current_committed_delivery_date,
      row.original_committed_delivery_date,
      pending,
      row.purchase_order_items?.[0]?.material ?? "",
      overdue ? "yes" : "no",
    ]),
  );
}
