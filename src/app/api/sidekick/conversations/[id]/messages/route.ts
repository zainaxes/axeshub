import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";

export const dynamic = "force-dynamic";

const SaveMessageSchema = z.object({
  role: z.enum(["user", "assistant", "system"]),
  content: z.string(),
  attachments: z.array(z.unknown()).default([]),
  steps: z.array(z.unknown()).default([]),
  toolCalls: z.array(z.unknown()).default([]),
  status: z.enum(["pending", "running", "waiting_approval", "done", "error"]).default("done"),
});

export async function POST(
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
    const parsed = SaveMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid message" },
        { status: 400 }
      );
    }

    const supabase = await getScopedClient(ctx.isSuperAdmin);
    const { data, error } = await supabase
      .from("axes_agent_messages")
      .insert({
        conversation_id: id,
        store_id: ctx.storeId,
        role: parsed.data.role,
        content: parsed.data.content,
        attachments: parsed.data.attachments,
        steps: parsed.data.steps,
        tool_calls: parsed.data.toolCalls,
        status: parsed.data.status,
      })
      .select("id, role, content, created_at")
      .single();

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    await supabase
      .from("axes_agent_conversations")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("store_id", ctx.storeId);

    return NextResponse.json({ success: true, message: data });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to save message" },
      { status: 500 }
    );
  }
}
