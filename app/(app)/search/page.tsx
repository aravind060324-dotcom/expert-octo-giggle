import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { GlobalSearch } from "@/components/shared/global-search";
import { EmptyState, Panel, PanelHeader } from "@/components/shared/panel";
import { StatusBadge } from "@/components/shared/status-badge";
import { requireWorkspace } from "@/lib/auth/workspace";
import { runGlobalSearch } from "@/lib/search/global-search";
import { createClient } from "@/lib/supabase/server";

const KIND_LABEL: Record<string, string> = {
  supplier: "Supplier",
  purchase_order: "Purchase order",
  follow_up: "Follow-up",
};

const KIND_TONE: Record<
  string,
  "neutral" | "success" | "warning" | "danger" | "info"
> = {
  supplier: "info",
  purchase_order: "neutral",
  follow_up: "warning",
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireWorkspace();
  const { q = "" } = await searchParams;
  const query = q.trim();
  const supabase = await createClient();
  const results =
    query.length >= 2 ? await runGlobalSearch(supabase, query) : [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Search"
        description="Find suppliers, PO numbers, materials, part numbers, assignees, and statuses."
      />

      <GlobalSearch initialQuery={query} className="max-w-xl" autoFocus />

      <Panel>
        <PanelHeader
          title={
            query.length >= 2
              ? `Results for “${query}”`
              : "Enter at least 2 characters"
          }
          description={
            query.length >= 2
              ? `${results.length} match${results.length === 1 ? "" : "es"} in your organization`
              : "Search is scoped to your company workspace."
          }
        />

        {query.length >= 2 && results.length === 0 ? (
          <EmptyState
            title="No matches"
            description="Try a PO number, supplier name, material, or assignee."
          />
        ) : null}

        {results.length > 0 ? (
          <ul className="divide-y divide-outline-variant">
            {results.map((item) => (
              <li key={`${item.kind}-${item.id}`}>
                <Link
                  href={item.href}
                  className="flex flex-col gap-1 px-4 py-3 hover:bg-surface-low sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate text-title-md text-foreground">
                      {item.title}
                    </p>
                    <p className="truncate text-body-sm text-muted-foreground">
                      {item.subtitle || "—"}
                    </p>
                  </div>
                  <StatusBadge
                    label={KIND_LABEL[item.kind] ?? item.kind}
                    tone={KIND_TONE[item.kind] ?? "neutral"}
                  />
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </Panel>
    </div>
  );
}
