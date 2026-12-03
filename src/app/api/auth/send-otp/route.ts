import { NextResponse } from "next/server";
import { requestMerchantEmailOtp } from "@/lib/auth/merchant-otp";
import {
  getOtpCookieOptions,
  OTP_CHALLENGE_COOKIE,
  SendOtpPayloadSchema,
} from "@/lib/auth/otp-http";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = SendOtpPayloadSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "A valid email address is required.",
        },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const ip = getClientIp(req);
    const rate = checkRateLimit(`send-otp:${ip}:${email}`, 5, 10 * 60 * 1000);
    if (!rate.allowed) {
      return rate.response;
    }

    const result = await requestMerchantEmailOtp(
      email,
      parsed.data.purpose,
      ip,
      { brandName: parsed.data.brandName }
    );

    if (!result.success) {
      const status = result.error === "rate_limited" ? 429 : 503;
      return NextResponse.json(
        {
          success: false,
          error: result.message || "Failed to dispatch verification code.",
        },
        { status }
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
    console.error("Error in /api/auth/send-otp:", err);
    return NextResponse.json(
      { error: "Failed to dispatch verification code." },
      { status: 500 }
    );
  }
}
