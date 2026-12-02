"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Search } from "lucide-react";

type GlobalSearchProps = {
  initialQuery?: string;
  className?: string;
  autoFocus?: boolean;
};

export function GlobalSearch({
  initialQuery = "",
  className,
  autoFocus = false,
}: GlobalSearchProps) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = query.trim();
    if (q.length < 2) return;
    router.push(`/search?q=${encodeURIComponent(q)}`);
  }

  return (
    <form onSubmit={onSubmit} className={className} role="search">
      <label className="relative flex w-full items-center">
        <span className="sr-only">Global search</span>
        <Search
          className="pointer-events-none absolute left-3 size-4 text-muted-foreground"
          aria-hidden
        />
        <input
          type="search"
          name="q"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search supplier, PO #, material, part #, assignee…"
          aria-label="Global search"
          autoFocus={autoFocus}
          autoComplete="off"
          className="w-full rounded border border-outline-variant bg-surface-low py-1.5 pr-3 pl-10 text-body-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:bg-card focus:ring-1 focus:ring-primary focus:outline-none"
        />
      </label>
    </form>
  );
}
