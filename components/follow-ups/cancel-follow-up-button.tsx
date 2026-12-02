"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { cancelFollowUpAction } from "@/lib/actions/follow-ups";

export function CancelFollowUpButton({ followUpId }: { followUpId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={() => {
          if (!window.confirm("Cancel this open follow-up?")) return;
          setError(null);
          startTransition(async () => {
            const result = await cancelFollowUpAction(followUpId);
            if (result.error) setError(result.error);
          });
        }}
      >
        {pending ? "Cancelling…" : "Cancel follow-up"}
      </Button>
      {error ? <p className="text-label-sm text-danger">{error}</p> : null}
    </div>
  );
}
