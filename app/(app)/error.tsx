"use client";

import { RouteError } from "@/components/shared/route-error";

export default function AppError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <RouteError
      error={error}
      retry={retry}
      title="Workspace page failed"
      description="Data for this screen could not be loaded. Your session is still active — retry to continue."
    />
  );
}
