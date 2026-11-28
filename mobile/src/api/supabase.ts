import { createClient } from "@supabase/supabase-js";
import { ENV } from "@/config/env";
import { chunkedSecureStorage } from "@/storage/secure";

export const supabase = createClient(ENV.supabaseUrl, ENV.supabaseAnonKey, {
  auth: {
    storage: chunkedSecureStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
