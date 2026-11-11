import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendTransactionalEmail } from "@/lib/email/otp-mailer";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ store: string }> }
) {
  try {
    const { store: storeSlug } = await context.params;
    const body = await request.json().catch(() => null);
    const email = String(body?.email || "").trim().toLowerCase();
    const name = String(body?.name || "").trim().slice(0, 120);
    const message = String(body?.message || "").trim().slice(0, 4000);

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !message) {
      return NextResponse.json(
        { error: "Valid email address and message are required." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: store } = await admin
      .from("stores")
      .select("id, name, contact_email")
      .eq("slug", storeSlug)
      .maybeSingle();

    if (!store) {
      return NextResponse.json({ error: "Store not found" }, { status: 404 });
    }

    const { error } = await admin.from("store_notifications").insert({
      store_id: store.id,
      type: "lead_captured",
      title: `Customer Inquiry: ${name || email}`,
      message: `From ${name || "Customer"} (${email}): ${message}`,
    });

    if (error) {
      return NextResponse.json({ error: "Failed to record inquiry." }, { status: 500 });
    }

    let emailDispatched = false;
    if (store.contact_email) {
      const res = await sendTransactionalEmail({
        toEmail: store.contact_email,
        fromName: `${store.name} Storefront`,
        subject: `New Store Contact Message from ${name || email}`,
        htmlContent: `<p><strong>From:</strong> ${name || "Shopper"} (${email})</p><p>${message.replace(/</g, "&lt;")}</p>`,
      });
      emailDispatched = res.delivered;
    }

    return NextResponse.json({ success: true, emailDispatched });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
