import Link from "next/link";
import { Plus } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState, Panel, TableScroll } from "@/components/shared/panel";
import { StatusBadge } from "@/components/shared/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireWorkspace } from "@/lib/auth/workspace";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Supplier } from "@/lib/types/database";
import { cn } from "@/lib/utils";

export default async function SuppliersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; category?: string; page?: string }>;
}) {
  await requireWorkspace();
  const params = await searchParams;
  const q = params.q?.trim() ?? "";
  const status = params.status ?? "all";
  const category = params.category?.trim() ?? "";
  const page = Math.max(1, Number(params.page ?? "1") || 1);
  const pageSize = 20;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const supabase = await createClient();
  let query = supabase
    .from("suppliers")
    .select("*", { count: "exact" })
    .order("name", { ascending: true })
    .range(from, to);

  if (q) {
    query = query.or(
      `name.ilike.%${q}%,contact_name.ilike.%${q}%,email.ilike.%${q}%,category.ilike.%${q}%`,
    );
  }
  if (status === "active" || status === "inactive") {
    query = query.eq("status", status);
  }
  if (category) {
    query = query.ilike("category", `%${category}%`);
  }

  const { data, count } = await query;
  const suppliers = (data ?? []) as Supplier[];
  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const showingFrom = total === 0 ? 0 : from + 1;
  const showingTo = Math.min(to + 1, total);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Suppliers"
        description="Directory of suppliers for purchase orders and follow-ups."
        actions={
          <Link href="/suppliers/new" className={cn(buttonVariants())}>
            <Plus className="size-4" aria-hidden />
            Add supplier
          </Link>
        }
      />

      <form className="flex flex-col gap-3 rounded-md border border-outline-variant bg-card p-4 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1">
          <label className="text-label-md text-foreground" htmlFor="q">
            Search
          </label>
          <Input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="Name, contact, category…"
          />
        </div>
        <div className="space-y-1">
          <label className="text-label-md text-foreground" htmlFor="status">
            Status
          </label>
          <select
            id="status"
            name="status"
            defaultValue={status}
            className="h-9 rounded border border-outline-variant bg-card px-3 text-body-sm text-foreground focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          >
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-label-md text-foreground" htmlFor="category">
            Category
          </label>
          <Input id="category" name="category" defaultValue={category} />
        </div>
        <button
          type="submit"
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          Filter
        </button>
      </form>

      <Panel>
        <TableScroll>
          <table className="w-full min-w-[40rem] border-collapse text-left">
            <thead className="border-b border-outline-variant bg-surface-low">
              <tr>
                {[
                  "Supplier",
                  "Contact",
                  "Category",
                  "Terms",
                  "Status",
                  "Updated",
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
              {suppliers.map((supplier) => (
                <tr
                  key={supplier.id}
                  className="transition-colors hover:bg-surface-low"
                >
                  <td className="px-3 py-3">
                    <Link
                      href={`/suppliers/${supplier.id}`}
                      className="text-body-sm text-primary hover:underline"
                    >
                      {supplier.name}
                    </Link>
                  </td>
                  <td className="px-3 py-3 text-body-sm text-foreground">
                    {[supplier.contact_name, supplier.phone]
                      .filter(Boolean)
                      .join(" · ") ||
                      supplier.email ||
                      "—"}
                  </td>
                  <td className="px-3 py-3 text-body-sm text-muted-foreground">
                    {supplier.category ?? "—"}
                  </td>
                  <td className="px-3 py-3 text-body-sm text-foreground">
                    {supplier.payment_terms ?? "—"}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge
                      label={supplier.status}
                      tone={
                        supplier.status === "active" ? "success" : "neutral"
                      }
                    />
                  </td>
                  <td className="px-3 py-3 text-right text-label-sm text-muted-foreground tabular-nums">
                    {formatDate(supplier.updated_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
          {suppliers.length === 0 ? (
            <EmptyState
              title="No suppliers found"
              description="Add your first supplier to create purchase orders and schedule follow-ups."
              action={
                <Link href="/suppliers/new" className={cn(buttonVariants())}>
                  Add supplier
                </Link>
              }
            />
          ) : null}
        {total > 0 ? (
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant bg-surface-low px-4 py-3">
            <span className="text-body-sm text-muted-foreground tabular-nums">
              Showing {showingFrom}–{showingTo} of {total} suppliers
            </span>
            <div className="flex items-center gap-1">
              {page > 1 ? (
                <Link
                  href={`/suppliers?q=${encodeURIComponent(q)}&status=${status}&category=${encodeURIComponent(category)}&page=${page - 1}`}
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                >
                  Previous
                </Link>
              ) : (
                <span className={cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-events-none opacity-50")}>
                  Previous
                </span>
              )}
              {page < totalPages ? (
                <Link
                  href={`/suppliers?q=${encodeURIComponent(q)}&status=${status}&category=${encodeURIComponent(category)}&page=${page + 1}`}
                  className={cn(buttonVariants({ size: "sm" }))}
                >
                  Next
                </Link>
              ) : null}
            </div>
          </footer>
        ) : null}
      </Panel>
    </div>
  );
}
