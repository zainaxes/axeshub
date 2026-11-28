import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { createMockSupabaseClient } from "./mock";

const DEFAULT_SUPABASE_URL = "https://qdfresnjlausbeqsjyez.supabase.co";

/**
 * Service-role Supabase client. Bypasses RLS.
 * Use ONLY in trusted server-side code (API routes, server actions).
 * NEVER import this in client components.
 */
export function createAdminClient(): SupabaseClient<any, "public"> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    if (process.env.NODE_ENV === "test") {
      return createMockSupabaseClient() as SupabaseClient<any, "public">;
    }
    throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY environment variable.");
  }

  return createSupabaseClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
