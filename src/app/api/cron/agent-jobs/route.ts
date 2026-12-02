import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AgentJobQueue } from "@/lib/agent/jobs/queue";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json(
      { ok: false, error: "CRON_SECRET is not configured." },
      { status: 500 }
    );
  }

  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = createAdminClient();
    const queue = new AgentJobQueue(supabase);
    const outcome = await queue.processDueJobs({ limit: 5 });
    return NextResponse.json({ ok: true, ...outcome });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Job runner failed." },
      { status: 500 }
    );
  }
}
