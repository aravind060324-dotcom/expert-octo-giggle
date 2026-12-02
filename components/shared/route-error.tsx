"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";

export function RouteError({
  error,
  retry,
  title = "Something went wrong",
  description = "This page failed to load. Try again, or go back and reopen it.",
}: {
  error: unknown;
  retry: () => void;
  title?: string;
  description?: string;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const message =
    error instanceof Error && error.message
      ? error.message
      : "Unexpected application error";

  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-md border border-danger/40 bg-danger-container px-4 py-5 text-on-danger-container"
    >
      <div>
        <h2 className="text-title-md">{title}</h2>
        <p className="mt-1 text-body-sm opacity-90">{description}</p>
        <p className="mt-2 text-label-sm opacity-80">{message}</p>
      </div>
      <Button type="button" variant="outline" onClick={retry}>
        Try again
      </Button>
    </div>
  );
}
