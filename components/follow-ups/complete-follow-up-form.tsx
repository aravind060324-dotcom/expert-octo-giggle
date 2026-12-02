"use client";

import { useActionState, useState } from "react";

import { AuthFormMessage } from "@/components/auth/auth-form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  completeFollowUpAction,
  type ActionResult,
} from "@/lib/actions/follow-ups";
import {
  FOLLOW_UP_OUTCOME_LABELS,
  FOLLOW_UP_OUTCOMES,
  isoToDatetimeLocalIst,
} from "@/lib/domain/follow-up";

const initialState: ActionResult = {};
const selectClass =
  "h-9 w-full rounded border border-outline-variant bg-card px-3 text-body-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none";

export function CompleteFollowUpForm({
  followUpId,
  hasPurchaseOrder,
  currentCommitmentDate,
}: {
  followUpId: string;
  hasPurchaseOrder: boolean;
  currentCommitmentDate?: string | null;
}) {
  const [state, formAction, pending] = useActionState(
    completeFollowUpAction,
    initialState,
  );
  const [revise, setRevise] = useState(false);
  const [scheduleNext, setScheduleNext] = useState(false);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="followUpId" value={followUpId} />
      <AuthFormMessage error={state.error} success={state.success} />

      <div className="space-y-2">
        <Label htmlFor="outcome">Outcome</Label>
        <select id="outcome" name="outcome" required className={selectClass}>
          <option value="" disabled>
            Select outcome
          </option>
          {FOLLOW_UP_OUTCOMES.map((outcome) => (
            <option key={outcome} value={outcome}>
              {FOLLOW_UP_OUTCOME_LABELS[outcome]}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="remarks">Remarks</Label>
        <textarea
          id="remarks"
          name="remarks"
          rows={3}
          className="w-full rounded border border-outline-variant bg-card px-3 py-2 text-body-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          placeholder="What was discussed…"
        />
      </div>

      {hasPurchaseOrder ? (
        <div className="space-y-3 rounded border border-outline-variant bg-surface-low p-3">
          <label className="flex items-center gap-2 text-body-sm text-foreground">
            <input
              type="checkbox"
              name="reviseCommitment"
              checked={revise}
              onChange={(event) => setRevise(event.target.checked)}
            />
            Revise commitment date
          </label>
          {revise ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="newCommitmentDate">New date</Label>
                <Input
                  id="newCommitmentDate"
                  name="newCommitmentDate"
                  type="date"
                  defaultValue={currentCommitmentDate ?? undefined}
                  required={revise}
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="commitmentReason">Reason</Label>
                <Input
                  id="commitmentReason"
                  name="commitmentReason"
                  required={revise}
                  placeholder="Supplier confirmed new date…"
                />
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-3 rounded border border-outline-variant bg-surface-low p-3">
        <label className="flex items-center gap-2 text-body-sm text-foreground">
          <input
            type="checkbox"
            name="scheduleNext"
            checked={scheduleNext}
            onChange={(event) => setScheduleNext(event.target.checked)}
          />
          Schedule next follow-up
        </label>
        {scheduleNext ? (
          <div className="space-y-2">
            <Label htmlFor="nextFollowUpAt">Next follow-up at (IST)</Label>
            <Input
              id="nextFollowUpAt"
              name="nextFollowUpAt"
              type="datetime-local"
              required={scheduleNext}
              defaultValue={isoToDatetimeLocalIst(
                new Date(Date.now() + 24 * 60 * 60 * 1000),
              )}
            />
          </div>
        ) : null}
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? "Completing…" : "Complete follow-up"}
      </Button>
    </form>
  );
}
