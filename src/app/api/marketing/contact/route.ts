import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendTransactionalEmail } from "@/lib/email/otp-mailer";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }

    const email = String(body.email || "").trim().toLowerCase();
    const name = String(body.name || "").trim().slice(0, 120);
    const message = String(body.message || "").trim().slice(0, 4000);
    const interests = Array.isArray(body.interests) ? body.interests.map(String).slice(0, 10) : [];
    const source = String(body.source || "/contact").slice(0, 120);

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "A valid email address is required." }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: firstStore } = await admin
      .from("stores")
      .select("id")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    const summary = [
      `Lead Email: ${email}`,
      name ? `Name: ${name}` : null,
      interests.length ? `Topics: ${interests.join(", ")}` : null,
      message ? `Notes: ${message}` : null,
      `Source: ${source}`,
    ]
      .filter(Boolean)
      .join(" | ");

    let persisted = false;
    if (firstStore?.id) {
      const { error } = await admin.from("store_notifications").insert({
        store_id: firstStore.id,
        type: "lead_captured",
        title: `Axes Hub Inquiry: ${name || email}`,
        message: summary.slice(0, 1000),
      });
      persisted = !error;
    }

    const recipient = process.env.MARKETING_CONTACT_EMAIL || "hello@axeshub.zainaxes.com";
    const mailRes = await sendTransactionalEmail({
      toEmail: recipient,
      fromName: "Axes Hub Inquiries",
      subject: `New Axes Hub Inquiry from ${name || email}`,
      htmlContent: `
        <div style="font-family: sans-serif; max-width: 560px; padding: 20px; border: 1px solid #e4e2da; border-radius: 8px;">
          <h2 style="margin-top: 0;">New Platform Inquiry</h2>
          <p><strong>Email:</strong> ${email}</p>
          ${name ? `<p><strong>Name:</strong> ${name}</p>` : ""}
          ${interests.length ? `<p><strong>Interests:</strong> ${interests.join(", ")}</p>` : ""}
          ${message ? `<p><strong>Message:</strong><br/>${message.replace(/</g, "&lt;")}</p>` : ""}
          <p style="font-size: 12px; color: #68645b;">Source path: ${source}</p>
        </div>
      `,
    });

    if (!persisted && !mailRes.delivered) {
      return NextResponse.json(
        { error: "Unable to record inquiry right now. Please try again later." },
        { status: 503 }
      );
    }

    return NextResponse.json({
      success: true,
      persisted,
      emailDispatched: mailRes.delivered,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
