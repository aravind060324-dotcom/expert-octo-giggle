type EnvLike = Record<string, string | undefined>;

/**
 * Absolute public app origin for email/reminder links.
 * Prefer NEXT_PUBLIC_APP_URL (required in production per DEPLOY.md);
 * fall back to Vercel's deployment URL when unset.
 */
export function resolveAppUrl(env: EnvLike = process.env): string | undefined {
  const configured = normalizeOrigin(env.NEXT_PUBLIC_APP_URL);
  const onVercel = env.VERCEL === "1" || Boolean(env.VERCEL_URL);

  if (configured) {
    if (onVercel && isLocalOrigin(configured)) {
      return vercelOrigin(env.VERCEL_URL) ?? configured;
    }
    return configured;
  }

  return vercelOrigin(env.VERCEL_URL);
}

function normalizeOrigin(value: string | undefined): string | undefined {
  const trimmed = value?.trim().replace(/\/$/, "");
  return trimmed || undefined;
}

function vercelOrigin(vercelUrl: string | undefined): string | undefined {
  const host = vercelUrl?.trim().replace(/\/$/, "");
  if (!host) return undefined;
  if (host.startsWith("http://") || host.startsWith("https://")) {
    return host.replace(/\/$/, "");
  }
  return `https://${host}`;
}

function isLocalOrigin(origin: string): boolean {
  try {
    const { hostname } = new URL(origin);
    return hostname === "localhost" || hostname === "127.0.0.1";
  } catch {
    return false;
  }
}
