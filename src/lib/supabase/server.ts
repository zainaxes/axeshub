import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { createAdminClient } from "./admin";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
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
    }
  );
}

/**
 * Public storefront client (Server-side only).
 * Used by public store routes (/s/[storeSlug]/*) to read store details,
 * published themes, and commerce context without RLS blocking unauthenticated shoppers.
 */
export async function createStorefrontClient() {
  return createAdminClient();
}
