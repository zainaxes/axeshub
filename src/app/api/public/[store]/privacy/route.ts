import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import crypto from "crypto";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  props: { params: Promise<{ store: string }> }
) {
  const { store: storeSlug } = await props.params;

  const rateCheck = checkRateLimit(getClientIp(req), 60);
  if (!rateCheck.allowed) return rateCheck.response;

  const supabase = createAdminClient();

  const { data: store } = await supabase
    .from("stores")
    .select("id, name")
    .eq("slug", storeSlug)
    .single();

  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 });
  }

  const { data: privacy } = await supabase
    .from("store_privacy_settings")
    .select(
      "cookie_banner_enabled, cookie_banner_status, cookie_banner_regions, cookie_banner_position, " +
      "data_sharing_opt_out_enabled, data_sharing_opt_out_regions, marketing_email_checkout_enabled, " +
      "marketing_sms_checkout_enabled, marketing_double_opt_in_enabled"
    )
    .eq("store_id", store.id)
    .maybeSingle();

  return NextResponse.json(
    {
      storeName: store.name,
      privacy: privacy || {
        cookie_banner_enabled: true,
        cookie_banner_status: "automated",
        cookie_banner_regions: ["EU", "EEA", "UK", "CA"],
        cookie_banner_position: "bottom",
        data_sharing_opt_out_enabled: true,
        data_sharing_opt_out_regions: ["US-CA", "US-VA", "US-CO", "US-CT", "US-UT"],
        marketing_email_checkout_enabled: true,
        marketing_sms_checkout_enabled: true,
        marketing_double_opt_in_enabled: false,
      },
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      },
    }
  );
}

export async function POST(
  req: Request,
  props: { params: Promise<{ store: string }> }
) {
  const { store: storeSlug } = await props.params;

  const ip = getClientIp(req);
  const rateCheck = checkRateLimit(ip, 30);
  if (!rateCheck.allowed) return rateCheck.response;

  try {
    const body = await req.json();
    const { email, opt_out_type } = body;

    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Valid email address is required" }, { status: 400 });
    }

    const validTypes = ["do_not_sell", "cookie_tracking", "marketing_profiling"];
    const targetType = validTypes.includes(opt_out_type) ? opt_out_type : "do_not_sell";

    const supabase = createAdminClient();

    const { data: store } = await supabase
      .from("stores")
      .select("id")
      .eq("slug", storeSlug)
      .single();

    if (!store) {
      return NextResponse.json({ error: "Store not found" }, { status: 404 });
    }

    // Hash client IP for privacy preservation
    const ipSalt = process.env.PRIVACY_IP_SALT || "axeshub_privacy_salt";
    const ipHash = crypto.createHash("sha256").update(ip + ipSalt).digest("hex").slice(0, 16);
    const userAgent = req.headers.get("user-agent") || "";

    const { error: insertErr } = await supabase
      .from("customer_privacy_opt_outs")
      .insert({
        store_id: store.id,
        customer_email: email.trim().toLowerCase(),
        opt_out_type: targetType,
        ip_hash: ipHash,
        user_agent: userAgent.slice(0, 255),
      });

    if (insertErr) throw insertErr;

    return NextResponse.json(
      {
        success: true,
        message: "Your privacy preference opt-out request has been recorded.",
      },
      {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
        },
      }
    );
  } catch (err: any) {
    console.error("Privacy opt out error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to process opt out" },
      { status: 500 }
    );
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
