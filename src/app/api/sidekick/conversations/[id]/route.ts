import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";

export const dynamic = "force-dynamic";

const UpdateConversationSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  mode: z.enum(["default", "auto", "turbo"]).optional(),
  modelId: z.string().min(1).optional(),
  reasoningLevel: z.enum(["low", "medium", "high"]).optional(),
});

export async function GET(
  _req: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await props.params;
    const ctx = await getCurrentStoreContext();
    if (!ctx || !ctx.storeId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const supabase = await getScopedClient(ctx.isSuperAdmin);
    const { data: conversation, error: convErr } = await supabase
      .from("axes_agent_conversations")
      .select("id, title, mode, model_id, reasoning_level, created_at, updated_at")
      .eq("id", id)
      .eq("store_id", ctx.storeId)
      .single();

    if (convErr || !conversation) {
      return NextResponse.json({ success: false, error: "Conversation not found" }, { status: 404 });
    }

    const { data: messages, error: msgErr } = await supabase
      .from("axes_agent_messages")
      .select("id, role, content, attachments, steps, tool_calls, status, created_at")
      .eq("conversation_id", id)
      .eq("store_id", ctx.storeId)
      .order("created_at", { ascending: true });

    if (msgErr) {
      return NextResponse.json({ success: false, error: msgErr.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, conversation, messages: messages || [] });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to load conversation" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await props.params;
    const ctx = await getCurrentStoreContext();
    if (!ctx || !ctx.storeId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = UpdateConversationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid payload" },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (parsed.data.title !== undefined) updates.title = parsed.data.title.trim();
    if (parsed.data.mode !== undefined) updates.mode = parsed.data.mode;
    if (parsed.data.modelId !== undefined) updates.model_id = parsed.data.modelId;
    if (parsed.data.reasoningLevel !== undefined)
      updates.reasoning_level = parsed.data.reasoningLevel;

    const supabase = await getScopedClient(ctx.isSuperAdmin);
    const { data, error } = await supabase
      .from("axes_agent_conversations")
      .update(updates)
      .eq("id", id)
      .eq("store_id", ctx.storeId)
      .select("id, title, mode, model_id, reasoning_level, created_at, updated_at")
      .single();

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, conversation: data });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to update conversation" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await props.params;
    const ctx = await getCurrentStoreContext();
    if (!ctx || !ctx.storeId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const supabase = await getScopedClient(ctx.isSuperAdmin);
    const { error } = await supabase
      .from("axes_agent_conversations")
      .delete()
      .eq("id", id)
      .eq("store_id", ctx.storeId);

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to delete conversation" },
      { status: 500 }
    );
  }
}
