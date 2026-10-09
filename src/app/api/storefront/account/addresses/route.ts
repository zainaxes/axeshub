import { NextResponse } from "next/server";
import {
  getSessionCustomer,
  getCustomerAddresses,
  saveCustomerAddress,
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

    const addresses = await getCustomerAddresses(storeId, customer.id);
    return NextResponse.json({ addresses });
  } catch (err: any) {
    console.error("Error getting addresses:", err);
    return NextResponse.json({ error: "Failed to fetch addresses" }, { status: 500 });
  }
}

export async function POST(req: Request) {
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

    const body = await req.json();
    if (!body.first_name || !body.last_name || !body.address1 || !body.city) {
      return NextResponse.json({ error: "First name, last name, address, and city are required." }, { status: 400 });
    }

    const result = await saveCustomerAddress(storeId, customer.id, {
      id: body.id,
      first_name: body.first_name,
      last_name: body.last_name,
      company: body.company,
      phone: body.phone,
      address1: body.address1,
      address2: body.address2,
      city: body.city,
      province: body.province,
      postal_code: body.postal_code,
      country: body.country || "Pakistan",
      is_default: !!body.is_default,
    });

    return NextResponse.json(result);
  } catch (err: any) {
    console.error("Error saving address:", err);
    return NextResponse.json({ error: "Failed to save address" }, { status: 500 });
  }
}
