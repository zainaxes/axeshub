import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AgentAuthError,
  getAgentSupabaseClient,
  resolveAgentIdentity,
} from "@/lib/agent/auth/rbac";
import { AGENT_MODEL_CATALOG } from "@/lib/agent/providers/catalog";
import { AgentCredentialVault, normalizeProviderId } from "@/lib/agent/security/vault";
import { handleAgentRouteError } from "@/lib/agent/http/responses";

export const dynamic = "force-dynamic";

const SaveCredentialSchema = z.object({
  providerId: z.enum(["google", "gemini", "openai", "anthropic", "groq", "openrouter", "custom"]),
  apiKey: z.string().trim().min(8, "API key is too short.").max(512),
  customBaseUrl: z.string().trim().url().max(300).optional().or(z.literal("")),
  scope: z.enum(["store", "founder"]).optional(),
});

export async function GET(req: Request) {
  try {
    const identity = await resolveAgentIdentity(req);
    if (identity.roleMode === "PUBLIC_SHOPPER") {
      throw new AgentAuthError("Forbidden: public shoppers cannot view vault credentials.", 403, "FORBIDDEN");
    }

    const supabase = getAgentSupabaseClient(identity);
    const vault = new AgentCredentialVault(supabase);

    const storeCreds = identity.storeId
      ? await vault.listSummaries({ storeId: identity.storeId, userId: identity.userId })
      : [];
    const founderCreds =
      identity.roleMode === "FOUNDER_OWNER" && identity.userId
        ? await vault.listSummaries({ storeId: null, userId: identity.userId })
        : [];

    const merged = new Map<string, (typeof storeCreds)[number] & { scope: string }>();
    for (const c of founderCreds) {
      merged.set(c.providerId, { ...c, scope: "founder" });
    }
    for (const c of storeCreds) {
      merged.set(c.providerId, { ...c, scope: "store" });
    }

    const platformFallbackAvailable =
      identity.roleMode === "FOUNDER_OWNER" &&
      Boolean(
        process.env.GEMINI_API_KEY ||
          process.env.AXES_PLATFORM_GEMINI_API_KEY ||
          process.env.OPENAI_API_KEY ||
          process.env.GROQ_API_KEY
      );

    return NextResponse.json({
      ok: true,
      credentials: Array.from(merged.values()),
      models: AGENT_MODEL_CATALOG,
      platformFallbackAvailable,
      roleMode: identity.roleMode,
    });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const parsed = SaveCredentialSchema.parse(body);

    const identity = await resolveAgentIdentity(req);
    if (identity.roleMode === "PUBLIC_SHOPPER" || !identity.userId) {
      throw new AgentAuthError("Forbidden: merchant or founder session required.", 403, "FORBIDDEN");
    }

    const requestedScope = parsed.scope || (identity.storeId ? "store" : "founder");
    if (requestedScope === "founder" && identity.roleMode !== "FOUNDER_OWNER") {
      throw new AgentAuthError(
        "Forbidden: only Founder Owner can store platform-wide credentials.",
        403,
        "FOUNDER_REQUIRED"
      );
    }

    const storeId = requestedScope === "founder" ? null : identity.storeId;
    if (requestedScope === "store" && !storeId) {
      throw new AgentAuthError("No active store selected for store-level key.", 400, "MISSING_STORE");
    }

    const supabase = getAgentSupabaseClient(identity);
    const vault = new AgentCredentialVault(supabase);

    const summary = await vault.saveCredential({
      storeId,
      userId: identity.userId,
      providerId: normalizeProviderId(parsed.providerId),
      apiKey: parsed.apiKey,
      customBaseUrl: parsed.customBaseUrl || undefined,
      ownerScope: requestedScope,
    });

    return NextResponse.json({
      ok: true,
      credential: { ...summary, scope: requestedScope },
    });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const identity = await resolveAgentIdentity(req);
    if (identity.roleMode === "PUBLIC_SHOPPER" || !identity.userId) {
      throw new AgentAuthError("Forbidden: merchant or founder session required.", 403, "FORBIDDEN");
    }

    const url = new URL(req.url);
    const providerRaw = url.searchParams.get("providerId") || "";
    const scopeRaw = url.searchParams.get("scope") || (identity.storeId ? "store" : "founder");
    if (!providerRaw) {
      throw new AgentAuthError("providerId query parameter is required.", 400, "VALIDATION_ERROR");
    }

    if (scopeRaw === "founder" && identity.roleMode !== "FOUNDER_OWNER") {
      throw new AgentAuthError("Forbidden: Founder Owner privileges required.", 403, "FOUNDER_REQUIRED");
    }

    const supabase = getAgentSupabaseClient(identity);
    const vault = new AgentCredentialVault(supabase);
    await vault.revokeCredential({
      storeId: scopeRaw === "founder" ? null : identity.storeId,
      userId: identity.userId,
      providerId: normalizeProviderId(providerRaw),
    });

    return NextResponse.json({ ok: true, revoked: normalizeProviderId(providerRaw) });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}
