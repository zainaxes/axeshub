import { NextResponse } from "next/server";
import { logoutCustomer } from "@/lib/customer-accounts/service";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("authorization");
    let token = authHeader?.replace(/^Bearer\s+/i, "");

    const cookieHeader = req.headers.get("cookie") || "";
    if (!token && cookieHeader.includes("zd_customer_session=")) {
      const match = cookieHeader.match(/zd_customer_session=([^;]+)/);
      if (match) token = match[1];
    }

    const { searchParams } = new URL(req.url);
    const storeSlug = searchParams.get("storeSlug");
    let storeId = searchParams.get("storeId");

    if (!storeId && storeSlug) {
      const supabase = createAdminClient();
      const { data: store } = await supabase
        .from("stores")
        .select("id")
        .eq("slug", storeSlug)
        .single();
      if (store) storeId = store.id;
    }

    if (token && storeId) {
      await logoutCustomer(storeId, token);
    }

    const res = NextResponse.json({ success: true, message: "Logged out successfully" });
    res.cookies.delete("zd_customer_session");
    return res;
  } catch (err: any) {
    console.error("Error in logout:", err);
    return NextResponse.json({ success: true });
  }
}
