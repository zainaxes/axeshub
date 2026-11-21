import { NextResponse } from "next/server";
import { requestMerchantEmailOtp } from "@/lib/auth/merchant-otp";
import { getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const email = String(body?.email || "").trim().toLowerCase();
    const purpose = body?.purpose === "signin" ? "signin" : "signup";

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "A valid email address is required." },
        { status: 400 }
      );
    }

    const ip = getClientIp(req);
    const result = await requestMerchantEmailOtp(email, purpose, ip);

    return NextResponse.json(result);
  } catch (err: any) {
    console.error("Error in merchant OTP request:", err);
    return NextResponse.json(
      { error: "Failed to dispatch verification code." },
      { status: 500 }
    );
  }
}
