import { NextResponse } from "next/server";
import { z } from "zod";
import { getAgentSupabaseClient, resolveAgentIdentity } from "@/lib/agent/auth/rbac";
import { handleAgentRouteError } from "@/lib/agent/http/responses";

export const dynamic = "force-dynamic";

const CreateThreadSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  mode: z.enum(["default", "auto", "turbo"]).optional(),
  modelId: z.string().max(120).optional(),
  requestedRoleMode: z.enum(["PUBLIC_SHOPPER", "PUBLIC_MERCHANT", "FOUNDER_OWNER"]).optional(),
});

export async function GET(req: Request) {
  try {
    const identity = await resolveAgentIdentity(req);
    const supabase = getAgentSupabaseClient(identity);
    const url = new URL(req.url);
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || "30"), 1), 100);
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    const includeArchived = url.searchParams.get("archived") === "true";

    let query = supabase
      .from("agent_threads")
      .select("id, title, mode, model_id, model_tier, role_mode, context_scope, is_archived, updated_at, created_at")
      .order("updated_at", { ascending: false })
      .limit(limit);

    if (!includeArchived) {
      query = query.eq("is_archived", false);
    }

    if (identity.roleMode === "FOUNDER_OWNER") {
      if (identity.storeId) {
        query = query.or(`store_id.eq.${identity.storeId},store_id.is.null`);
      } else {
        query = query.is("store_id", null).eq("role_mode", "FOUNDER_OWNER");
      }
    } else {
      query = query.eq("store_id", identity.storeId!).neq("role_mode", "FOUNDER_OWNER");
      if (identity.roleMode === "PUBLIC_SHOPPER" && identity.customerId) {
        query = query.eq("customer_id", identity.customerId);
      }
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    const filtered = q
      ? (data || []).filter((t: Record<string, unknown>) =>
          String(t.title || "").toLowerCase().includes(q)
        )
      : data || [];

    return NextResponse.json({ ok: true, threads: filtered });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = CreateThreadSchema.parse(body);

    const identity = await resolveAgentIdentity(req, {
      requestedRoleMode: parsed.requestedRoleMode,
    });
    const supabase = getAgentSupabaseClient(identity);

    const storeId =
      identity.roleMode === "FOUNDER_OWNER" && !identity.storeId ? null : identity.storeId;

    const { data, error } = await supabase
      .from("agent_threads")
      .insert({
        store_id: storeId,
        user_id: identity.userId,
        customer_id: identity.customerId,
        role_mode: identity.roleMode,
        title: parsed.title || "New conversation",
        mode: parsed.mode || "auto",
        model_id: parsed.modelId || "gemini-3-flash-preview",
        context_scope: identity.roleMode === "FOUNDER_OWNER" ? "founder" : "store",
      })
      .select("*")
      .single();

    if (error || !data) throw new Error(error?.message || "Failed to create thread.");
    return NextResponse.json({ ok: true, thread: data }, { status: 201 });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}
