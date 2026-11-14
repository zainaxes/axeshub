import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createMockSupabaseClient } from "./mock";

const DEFAULT_SUPABASE_URL = "https://qdfresnjlausbeqsjyez.supabase.co";
const DEFAULT_SUPABASE_ANON_KEY = "sb_publishable_X4wMZ-S1Tq8Z4A9tM6FZTQ_-eXGXoJD";

export function createClient(): SupabaseClient<any, "public"> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return createMockSupabaseClient() as SupabaseClient<any, "public">;
  }

  return createBrowserClient(url, anonKey);
}
