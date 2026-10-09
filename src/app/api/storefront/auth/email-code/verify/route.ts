import { NextResponse } from "next/server";
import { verifyEmailOtp } from "@/lib/customer-accounts/service";
import { createAdminClient } from "@/lib/supabase/admin";
import { getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { storeSlug, storeId, email, code } = body;

    if (!email || !code || (!storeSlug && !storeId)) {
      return NextResponse.json(
        { error: "Email, verification code, and store are required." },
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
    const result = await verifyEmailOtp(resolvedStoreId, email, code, ip);

    if (!result.success || !result.sessionToken) {
      return NextResponse.json(
        { error: result.error || "Verification failed." },
        { status: 401 }
      );
    }

    // Set secure HTTP-only session cookie
    const response = NextResponse.json({
      success: true,
      sessionToken: result.sessionToken,
      customer: result.customer,
    });

    response.cookies.set("zd_customer_session", result.sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 24 * 60 * 60, // 30 days
    });

    return response;
  } catch (err: any) {
    console.error("Error in email-code verify:", err);
    return NextResponse.json(
      { error: "Internal authentication error." },
      { status: 500 }
    );
  }
}
