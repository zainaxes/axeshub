import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}

export async function POST(
  req: Request,
  props: { params: Promise<{ store: string }> }
) {
  const { store: storeSlug } = await props.params;

  const rateCheck = checkRateLimit(getClientIp(req), 60);
  if (!rateCheck.allowed) return rateCheck.response;

  const supabase = createAdminClient();

  const { data: store } = await supabase
    .from("stores")
    .select("id")
    .eq("slug", storeSlug)
    .single();

  if (!store) {
    return NextResponse.json(
      { error: "Store not found" },
      { status: 404, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid body" },
      { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  const { customerName, customerPhone, items = [], subtotal = 0 } = body;

  if (!customerPhone || typeof customerPhone !== "string" || customerPhone.trim().length < 7) {
    return NextResponse.json(
      { success: false, message: "Valid phone required" },
      { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  const cleanPhone = customerPhone.trim();

  // Check if an unrecovered checkout already exists for this phone within last 24h
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: existing } = await supabase
    .from("abandoned_checkouts")
    .select("id")
    .eq("store_id", store.id)
    .eq("customer_phone", cleanPhone)
    .eq("recovered", false)
    .gte("created_at", yesterday)
    .maybeSingle();

  if (existing) {
    // Update existing
    await supabase
      .from("abandoned_checkouts")
      .update({
        customer_name: customerName ? customerName.trim() : null,
        cart_items: items,
        subtotal: Number(subtotal) || 0,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
  } else {
    // Insert new lead
    await supabase.from("abandoned_checkouts").insert({
      store_id: store.id,
      customer_name: customerName ? customerName.trim() : null,
      customer_phone: cleanPhone,
      cart_items: items,
      subtotal: Number(subtotal) || 0,
      recovered: false,
    });
  }

  return NextResponse.json(
    { success: true },
    {
      status: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      },
    }
  );
}
