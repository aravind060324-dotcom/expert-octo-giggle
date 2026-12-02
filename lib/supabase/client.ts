import { createBrowserClient } from "@supabase/ssr";

/**
 * Browser Supabase client (anon key + user session).
 * Never import service-role credentials here.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
