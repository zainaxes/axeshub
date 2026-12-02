import { NextResponse } from "next/server";
import { z } from "zod";
import { getAgentSupabaseClient, resolveAgentIdentity } from "@/lib/agent/auth/rbac";
import { FounderMemoryService } from "@/lib/agent/founder/memory-service";
import { handleAgentRouteError } from "@/lib/agent/http/responses";

export const dynamic = "force-dynamic";

const UpsertMemorySchema = z.object({
  id: z.string().optional(),
  scope: z.enum(["store", "catalog", "operations", "builder", "founder", "playbook", "preference"]),
  memoryKey: z.string().trim().min(2).max(80),
  title: z.string().trim().min(2).max(120),
  content: z.string().trim().min(2).max(6000),
  triggerSlash: z.string().max(40).nullable().optional(),
  priority: z.number().int().min(-100).max(1000).optional(),
  isActive: z.boolean().optional(),
  globalFounderScope: z.boolean().optional(),
});

export async function GET(req: Request) {
  try {
    const identity = await resolveAgentIdentity(req);
    const supabase = getAgentSupabaseClient(identity);
    const svc = new FounderMemoryService(supabase);
    const items = await svc.list(identity);
    return NextResponse.json({ ok: true, items });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const parsed = UpsertMemorySchema.parse(body);

    const identity = await resolveAgentIdentity(req);
    const supabase = getAgentSupabaseClient(identity);
    const svc = new FounderMemoryService(supabase);
    const item = await svc.upsert(identity, parsed);

    return NextResponse.json({ ok: true, item });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id") || "";
    if (!id) {
      return NextResponse.json({ ok: false, error: "id query parameter required." }, { status: 400 });
    }

    const identity = await resolveAgentIdentity(req);
    const supabase = getAgentSupabaseClient(identity);
    const svc = new FounderMemoryService(supabase);
    await svc.remove(identity, id);

    return NextResponse.json({ ok: true, deleted: id });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}
