import { NextResponse } from "next/server";
import { verifyMerchantEmailOtp } from "@/lib/auth/merchant-otp";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const email = String(body?.email || "").trim().toLowerCase();
    const code = String(body?.code || "").trim();

    if (!email || !code || code.length !== 6) {
      return NextResponse.json(
        { error: "Email and 6-digit verification code are required." },
        { status: 400 }
      );
    }

    const result = await verifyMerchantEmailOtp(email, code);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || "Verification failed." },
        { status: 401 }
      );
    }

    // Set verified cookie
    const response = NextResponse.json({
      success: true,
      verifiedEmail: email,
    });

    response.cookies.set("ah_email_verified", `${email}:${Date.now()}`, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 3600, // 1 hour
    });

    return response;
  } catch (err: any) {
    console.error("Error in merchant OTP verification:", err);
    return NextResponse.json(
      { error: "Internal verification error." },
      { status: 500 }
    );
  }
}
