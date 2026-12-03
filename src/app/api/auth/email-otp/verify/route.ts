import { NextRequest, NextResponse } from "next/server";
import { verifyMerchantEmailOtp } from "@/lib/auth/merchant-otp";
import {
  EMAIL_VERIFIED_COOKIE,
  getOtpCookieOptions,
  OTP_CHALLENGE_COOKIE,
} from "@/lib/auth/otp-http";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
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

    const challengeToken = req.cookies.get(OTP_CHALLENGE_COOKIE)?.value;
    const result = await verifyMerchantEmailOtp(email, code, { challengeToken });

    if (!result.success) {
      const errorResponse = NextResponse.json(
        { error: result.error || "Verification failed." },
        { status: 401 }
      );
      if (result.consumedChallenge) {
        errorResponse.cookies.delete(OTP_CHALLENGE_COOKIE);
      }
      return errorResponse;
    }

    // Set verified cookie and clear single-use challenge cookie
    const response = NextResponse.json({
      success: true,
      verifiedEmail: email,
    });

    response.cookies.delete(OTP_CHALLENGE_COOKIE);
    response.cookies.set(
      EMAIL_VERIFIED_COOKIE,
      `${email}:${Date.now()}`,
      getOtpCookieOptions(3600)
    );

    return response;
  } catch (err) {
    console.error("Error in merchant OTP verification:", err);
    return NextResponse.json(
      { error: "Internal verification error." },
      { status: 500 }
    );
  }
}
