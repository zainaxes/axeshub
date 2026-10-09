import { NextResponse } from "next/server";
import {
  getSessionCustomer,
  deleteCustomerAddress,
  setDefaultCustomerAddress,
} from "@/lib/customer-accounts/service";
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

export async function DELETE(
  req: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const { id: addressId } = await props.params;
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

    const result = await deleteCustomerAddress(storeId, customer.id, addressId);
    return NextResponse.json(result);
  } catch (err: any) {
    console.error("Error deleting address:", err);
    return NextResponse.json({ error: "Failed to delete address" }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const { id: addressId } = await props.params;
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

    const result = await setDefaultCustomerAddress(storeId, customer.id, addressId);
    return NextResponse.json(result);
  } catch (err: any) {
    console.error("Error setting default address:", err);
    return NextResponse.json({ error: "Failed to set default address" }, { status: 500 });
  }
}
