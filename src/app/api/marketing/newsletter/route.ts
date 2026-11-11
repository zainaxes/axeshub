import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const email = String(body?.email || "").trim().toLowerCase();
    const source = String(body?.source || "/").slice(0, 120);

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please provide a valid email address." }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: firstStore } = await admin
      .from("stores")
      .select("id")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (!firstStore?.id) {
      return NextResponse.json({ error: "Subscription store unavailable." }, { status: 503 });
    }

    const { error } = await admin.from("store_notifications").insert({
      store_id: firstStore.id,
      type: "lead_captured",
      title: "Axes Hub Newsletter Signup",
      message: `${email} subscribed from ${source}`,
    });

    if (error) {
      return NextResponse.json({ error: "Failed to save subscription." }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
