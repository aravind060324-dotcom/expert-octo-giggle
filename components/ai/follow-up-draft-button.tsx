"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { generateFollowUpDraftAction } from "@/lib/actions/ai";

export function FollowUpDraftButton({
  purchaseOrderId,
}: {
  purchaseOrderId: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [source, setSource] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-3 rounded-md border border-outline-variant bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-title-md text-foreground">AI follow-up draft</p>
          <p className="text-body-sm text-muted-foreground">
            Suggested message from PO facts. Edit before sending — never auto-sent.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => {
            setError(null);
            startTransition(async () => {
              const result = await generateFollowUpDraftAction(purchaseOrderId);
              if (result.error) {
                setError(result.error);
                return;
              }
              setDraft(result.draft ?? null);
              setSource(result.source ?? null);
            });
          }}
        >
          {pending ? "Drafting…" : "Generate draft"}
        </Button>
      </div>
      {error ? <p className="text-label-sm text-danger">{error}</p> : null}
      {draft ? (
        <div className="space-y-2">
          {source ? (
            <p className="text-label-sm text-muted-foreground">
              Source: {source}
            </p>
          ) : null}
          <textarea
            className="min-h-40 w-full rounded border border-outline-variant bg-surface-low p-3 text-body-sm"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
        </div>
      ) : null}
    </div>
  );
}
