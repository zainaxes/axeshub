import { NextResponse } from "next/server";
import { requestEmailOtp } from "@/lib/customer-accounts/service";
import { createAdminClient } from "@/lib/supabase/admin";
import { getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { storeSlug, storeId, email } = body;

    if (!email || (!storeSlug && !storeId)) {
      return NextResponse.json(
        { error: "Email and store identifier are required." },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    let resolvedStoreId = storeId;

    if (!resolvedStoreId && storeSlug) {
      const { data: store } = await supabase
        .from("stores")
        .select("id")
        .eq("slug", storeSlug)
        .single();

      if (!store) {
        return NextResponse.json({ error: "Store not found" }, { status: 404 });
      }
      resolvedStoreId = store.id;
    }

    const ip = getClientIp(req);
    const result = await requestEmailOtp(resolvedStoreId, email, ip);

    return NextResponse.json(result);
  } catch (err: any) {
    console.error("Error in email-code request:", err);
    return NextResponse.json(
      { error: "Failed to request verification code." },
      { status: 500 }
    );
  }
}
