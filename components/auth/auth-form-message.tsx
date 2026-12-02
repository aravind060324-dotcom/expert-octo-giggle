export function AuthFormMessage({
  error,
  success,
}: {
  error?: string;
  success?: string;
}) {
  if (!error && !success) {
    return null;
  }

  return (
    <div
      role="alert"
      className={
        error
          ? "rounded border border-danger/40 bg-danger-container px-3 py-2 text-body-sm text-on-danger-container"
          : "rounded border border-outline-variant bg-surface-low px-3 py-2 text-body-sm text-foreground"
      }
    >
      {error ?? success}
    </div>
  );
}
