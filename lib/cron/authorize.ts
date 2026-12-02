/**
 * Authorize cron/system routes. Requires a strong CRON_SECRET and matching
 * Bearer token (Vercel Cron). Query `?secret=` is allowed only off Vercel
 * for local dry-runs (see DEPLOY.md).
 */
export function isConfiguredCronSecret(secret: string | undefined): boolean {
  if (!secret) return false;
  const trimmed = secret.trim();
  if (trimmed.length < 16) return false;
  const lower = trimmed.toLowerCase();
  return !(
    lower.includes("your_") ||
    lower.includes("placeholder") ||
    lower.includes("generate_a_long")
  );
}

export function authorizeCronRequest(
  request: Request,
  secret: string | undefined = process.env.CRON_SECRET,
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (!isConfiguredCronSecret(secret)) return false;
  const expected = secret!.trim();

  const header = request.headers.get("authorization");
  if (header === `Bearer ${expected}`) return true;

  // Vercel Cron uses Authorization: Bearer <CRON_SECRET> only.
  if (env.VERCEL === "1") return false;

  const url = new URL(request.url);
  if (url.searchParams.get("secret") === expected) return true;

  return false;
}
