import { NextResponse } from "next/server";
import { z } from "zod";
import { getAgentSupabaseClient, resolveAgentIdentity } from "@/lib/agent/auth/rbac";
import { handleAgentRouteError } from "@/lib/agent/http/responses";
import { AgentJobQueue } from "@/lib/agent/jobs/queue";

export const dynamic = "force-dynamic";

const CreateJobSchema = z.object({
  title: z.string().trim().min(3).max(120),
  prompt: z.string().trim().min(5).max(4000),
  playbookSlug: z.string().max(64).nullable().optional(),
  scheduleCron: z.string().max(64).nullable().optional(),
  delayMinutes: z.number().int().min(0).max(10080).optional(),
  globalFounderScope: z.boolean().optional(),
  runImmediately: z.boolean().optional(),
});

export async function GET(req: Request) {
  try {
    const identity = await resolveAgentIdentity(req);
    const supabase = getAgentSupabaseClient(identity);
    const queue = new AgentJobQueue(supabase);
    const jobs = await queue.list(identity);
    return NextResponse.json({ ok: true, jobs });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = CreateJobSchema.parse(body);

    const identity = await resolveAgentIdentity(req);
    const supabase = getAgentSupabaseClient(identity);
    const queue = new AgentJobQueue(supabase);
    const job = await queue.enqueue(identity, parsed);

    let executionResult = null;
    if (parsed.runImmediately) {
      executionResult = await queue.processDueJobs({
        limit: 1,
        storeIdFilter: job.store_id,
      });
    }

    return NextResponse.json({ ok: true, job, executionResult }, { status: 201 });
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
    const queue = new AgentJobQueue(supabase);
    await queue.cancel(identity, id);

    return NextResponse.json({ ok: true, cancelled: id });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}
