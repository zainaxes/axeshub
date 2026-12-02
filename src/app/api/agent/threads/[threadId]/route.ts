import { NextResponse } from "next/server";
import { z } from "zod";
import { getAgentSupabaseClient, resolveAgentIdentity } from "@/lib/agent/auth/rbac";
import { authorizeThreadAccess, handleAgentRouteError } from "@/lib/agent/http/responses";

export const dynamic = "force-dynamic";

const PatchThreadSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  isArchived: z.boolean().optional(),
  mode: z.enum(["default", "auto", "turbo"]).optional(),
  modelId: z.string().max(120).optional(),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ threadId: string }> }
) {
  try {
    const { threadId } = await context.params;
    const identity = await resolveAgentIdentity(req);
    const supabase = getAgentSupabaseClient(identity);

    const thread = await authorizeThreadAccess(supabase, threadId, identity);

    const [{ data: messages }, { data: pendingApprovals }, { data: latestRun }] = await Promise.all([
      supabase
        .from("agent_messages")
        .select("*")
        .eq("thread_id", threadId)
        .order("created_at", { ascending: true })
        .limit(100),
      supabase
        .from("agent_approvals")
        .select(
          "id, run_id, call_id, tool_name, risk_tier, title, description, diff_json, status, confirmation_token, expires_at, created_at"
        )
        .eq("thread_id", threadId)
        .eq("status", "PENDING")
        .order("created_at", { ascending: false })
        .limit(10),
      supabase
        .from("agent_runs")
        .select("id, status, model_id, model_tier, mode, token_usage, created_at, updated_at, completed_at")
        .eq("thread_id", threadId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    return NextResponse.json({
      ok: true,
      thread,
      messages: messages || [],
      pendingApprovals: pendingApprovals || [],
      latestRun: latestRun || null,
    });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ threadId: string }> }
) {
  try {
    const { threadId } = await context.params;
    const body = await req.json();
    const parsed = PatchThreadSchema.parse(body);

    const identity = await resolveAgentIdentity(req);
    const supabase = getAgentSupabaseClient(identity);
    await authorizeThreadAccess(supabase, threadId, identity);

    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (parsed.title !== undefined) patch.title = parsed.title;
    if (parsed.isArchived !== undefined) patch.is_archived = parsed.isArchived;
    if (parsed.mode !== undefined) patch.mode = parsed.mode;
    if (parsed.modelId !== undefined) patch.model_id = parsed.modelId;

    const { data, error } = await supabase
      .from("agent_threads")
      .update(patch)
      .eq("id", threadId)
      .select("*")
      .single();

    if (error || !data) throw new Error(error?.message || "Failed updating thread.");
    return NextResponse.json({ ok: true, thread: data });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ threadId: string }> }
) {
  try {
    const { threadId } = await context.params;
    const identity = await resolveAgentIdentity(req);
    const supabase = getAgentSupabaseClient(identity);
    await authorizeThreadAccess(supabase, threadId, identity);

    const { error } = await supabase.from("agent_threads").delete().eq("id", threadId);
    if (error) throw new Error(error.message);

    return NextResponse.json({ ok: true, deleted: threadId });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}
