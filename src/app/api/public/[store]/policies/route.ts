import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  props: { params: Promise<{ store: string }> }
) {
  const { store: storeSlug } = await props.params;

  // Rate limit: 60 requests per minute per IP
  const rateCheck = checkRateLimit(getClientIp(req), 60);
  if (!rateCheck.allowed) return rateCheck.response;

  const supabase = createAdminClient();

  // Resolve store
  const { data: store } = await supabase
    .from("stores")
    .select("id, name, contact_email")
    .eq("slug", storeSlug)
    .single();

  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 });
  }

  // Fetch published policies
  const { data: policies, error: polErr } = await supabase
    .from("store_policies")
    .select("id, policy_type, title, content, status, show_in_footer, show_at_checkout, updated_at")
    .eq("store_id", store.id)
    .eq("status", "published")
    .order("created_at", { ascending: true });

  if (polErr) {
    return NextResponse.json({ error: "Failed to fetch store policies" }, { status: 500 });
  }

  // Fetch active policy rules (e.g. return window, restocking fee)
  const { data: rules } = await supabase
    .from("store_policy_rules")
    .select("id, rule_name, rule_type, window_days, fee_type, fee_amount, conditions")
    .eq("store_id", store.id)
    .eq("is_active", true);

  return NextResponse.json(
    {
      storeName: store.name,
      contactEmail: store.contact_email,
      policies: policies || [],
      rules: rules || [],
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
      },
    }
  );
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
