import Link from "next/link";

import { EmptyState, Panel, PanelHeader } from "@/components/shared/panel";
import { StatusBadge } from "@/components/shared/status-badge";
import { buttonVariants } from "@/components/ui/button";
import {
  FOLLOW_UP_METHOD_LABELS,
  FOLLOW_UP_OUTCOME_LABELS,
  classifyFollowUp,
  type FollowUpMethod,
  type FollowUpOutcome,
  type FollowUpStatus,
} from "@/lib/domain/follow-up";
import { formatDateTime } from "@/lib/format";
import type { FollowUpTask, Profile } from "@/lib/types/database";
import { cn } from "@/lib/utils";

type HistoryRow = FollowUpTask & {
  assignee?: Pick<Profile, "full_name"> | null;
  purchase_orders?: { po_number: string } | null;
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

export function FollowUpHistory({
  tasks,
  title = "Follow-up history",
  description,
  createHref,
}: {
  tasks: HistoryRow[];
  title?: string;
  description?: string;
  createHref?: string;
}) {
  return (
    <Panel>
      <PanelHeader
        title={title}
        description={description}
        action={
          createHref ? (
            <Link
              href={createHref}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              Add follow-up
            </Link>
          ) : null
        }
      />
      {tasks.length === 0 ? (
        <EmptyState
          title="No follow-ups yet"
          description="Schedule a call or email to keep delivery accountability moving."
          action={
            createHref ? (
              <Link href={createHref} className={cn(buttonVariants())}>
                Add follow-up
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="divide-y divide-outline-variant">
          {tasks.map((task) => {
            const bucket = classifyFollowUp(
              task.follow_up_at,
              task.status as FollowUpStatus,
            );
            return (
              <div key={task.id} className="flex gap-3 px-4 py-3">
                <div className="mt-1 size-2 shrink-0 rounded-full bg-primary" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge label={bucket} tone={bucketTone(bucket)} />
                    <Link
                      href={`/follow-ups/${task.id}`}
                      className="text-title-md text-foreground hover:underline"
                    >
                      {task.purpose}
                    </Link>
                    <p className="text-label-sm text-muted-foreground tabular-nums">
                      {formatDateTime(task.follow_up_at)}
                    </p>
                  </div>
                  <p className="mt-1 text-body-sm text-muted-foreground">
                    {[
                      FOLLOW_UP_METHOD_LABELS[task.method as FollowUpMethod],
                      task.assignee?.full_name
                        ? `Assignee ${task.assignee.full_name}`
                        : null,
                      task.purchase_orders?.po_number
                        ? `PO ${task.purchase_orders.po_number}`
                        : null,
                      task.outcome
                        ? FOLLOW_UP_OUTCOME_LABELS[
                            task.outcome as FollowUpOutcome
                          ]
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {task.remarks ? (
                    <p className="mt-1 text-body-sm text-muted-foreground">
                      {task.remarks}
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
