import Link from "next/link";
import { PhoneOutgoing } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { ExportLink } from "@/components/shared/export-menu";
import {
  EmptyState,
  Panel,
  PanelHeader,
  TableScroll,
} from "@/components/shared/panel";
import { StatusBadge } from "@/components/shared/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { requireWorkspace } from "@/lib/auth/workspace";
import {
  FOLLOW_UP_METHOD_LABELS,
  classifyFollowUp,
  istDayBounds,
  type FollowUpMethod,
  type FollowUpQueueTab,
  type FollowUpStatus,
} from "@/lib/domain/follow-up";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { FollowUpTask, Profile, Supplier } from "@/lib/types/database";
import { cn } from "@/lib/utils";

const TABS: { id: FollowUpQueueTab; label: string }[] = [
  { id: "overdue", label: "Overdue" },
  { id: "today", label: "Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "completed", label: "Completed" },
  { id: "mine", label: "Assigned to me" },
];

type FollowUpRow = FollowUpTask & {
  suppliers: Pick<Supplier, "name"> | null;
  assignee: Pick<Profile, "full_name"> | null;
  purchase_orders: { po_number: string } | null;
};

function bucketTone(
  bucket: ReturnType<typeof classifyFollowUp>,
): "neutral" | "success" | "warning" | "danger" | "info" {
  switch (bucket) {
    case "overdue":
      return "danger";
    case "today":
      return "warning";
    case "upcoming":
      return "info";
    case "completed":
      return "success";
    default:
      return "neutral";
  }
}

export default async function FollowUpsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const workspace = await requireWorkspace();
  const { tab: tabParam } = await searchParams;
  const tab = (
    TABS.some((item) => item.id === tabParam) ? tabParam : "overdue"
  ) as FollowUpQueueTab;

  const supabase = await createClient();
  const { start, end } = istDayBounds();

  let query = supabase
    .from("follow_up_tasks")
    .select(
      "*, suppliers(name), assignee:profiles!follow_up_tasks_assigned_to_fkey(full_name), purchase_orders(po_number)",
    )
    .order("follow_up_at", { ascending: tab !== "completed" })
    .limit(100);

  if (tab === "overdue") {
    query = query.eq("status", "open").lt("follow_up_at", start.toISOString());
  } else if (tab === "today") {
    query = query
      .eq("status", "open")
      .gte("follow_up_at", start.toISOString())
      .lt("follow_up_at", end.toISOString());
  } else if (tab === "upcoming") {
    query = query.eq("status", "open").gte("follow_up_at", end.toISOString());
  } else if (tab === "completed") {
    query = query.eq("status", "completed");
  } else if (tab === "mine") {
    query = query.eq("assigned_to", workspace.userId).neq("status", "cancelled");
  }

  const { data } = await query;
  const rows = (data ?? []) as FollowUpRow[];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Follow-ups"
        description="Today's supplier call queue and overdue escalations."
        actions={
          <div className="flex flex-wrap gap-2">
            <ExportLink
              href="/api/export/follow-up-activity"
              label="Export CSV"
            />
            <Link href="/follow-ups/new" className={cn(buttonVariants())}>
              <PhoneOutgoing className="size-4" aria-hidden />
              Add follow-up
            </Link>
          </div>
        }
      />

      <div className="flex flex-wrap gap-2">
        {TABS.map((item) => (
          <Link
            key={item.id}
            href={`/follow-ups?tab=${item.id}`}
            className={cn(
              "rounded border px-3 py-1.5 text-label-md",
              tab === item.id
                ? "border-primary bg-primary-container text-on-primary-container"
                : "border-outline-variant bg-card text-muted-foreground hover:bg-surface-low",
            )}
          >
            {item.label}
          </Link>
        ))}
      </div>

      <Panel>
        <PanelHeader
          title={`${TABS.find((item) => item.id === tab)?.label ?? "Follow-ups"} queue`}
          description="Open tasks stay visible until completed or cancelled"
        />
        {rows.length === 0 ? (
          <EmptyState
            title="Nothing in this queue"
            description="Create a follow-up or switch tabs to see other tasks."
            action={
              <Link href="/follow-ups/new" className={cn(buttonVariants())}>
                Add follow-up
              </Link>
            }
          />
        ) : (
          <TableScroll>
            <table className="w-full min-w-[44rem] border-collapse text-left">
              <thead className="border-b border-outline-variant bg-surface-low">
                <tr>
                  {[
                    "When",
                    "Supplier",
                    "Purpose",
                    "Method",
                    "Assignee",
                    "Status",
                  ].map((heading) => (
                    <th key={heading} scope="col" className="px-3 py-2">
                      <span className="text-label-md text-muted-foreground">
                        {heading}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {rows.map((row) => {
                  const bucket = classifyFollowUp(
                    row.follow_up_at,
                    row.status as FollowUpStatus,
                  );
                  return (
                    <tr key={row.id} className="hover:bg-surface-low">
                      <td className="px-3 py-3 text-body-sm tabular-nums text-muted-foreground">
                        {formatDateTime(row.follow_up_at)}
                      </td>
                      <td className="px-3 py-3 text-body-sm text-foreground">
                        {row.suppliers?.name ?? "—"}
                      </td>
                      <td className="px-3 py-3">
                        <Link
                          href={`/follow-ups/${row.id}`}
                          className="text-body-sm text-primary hover:underline"
                        >
                          {row.purpose}
                        </Link>
                        {row.purchase_orders?.po_number ? (
                          <p className="text-label-sm text-muted-foreground">
                            PO {row.purchase_orders.po_number}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 text-body-sm text-muted-foreground">
                        {
                          FOLLOW_UP_METHOD_LABELS[
                            row.method as FollowUpMethod
                          ]
                        }
                      </td>
                      <td className="px-3 py-3 text-body-sm text-muted-foreground">
                        {row.assignee?.full_name ?? "Unassigned"}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge
                          label={bucket}
                          tone={bucketTone(bucket)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableScroll>
        )}
      </Panel>
    </div>
  );
}
