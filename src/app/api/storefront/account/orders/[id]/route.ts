import { NextResponse } from "next/server";
import { getSessionCustomer, getCustomerOrderDetail } from "@/lib/customer-accounts/service";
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

export async function GET(
  req: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const { id: orderId } = await props.params;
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

    // Strict ownership verification: ORDER-01
    const order = await getCustomerOrderDetail(storeId, customer.id, customer.email, orderId);
    if (!order) {
      return NextResponse.json(
        { error: "Order not found or unauthorized" },
        { status: 404 }
      );
    }

    return NextResponse.json({ order });
  } catch (err: any) {
    console.error("Error getting customer order detail:", err);
    return NextResponse.json({ error: "Failed to fetch order detail" }, { status: 500 });
  }
}
