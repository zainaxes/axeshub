import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { createAdminClient } from "./admin";
import { createMockSupabaseClient } from "./mock";

const DEFAULT_SUPABASE_URL = "https://qdfresnjlausbeqsjyez.supabase.co";
const DEFAULT_SUPABASE_ANON_KEY = "sb_publishable_X4wMZ-S1Tq8Z4A9tM6FZTQ_-eXGXoJD";

export async function createClient(): Promise<SupabaseClient<any, "public">> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return createMockSupabaseClient() as SupabaseClient<any, "public">;
  }

  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // setAll called from a Server Component — safe to ignore
          // if middleware is refreshing user sessions.
        }
      },
    },
  });
}

/**
 * Public storefront client (Server-side only).
 * Used by public store routes (/s/[storeSlug]/*) to read store details,
 * published themes, and commerce context without RLS blocking unauthenticated shoppers.
 */
export async function createStorefrontClient(): Promise<SupabaseClient<any, "public">> {
  return createAdminClient();
}
