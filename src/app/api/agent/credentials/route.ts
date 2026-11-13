import { NextResponse } from "next/server";
import { z } from "zod";
import { getStoreAndClient } from "@/lib/current-store";
import { createDefaultProviderRegistry, redactSecrets } from "@/lib/agent";
import { AgentCredentialVault } from "@/lib/agent/security/vault";
import { saveAxesAgentSettings } from "@/lib/axes-agent/store-sync";

export const dynamic = "force-dynamic";

const SaveCredentialSchema = z.object({
  providerId: z.enum(["gemini", "openai", "anthropic", "openrouter", "custom"]),
  apiKey: z.string().trim().min(8, "API key is too short"),
  customBaseUrl: z.string().trim().optional(),
  modelId: z.string().trim().optional(),
  skipValidation: z.boolean().optional(),
});

function authStatus(message: string): number {
  const lower = message.toLowerCase();
  if (lower.includes("no store associated") || lower.includes("unauthorized")) {
    return 401;
  }
  return 500;
}

export async function GET() {
  try {
    const { storeId, client } = await getStoreAndClient();
    const vault = new AgentCredentialVault(client);
    const credentials = await vault.listSummaries(storeId);
    return NextResponse.json({ success: true, credentials });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to list credentials";
    return NextResponse.json(
      { success: false, error: redactSecrets(message) },
      { status: authStatus(message) }
    );
  }
}

export async function PUT(req: Request) {
  return handleSave(req);
}

export async function POST(req: Request) {
  return handleSave(req);
}

async function handleSave(req: Request) {
  try {
    const { storeId, client, userId } = await getStoreAndClient();
    const raw = await req.json().catch(() => null);
    const parsed = SaveCredentialSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues.map((i) => i.message).join("; "),
        },
        { status: 400 }
      );
    }

    const { providerId, apiKey, customBaseUrl, modelId, skipValidation } = parsed.data;
    const registry = createDefaultProviderRegistry();
    const adapter = registry.get(providerId);

    let discoveredModels: any[] | undefined;
    if (!skipValidation && adapter?.validateCredentials) {
      const check = await adapter.validateCredentials({ apiKey, customBaseUrl });
      if (!check.valid) {
        return NextResponse.json(
          { success: false, error: check.error || "Credential validation failed." },
          { status: 400 }
        );
      }
      discoveredModels = check.models?.map((m) => ({
        id: m.modelId,
        label: m.label,
        providerId: m.providerId,
        supportsReasoning: m.supportsReasoningConfig,
        supportsLiveVoice: m.supportsLiveVoice,
      }));
    }

    const vault = new AgentCredentialVault(client);
    const summary = await vault.saveCredential({
      storeId,
      userId,
      providerId,
      apiKey,
      customBaseUrl,
    });

    await saveAxesAgentSettings(client, storeId, {
      providerId,
      apiKey,
      customBaseUrl,
      ...(modelId ? { modelId } : {}),
      ...(discoveredModels ? { availableModels: discoveredModels } : {}),
    });

    return NextResponse.json({
      success: true,
      credential: summary,
      modelsCount: discoveredModels?.length ?? 0,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save credential";
    return NextResponse.json(
      { success: false, error: redactSecrets(message) },
      { status: authStatus(message) }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const { storeId, client } = await getStoreAndClient();
    const { searchParams } = new URL(req.url);
    const providerId = searchParams.get("providerId");
    if (
      !providerId ||
      !["gemini", "openai", "anthropic", "openrouter", "custom"].includes(providerId)
    ) {
      return NextResponse.json(
        { success: false, error: "Valid providerId query param is required." },
        { status: 400 }
      );
    }

    const vault = new AgentCredentialVault(client);
    await vault.revokeCredential(storeId, providerId as any);

    await saveAxesAgentSettings(client, storeId, {
      providerId: providerId as any,
      clearApiKey: true,
    });

    return NextResponse.json({ success: true, revokedProvider: providerId });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to revoke credential";
    return NextResponse.json(
      { success: false, error: redactSecrets(message) },
      { status: authStatus(message) }
    );
  }
}
