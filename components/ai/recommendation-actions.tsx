"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import {
  resolveRecommendationAction,
  type ActionResult,
} from "@/lib/actions/ai";

const initial: ActionResult = {};

export function RecommendationActions({
  recommendationId,
}: {
  recommendationId: string;
}) {
  const [state, action, pending] = useActionState(
    resolveRecommendationAction,
    initial,
  );

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap gap-2">
        <form action={action}>
          <input type="hidden" name="recommendationId" value={recommendationId} />
          <input type="hidden" name="status" value="accepted" />
          <Button type="submit" size="sm" disabled={pending}>
            Accept
          </Button>
        </form>
        <form action={action}>
          <input type="hidden" name="recommendationId" value={recommendationId} />
          <input type="hidden" name="status" value="dismissed" />
          <Button type="submit" size="sm" variant="outline" disabled={pending}>
            Dismiss
          </Button>
        </form>
      </div>
      {state.error ? (
        <p className="text-label-sm text-danger">{state.error}</p>
      ) : null}
      {state.success ? (
        <p className="text-label-sm text-muted-foreground">{state.success}</p>
      ) : null}
    </div>
  );
}
