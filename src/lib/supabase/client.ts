import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createMockSupabaseClient } from "./mock";

export function createClient(): SupabaseClient<any, "public"> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return createMockSupabaseClient() as SupabaseClient<any, "public">;
  }

  return createBrowserClient(url, anonKey);
}
