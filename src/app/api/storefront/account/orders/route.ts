import { NextResponse } from "next/server";
import { getSessionCustomer, getCustomerOrders } from "@/lib/customer-accounts/service";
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
    if (!token) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

    const supabase = createAdminClient();
    if (!storeId && storeSlug) {
      const { data: store } = await supabase.from("stores").select("id").eq("slug", storeSlug).single();
      if (store) storeId = store.id;
    }
    if (!storeId) return NextResponse.json({ error: "Store not found" }, { status: 404 });

    const customer = await getSessionCustomer(storeId, token);
    if (!customer) return NextResponse.json({ error: "Session expired" }, { status: 401 });

    const orders = await getCustomerOrders(storeId, customer.id, customer.email);
    return NextResponse.json({ orders });
  } catch (err: any) {
    console.error("Error getting customer orders:", err);
    return NextResponse.json({ error: "Failed to fetch orders" }, { status: 500 });
  }
}
