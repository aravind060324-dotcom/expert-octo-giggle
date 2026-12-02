import Link from "next/link";

import { RecommendationActions } from "@/components/ai/recommendation-actions";
import { PageHeader } from "@/components/layout/page-header";
import {
  EmptyState,
  Panel,
  PanelHeader,
  TableScroll,
} from "@/components/shared/panel";
import { StatusBadge } from "@/components/shared/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { persistFollowUpRecommendationAction } from "@/lib/actions/ai";
import { loadInsightsBundle } from "@/lib/ai/insights-data";
import { requireWorkspace } from "@/lib/auth/workspace";
import { canMutateProcurement } from "@/lib/domain/permissions";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

function bandTone(band: string): "danger" | "warning" | "info" | "neutral" {
  if (band === "critical") return "danger";
  if (band === "high") return "warning";
  if (band === "medium") return "info";
  return "neutral";
}

export default async function InsightsPage() {
  const workspace = await requireWorkspace();
  const supabase = await createClient();
  const insights = await loadInsightsBundle(supabase, {
    defaultAssigneeId: workspace.organization.default_follow_up_assignee_id,
  });
  const canMutate = canMutateProcurement(workspace.profile.role);

  const { data: pendingRecs } = await supabase
    .from("ai_recommendations")
    .select("*")
    .eq("organization_id", workspace.organization.id)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(20);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Insights & automation"
        description="Delay risk, patterns, and recommendations — nothing changes commitments without your confirmation."
        actions={
          <Link
            href="/assistant"
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            Open assistant
          </Link>
        }
      />

      <div className="grid gap-4 md:grid-cols-4">
        <Panel>
          <div className="space-y-1 p-4">
            <p className="text-label-md text-muted-foreground">High+ risk POs</p>
            <p className="text-headline-md tabular-nums">
              {
                insights.rankedRisks.filter(
                  (r) => r.band === "high" || r.band === "critical",
                ).length
              }
            </p>
          </div>
        </Panel>
        <Panel>
          <div className="space-y-1 p-4">
            <p className="text-label-md text-muted-foreground">
              Production impact
            </p>
            <p className="text-headline-md tabular-nums">
              {insights.productionImpact.length}
            </p>
          </div>
        </Panel>
        <Panel>
          <div className="space-y-1 p-4">
            <p className="text-label-md text-muted-foreground">
              Follow-ups overdue
            </p>
            <p className="text-headline-md tabular-nums">
              {insights.followUpsOverdue}
            </p>
          </div>
        </Panel>
        <Panel>
          <div className="space-y-1 p-4">
            <p className="text-label-md text-muted-foreground">Follow-ups today</p>
            <p className="text-headline-md tabular-nums">
              {insights.followUpsToday}
            </p>
          </div>
        </Panel>
      </div>

      <Panel>
        <PanelHeader
          title="Delay risk ranking"
          description="Scored from overdue state, proximity, priority, revisions, and supplier OTD"
        />
        {insights.rankedRisks.length === 0 ? (
          <EmptyState title="No open purchase orders to score" />
        ) : (
          <TableScroll>
            <table className="w-full min-w-[48rem] border-collapse text-left">
              <thead className="border-b border-outline-variant bg-surface-low">
                <tr>
                  {[
                    "PO",
                    "Supplier",
                    "Score",
                    "Band",
                    "Reasons",
                    "Impact",
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-3 py-2 text-label-md text-muted-foreground"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {insights.rankedRisks.slice(0, 25).map((row) => (
                  <tr key={row.poId}>
                    <td className="px-3 py-3">
                      <Link
                        href={`/purchase-orders/${row.poId}`}
                        className="font-mono text-mono-sm text-primary hover:underline"
                      >
                        {row.poNumber}
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-body-sm">{row.supplierName}</td>
                    <td className="px-3 py-3 tabular-nums">{row.score}</td>
                    <td className="px-3 py-3">
                      <StatusBadge
                        label={row.band}
                        tone={bandTone(row.band)}
                      />
                    </td>
                    <td className="px-3 py-3 text-body-sm text-muted-foreground">
                      {row.reasons.slice(0, 2).join(" · ")}
                    </td>
                    <td className="px-3 py-3">
                      {row.productionImpact ? (
                        <StatusBadge label="At risk" tone="danger" />
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        )}
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel>
          <PanelHeader
            title="Production impact alerts"
            description="Critical/high POs overdue or due within 5 days"
          />
          {insights.productionImpact.length === 0 ? (
            <EmptyState title="No production impact flags" />
          ) : (
            <ul className="divide-y divide-outline-variant">
              {insights.productionImpact.map((row) => (
                <li key={row.poId} className="space-y-1 px-4 py-3">
                  <Link
                    href={`/purchase-orders/${row.poId}`}
                    className="text-title-md text-primary hover:underline"
                  >
                    {row.poNumber}
                  </Link>
                  <p className="text-body-sm text-muted-foreground">
                    {row.supplierName}
                    {row.materialSummary ? ` · ${row.materialSummary}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel>
          <PanelHeader
            title="Supplier delay patterns"
            description="Recurring lateness vs original commitments"
          />
          {insights.patterns.length === 0 ? (
            <EmptyState title="Need completed deliveries for patterns" />
          ) : (
            <ul className="divide-y divide-outline-variant">
              {insights.patterns.slice(0, 8).map((row) => (
                <li key={row.supplierId} className="space-y-1 px-4 py-3">
                  <Link
                    href={`/suppliers/${row.supplierId}`}
                    className="text-title-md text-primary hover:underline"
                  >
                    {row.supplierName}
                  </Link>
                  <p className="text-body-sm text-muted-foreground">
                    {row.insight}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel>
        <PanelHeader
          title="Suggested follow-ups"
          description="Save as a pending recommendation, then Accept to create the task (editable)"
        />
        {insights.recommendations.length === 0 ? (
          <EmptyState title="No schedule suggestions above the risk threshold" />
        ) : (
          <ul className="divide-y divide-outline-variant">
            {insights.recommendations.slice(0, 10).map((rec) => (
              <li
                key={rec.purchaseOrderId}
                className="flex flex-wrap items-start justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-title-md">
                    <Link
                      href={`/purchase-orders/${rec.purchaseOrderId}`}
                      className="text-primary hover:underline"
                    >
                      {rec.poNumber}
                    </Link>{" "}
                    · {rec.supplierName}
                  </p>
                  <p className="text-body-sm">{rec.purpose}</p>
                  <p className="text-label-sm text-muted-foreground">
                    {formatDateTime(rec.suggestedFollowUpAtIso)} · {rec.rationale}
                  </p>
                </div>
                {canMutate ? (
                  <form action={persistFollowUpRecommendationAction}>
                    <input
                      type="hidden"
                      name="payload"
                      value={JSON.stringify(rec)}
                    />
                    <button
                      type="submit"
                      className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
                    >
                      Queue recommendation
                    </button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel>
        <PanelHeader
          title="Pending recommendations"
          description="Accept creates a follow-up task; dismiss leaves commitments untouched"
        />
        {(pendingRecs ?? []).length === 0 ? (
          <EmptyState title="No pending recommendations" />
        ) : (
          <ul className="divide-y divide-outline-variant">
            {(pendingRecs ?? []).map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-start justify-between gap-3 px-4 py-3"
              >
                <div>
                  <p className="text-title-md">{row.title}</p>
                  <p className="text-body-sm text-muted-foreground">
                    {row.kind} · {row.rationale}
                  </p>
                </div>
                {canMutate ? (
                  <RecommendationActions recommendationId={row.id} />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
