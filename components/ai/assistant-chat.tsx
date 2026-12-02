"use client";

import { useActionState } from "react";

import { AuthFormMessage } from "@/components/auth/auth-form-message";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { askAssistantAction, type ActionResult } from "@/lib/actions/ai";

const initial: ActionResult & { answer?: string } = {};

export function AssistantChat({
  recent,
}: {
  recent: Array<{ role: string; content: string; created_at: string }>;
}) {
  const [state, action, pending] = useActionState(askAssistantAction, initial);

  return (
    <div className="space-y-4">
      <div className="max-h-80 space-y-3 overflow-y-auto rounded border border-outline-variant bg-surface-low p-3">
        {recent.length === 0 && !state.answer ? (
          <p className="text-body-sm text-muted-foreground">
            Ask about overdue POs, delay risk, follow-ups, patterns, or production
            impact. Answers stay inside your organization.
          </p>
        ) : null}
        {recent.map((message, index) => (
          <div key={`${message.created_at}-${index}`} className="space-y-1">
            <p className="text-label-sm text-muted-foreground">
              {message.role === "user" ? "You" : "Assistant"}
            </p>
            <p className="whitespace-pre-wrap text-body-sm text-foreground">
              {message.content}
            </p>
          </div>
        ))}
        {state.answer ? (
          <div className="space-y-1 border-t border-outline-variant pt-3">
            <p className="text-label-sm text-muted-foreground">Assistant</p>
            <p className="whitespace-pre-wrap text-body-sm">{state.answer}</p>
          </div>
        ) : null}
      </div>

      <form action={action} className="space-y-3">
        <div className="space-y-1">
          <Label htmlFor="question">Question</Label>
          <textarea
            id="question"
            name="question"
            required
            rows={3}
            className="w-full rounded border border-outline-variant bg-card px-3 py-2 text-body-sm"
            placeholder="Which critical POs are at risk this week?"
          />
        </div>
        <AuthFormMessage error={state.error} success={state.success} />
        <Button type="submit" disabled={pending}>
          {pending ? "Thinking…" : "Ask"}
        </Button>
      </form>
    </div>
  );
}
