import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ store: string }> }
) {
  try {
    const { store: storeSlug } = await context.params;
    const body = await request.json().catch(() => null);
    const email = String(body?.email || "").trim().toLowerCase();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Valid email address is required." }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: store } = await admin
      .from("stores")
      .select("id")
      .eq("slug", storeSlug)
      .maybeSingle();

    if (!store) {
      return NextResponse.json({ error: "Store not found" }, { status: 404 });
    }

    const { error } = await admin.from("store_notifications").insert({
      store_id: store.id,
      type: "lead_captured",
      title: "Newsletter Subscriber",
      message: `${email} subscribed to store updates.`,
    });

    if (error) {
      return NextResponse.json({ error: "Failed to subscribe." }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
