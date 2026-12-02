import { createClient } from "@supabase/supabase-js";

/**
 * Service-role Supabase client for trusted server jobs only (cron, system ops).
 * NEVER import this module from client components or ship the key to the browser.
 */
function isUnsetSecret(value: string | undefined): boolean {
  if (!value) return true;
  const normalized = value.trim().toLowerCase();
  return (
    normalized.length < 20 ||
    normalized.includes("your_") ||
    normalized.includes("placeholder") ||
    normalized === "your_service_role_key"
  );
}

export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || isUnsetSecret(serviceRoleKey)) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY for admin client.",
    );
  }

  return createClient(url, serviceRoleKey as string, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
