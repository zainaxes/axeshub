import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const DeleteSchema = z.object({
  password: z.string().min(1),
  otp: z.string().length(6),
});

function getSigningSecret(): string {
  return (
    process.env.ACCOUNT_REACTIVATION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "axeshub-reactivation-secret"
  );
}

export function signReactivationToken(userId: string, expiresAt: number): string {
  const payload = `${userId}.${expiresAt}`;
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("hex");
  return Buffer.from(`${payload}.${sig}`).toString("base64url");
}

export function verifyReactivationToken(token: string): {
  valid: boolean;
  userId?: string;
} {
  try {
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const [userId, expStr, sig] = decoded.split(".");
    const expiresAt = Number(expStr);
    if (!userId || !expiresAt || !sig || Date.now() > expiresAt) {
      return { valid: false };
    }
    const expected = crypto
      .createHmac("sha256", getSigningSecret())
      .update(`${userId}.${expiresAt}`)
      .digest("hex");
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return { valid: false };
    }
    return { valid: true, userId };
  } catch {
    return { valid: false };
  }
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = DeleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Password and 6-digit OTP are required" },
        { status: 400 }
      );
    }

    // 1. Confirm password
    const { error: pwError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: parsed.data.password,
    });
    if (pwError) {
      return NextResponse.json(
        { error: "Invalid password" },
        { status: 403 }
      );
    }

    // 2. Confirm 6-digit OTP
    const { error: otpError } = await supabase.auth.verifyOtp({
      email: user.email,
      token: parsed.data.otp,
      type: "email",
    });
    if (otpError) {
      return NextResponse.json(
        { error: "Invalid or expired OTP" },
        { status: 403 }
      );
    }

    // 3. Schedule 14-day grace period (keep username & store slug locked)
    const expiresAt = Date.now() + 14 * 24 * 60 * 60 * 1000;
    const reactivationToken = signReactivationToken(user.id, expiresAt);

    const admin = createAdminClient();
    await admin.auth.admin.updateUserById(user.id, {
      user_metadata: {
        ...user.user_metadata,
        deletion_scheduled_at: new Date().toISOString(),
        deletion_purge_at: new Date(expiresAt).toISOString(),
      },
    });

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const reactivateUrl = `${baseUrl}/api/auth/account-deletion?token=${encodeURIComponent(
      reactivationToken
    )}`;

    return NextResponse.json({
      ok: true,
      graceDays: 14,
      purgeAt: new Date(expiresAt).toISOString(),
      reactivateUrl,
      message:
        "Account scheduled for deletion in 14 days. Your username and store slug remain reserved during this window.",
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Deletion failed" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") || "";
  const verified = verifyReactivationToken(token);
  if (!verified.valid || !verified.userId) {
    return NextResponse.json(
      { error: "Invalid or expired reactivation link" },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data } = await admin.auth.admin.getUserById(verified.userId);
  await admin.auth.admin.updateUserById(verified.userId, {
    user_metadata: {
      ...(data.user?.user_metadata || {}),
      deletion_scheduled_at: null,
      deletion_purge_at: null,
    },
  });

  return NextResponse.json({
    ok: true,
    restored: true,
    message: "Your account, username, and store slug have been restored.",
  });
}
