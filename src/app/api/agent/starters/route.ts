import { NextResponse } from "next/server";
import { getAgentSupabaseClient, resolveAgentIdentity } from "@/lib/agent/auth/rbac";
import { generateProactiveStarterCards } from "@/lib/agent/founder/starter-cards";
import { handleAgentRouteError } from "@/lib/agent/http/responses";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const publicStoreSlug = url.searchParams.get("publicStoreSlug")?.trim() || undefined;
    const requestedRoleMode = url.searchParams.get("requestedRoleMode")?.trim() || undefined;

    const identity = await resolveAgentIdentity(req, {
      publicStoreSlug,
      requestedRoleMode,
    });
    const supabase = getAgentSupabaseClient(identity);
    const starters = await generateProactiveStarterCards(supabase, identity);

    return NextResponse.json({ ok: true, starters });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}
