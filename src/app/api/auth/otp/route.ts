import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const OtpRequestSchema = z.object({
  action: z.enum(["send", "verify"]),
  purpose: z.enum(["signup", "password_reset", "account_deletion"]),
  email: z.string().email(),
  token: z.string().length(6).optional(),
});

export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  if (local.length <= 2) return `${local[0] || "*"}***@${domain}`;
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = OtpRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const { action, purpose, email, token } = parsed.data;
    const supabase = await createClient();

    if (action === "send") {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: purpose === "signup",
        },
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({
        ok: true,
        maskedEmail: maskEmail(email),
        message: "6-digit OTP sent to your email.",
      });
    }

    if (!token) {
      return NextResponse.json(
        { error: "6-digit OTP code is required" },
        { status: 400 }
      );
    }

    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token,
      type: "email",
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      verified: true,
      userId: data.user?.id,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "OTP failed" },
      { status: 500 }
    );
  }
}
