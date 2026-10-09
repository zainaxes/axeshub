import { NextResponse } from "next/server";
import { getSessionCustomer, updateCustomerProfile } from "@/lib/customer-accounts/service";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

function getSessionToken(req: Request): string | null {
  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.replace(/^Bearer\s+/i, "").trim();
  }
  const cookieHeader = req.headers.get("cookie") || "";
  const match = cookieHeader.match(/zd_customer_session=([^;]+)/);
  return match ? match[1] : null;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const storeSlug = searchParams.get("storeSlug");
    let storeId = searchParams.get("storeId");

    const token = getSessionToken(req);
    if (!token) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const supabase = createAdminClient();
    if (!storeId && storeSlug) {
      const { data: store } = await supabase
        .from("stores")
        .select("id")
        .eq("slug", storeSlug)
        .single();
      if (store) storeId = store.id;
    }

    if (!storeId) {
      return NextResponse.json({ error: "Store not found" }, { status: 404 });
    }

    const customer = await getSessionCustomer(storeId, token);
    if (!customer) {
      return NextResponse.json({ error: "Session invalid or expired" }, { status: 401 });
    }

    return NextResponse.json({ customer });
  } catch (err: any) {
    console.error("Error getting account:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const storeSlug = searchParams.get("storeSlug");
    let storeId = searchParams.get("storeId");

    const token = getSessionToken(req);
    if (!token) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const supabase = createAdminClient();
    if (!storeId && storeSlug) {
      const { data: store } = await supabase
        .from("stores")
        .select("id")
        .eq("slug", storeSlug)
        .single();
      if (store) storeId = store.id;
    }

    if (!storeId) {
      return NextResponse.json({ error: "Store not found" }, { status: 404 });
    }

    const customer = await getSessionCustomer(storeId, token);
    if (!customer) {
      return NextResponse.json({ error: "Session invalid or expired" }, { status: 401 });
    }

    const body = await req.json();
    const result = await updateCustomerProfile(storeId, customer.id, {
      name: body.name,
      phone: body.phone,
      marketing_opt_in: body.marketing_opt_in,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error || "Update failed" }, { status: 400 });
    }

    return NextResponse.json({ success: true, customer: result.customer });
  } catch (err: any) {
    console.error("Error updating account profile:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
