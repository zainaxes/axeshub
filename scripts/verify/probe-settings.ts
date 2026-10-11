import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://qdfresnjlausbeqsjyez.supabase.co";
const SERVICE_KEY = "sb_secret_gIwGLqDV7cbeELQjKGacGQ_l1VfBrLB";

const admin = createClient(SUPABASE_URL, SERVICE_KEY);

async function probe() {
  console.log("--- PROBING SETTINGS QUERY ---");
  const { data, error } = await admin
    .from("stores")
    .select(`
      id,
      name,
      slug,
      legal_business_name,
      currency
    `)
    .limit(1);

  if (error) {
    console.log("Error querying stores with settings columns:", error.code, error.message);
  } else {
    console.log("Query succeeded:", data);
  }

  // Also probe settings-related tables:
  const tables = [
    "store_roles",
    "store_permissions",
    "store_users",
    "store_policies",
    "payment_settings",
    "checkout_settings",
    "notification_templates",
    "webhooks"
  ];

  for (const t of tables) {
    const { error: tblErr } = await admin.from(t).select("*").limit(1);
    if (tblErr) {
      console.log(`[TABLE] ${t}: ERROR ${tblErr.code} - ${tblErr.message}`);
    } else {
      console.log(`[TABLE] ${t}: EXISTS`);
    }
  }
}

probe().catch(console.error);
