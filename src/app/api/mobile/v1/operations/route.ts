import { NextResponse } from "next/server";
import { resolveMobileStoreContext } from "@/lib/mobile/auth";
import { enforcePermission } from "@/lib/settings/rbac";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const [returnsRes, reviewsRes, ticketsRes] = await Promise.all([
      ctx.client
        .from("return_cases")
        .select("id, rma_number, order_id, status, resolution_type, refund_amount_cents, customer_note, merchant_note, created_at")
        .eq("store_id", ctx.storeId)
        .order("created_at", { ascending: false })
        .limit(50),
      ctx.client
        .from("store_reviews")
        .select("*")
        .eq("store_id", ctx.storeId)
        .order("created_at", { ascending: false })
        .limit(50),
      ctx.client
        .from("support_tickets")
        .select("*")
        .eq("store_id", ctx.storeId)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    const returns = (returnsRes.data || []).map((r: any) => ({
      ...r,
      reason: r.customer_note || r.resolution_type || r.rma_number || "Return request",
      merchant_notes: r.merchant_note || "",
    }));

    return NextResponse.json({
      returns,
      reviews: reviewsRes.data || [],
      tickets: ticketsRes.data || [],
      posSessions: [],
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed loading operations" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(() => null);
    if (!body || !body.domain) {
      return NextResponse.json({ error: "Operation domain required" }, { status: 400 });
    }

    if (body.domain === "return") {
      await enforcePermission(ctx.storeId, ctx.userId, "orders.return_exchange");
      const { error } = await ctx.client
        .from("return_cases")
        .update({
          status: body.status,
          merchant_note: body.merchantNotes ? String(body.merchantNotes).trim() : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", body.id)
        .eq("store_id", ctx.storeId);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true });
    }

    if (body.domain === "review") {
      const updates: Record<string, any> = { updated_at: new Date().toISOString() };
      if (body.status) updates.status = body.status;
      if (body.reply !== undefined) updates.merchant_reply = String(body.reply).trim() || null;
      const { error } = await ctx.client
        .from("store_reviews")
        .update(updates)
        .eq("id", body.id)
        .eq("store_id", ctx.storeId);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true });
    }

    if (body.domain === "ticket") {
      const { error } = await ctx.client
        .from("support_tickets")
        .update({
          status: body.status,
          merchant_notes: body.merchantNotes ? String(body.merchantNotes).trim() : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", body.id)
        .eq("store_id", ctx.storeId);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true });
    }

    if (body.domain === "pos_open") {
      await enforcePermission(ctx.storeId, ctx.userId, "checkout.custom_sales");
      const { data, error } = await ctx.client
        .from("pos_register_sessions")
        .insert({
          store_id: ctx.storeId,
          register_name: String(body.registerName || "Mobile Register"),
          opened_by_name: ctx.userEmail || "Staff",
          cash_at_open: Number(body.cashAtOpen || 0),
          cash_activity: 0,
          discrepancy: 0,
          status: "open",
        })
        .select()
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true, session: data });
    }

    if (body.domain === "pos_close") {
      const { data: session } = await ctx.client
        .from("pos_register_sessions")
        .select("cash_at_open, cash_activity")
        .eq("id", body.id)
        .eq("store_id", ctx.storeId)
        .single();
      const expected = session ? Number(session.cash_at_open) + Number(session.cash_activity) : 0;
      const cashAtClose = Number(body.cashAtClose || 0);
      const { error } = await ctx.client
        .from("pos_register_sessions")
        .update({
          cash_at_close: cashAtClose,
          discrepancy: cashAtClose - expected,
          status: "closed",
          closed_at: new Date().toISOString(),
        })
        .eq("id", body.id)
        .eq("store_id", ctx.storeId);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Unsupported operation domain" }, { status: 400 });
  } catch (err: any) {
    const status = String(err?.message || "").toLowerCase().includes("access denied") ? 403 : 500;
    return NextResponse.json({ error: err?.message || "Operation failed" }, { status });
  }
}
