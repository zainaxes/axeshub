import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";

export const dynamic = "force-dynamic";

const CreateConversationSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  mode: z.enum(["default", "auto", "turbo"]).default("auto"),
  modelId: z.string().min(1).default("gemini-3-flash-preview"),
  reasoningLevel: z.enum(["low", "medium", "high"]).default("medium"),
});

export async function GET() {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx || !ctx.storeId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const supabase = await getScopedClient(ctx.isSuperAdmin);
    const { data, error } = await supabase
      .from("axes_agent_conversations")
      .select("id, title, mode, model_id, reasoning_level, created_at, updated_at")
      .eq("store_id", ctx.storeId)
      .eq("is_archived", false)
      .order("updated_at", { ascending: false })
      .limit(50);

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, conversations: data || [] });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to load conversations" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx || !ctx.storeId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const parsed = CreateConversationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid payload" },
        { status: 400 }
      );
    }

    const supabase = await getScopedClient(ctx.isSuperAdmin);
    const { data, error } = await supabase
      .from("axes_agent_conversations")
      .insert({
        store_id: ctx.storeId,
        user_id: ctx.userId,
        title: parsed.data.title || "New conversation",
        mode: parsed.data.mode,
        model_id: parsed.data.modelId,
        reasoning_level: parsed.data.reasoningLevel,
        context_scope: "store",
      })
      .select("id, title, mode, model_id, reasoning_level, created_at, updated_at")
      .single();

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, conversation: data });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to create conversation" },
      { status: 500 }
    );
  }
}
