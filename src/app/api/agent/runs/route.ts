import { getAgentSupabaseClient, resolveAgentIdentity } from "@/lib/agent/auth/rbac";
import { handleAgentRouteError } from "@/lib/agent/http/responses";
import {
  executeRunHttpResponse,
  RunRequestSchema,
} from "@/lib/agent/http/run-stream-handler";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = RunRequestSchema.parse(body);

    const identity = await resolveAgentIdentity(req, {
      requestedRoleMode: parsed.requestedRoleMode,
    });
    const supabase = getAgentSupabaseClient(identity);

    return await executeRunHttpResponse({
      req,
      identity,
      supabase,
      input: parsed,
    });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}
