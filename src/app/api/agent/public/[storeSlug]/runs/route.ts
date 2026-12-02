import { NextResponse } from "next/server";
import { getAgentSupabaseClient, resolveAgentIdentity } from "@/lib/agent/auth/rbac";
import { getClientIp, handleAgentRouteError } from "@/lib/agent/http/responses";
import {
  executeRunHttpResponse,
  RunRequestSchema,
} from "@/lib/agent/http/run-stream-handler";

export const dynamic = "force-dynamic";

const RATE_WINDOW_MS = 5 * 60 * 1000;
const RATE_MAX_REQUESTS = 25;
const publicRateBuckets = new Map<string, number[]>();

function checkPublicRateLimit(key: string): boolean {
  const now = Date.now();
  const prev = (publicRateBuckets.get(key) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX_REQUESTS) {
    publicRateBuckets.set(key, prev);
    return false;
  }
  prev.push(now);
  publicRateBuckets.set(key, prev);
  if (publicRateBuckets.size > 5000) {
    for (const [k, list] of publicRateBuckets.entries()) {
      if (list.length === 0 || now - list[list.length - 1] >= RATE_WINDOW_MS) {
        publicRateBuckets.delete(k);
      }
    }
  }
  return true;
}

export async function POST(
  req: Request,
  context: { params: Promise<{ storeSlug: string }> }
) {
  try {
    const { storeSlug } = await context.params;
    const body = await req.json();
    const parsed = RunRequestSchema.parse(body);

    const ip = getClientIp(req);
    if (!checkPublicRateLimit(`${storeSlug.toLowerCase()}:${ip}`)) {
      return NextResponse.json(
        { ok: false, error: "Rate limit exceeded. Please try again in a few minutes." },
        { status: 429 }
      );
    }

    const identity = await resolveAgentIdentity(req, {
      publicStoreSlug: storeSlug,
      requestedRoleMode: parsed.requestedRoleMode,
    });
    const supabase = getAgentSupabaseClient(identity);

    // Public shoppers cannot request costly tier2 frontier models or batch tools
    const safeInput = {
      ...parsed,
      forceTier: parsed.forceTier === "tier2" ? ("tier1" as const) : parsed.forceTier,
      executionMode: "default" as const,
      extraPageContext: undefined,
    };

    return await executeRunHttpResponse({
      req,
      identity,
      supabase,
      input: safeInput,
    });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}
