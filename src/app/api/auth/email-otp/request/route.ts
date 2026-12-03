import { NextResponse } from "next/server";
import { requestMerchantEmailOtp } from "@/lib/auth/merchant-otp";
import {
  getOtpCookieOptions,
  normalizeOtpPurpose,
  OTP_CHALLENGE_COOKIE,
} from "@/lib/auth/otp-http";
import { getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const email = String(body?.email || "").trim().toLowerCase();
    const purpose = normalizeOtpPurpose(body?.purpose);

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "A valid email address is required." },
        { status: 400 }
      );
    }

    const ip = getClientIp(req);
    const result = await requestMerchantEmailOtp(email, purpose, ip);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.message },
        { status: result.error === "rate_limited" ? 429 : 503 }
      );
    }

    const response = NextResponse.json({
      success: true,
      message: result.message,
      provider: result.provider,
      fallbackTriggered: Boolean(result.fallbackTriggered),
    });

    if (result.challengeToken) {
      response.cookies.set(
        OTP_CHALLENGE_COOKIE,
        result.challengeToken,
        getOtpCookieOptions()
      );
    }

    return response;
  } catch (err) {
    console.error("Error in merchant OTP request:", err);
    return NextResponse.json(
      { error: "Failed to dispatch verification code." },
      { status: 500 }
    );
  }
}
