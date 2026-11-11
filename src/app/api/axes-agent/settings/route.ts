import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import {
  clearAllAxesConversations,
  getAxesAgentSettings,
  resolveAxesAgentRuntimeCredentials,
  saveAxesAgentSettings,
} from "@/lib/axes-agent/store-sync";
import { discoverProviderModels } from "@/lib/axes-agent/models-discovery";
import type { AxesAgentProviderId } from "@/lib/axes-agent/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { storeId, client } = await getStoreAndClient();
    const settings = await getAxesAgentSettings(client, storeId);
    return NextResponse.json({ success: true, settings });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unauthorized";
    return NextResponse.json(
      { success: false, error: message },
      { status: message.toLowerCase().includes("unauthorized") ? 401 : 500 }
    );
  }
}

export async function PUT(req: Request) {
  try {
    const { storeId, client } = await getStoreAndClient();
    const body = await req.json();

    // If user pasted a new API key on save, automatically fetch live models from provider
    let discoveredModels = body.availableModels;
    if (typeof body.apiKey === "string" && body.apiKey.trim()) {
      const discovery = await discoverProviderModels({
        providerId: (body.providerId || "gemini") as AxesAgentProviderId,
        apiKey: body.apiKey.trim(),
        customBaseUrl: body.customBaseUrl,
      });
      if (!discovery.success) {
        return NextResponse.json({ success: false, error: discovery.message }, { status: 400 });
      }
      discoveredModels = discovery.models;
    }

    const settings = await saveAxesAgentSettings(client, storeId, {
      ...body,
      ...(discoveredModels !== undefined ? { availableModels: discoveredModels } : {}),
    });
    return NextResponse.json({ success: true, settings });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save settings";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function POST(req: Request) {
  try {
    const { storeId, client } = await getStoreAndClient();
    const body = await req.json();

    if (body.action === "test_key") {
      const providerId = String(body.providerId || "gemini") as AxesAgentProviderId;
      const apiKey = String(body.apiKey || "").trim();
      const discovery = await discoverProviderModels({
        providerId,
        apiKey,
        customBaseUrl: body.customBaseUrl,
      });
      return NextResponse.json(discovery);
    }

    if (body.action === "refresh_models") {
      const providerOverride = body.providerId as AxesAgentProviderId | undefined;
      const creds = await resolveAxesAgentRuntimeCredentials(client, storeId, providerOverride);
      if (!creds.apiKey) {
        return NextResponse.json(
          { success: false, message: "No saved API key for this provider.", models: [] },
          { status: 400 }
        );
      }
      const discovery = await discoverProviderModels({
        providerId: creds.providerId,
        apiKey: creds.apiKey,
        customBaseUrl: body.customBaseUrl || creds.customBaseUrl,
      });
      if (discovery.success) {
        await saveAxesAgentSettings(client, storeId, {
          availableModels: discovery.models,
        });
      }
      return NextResponse.json(discovery);
    }

    return NextResponse.json({ success: false, error: "Unsupported action." }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { storeId, client } = await getStoreAndClient();
    const { searchParams } = new URL(req.url);
    const target = searchParams.get("target") || "history";

    if (target === "history") {
      await clearAllAxesConversations(client, storeId);
      return NextResponse.json({ success: true, message: "Chat history cleared." });
    }

    if (target === "apikey") {
      const settings = await saveAxesAgentSettings(client, storeId, {
        clearApiKey: true,
        availableModels: [],
        modelId: "",
      });
      return NextResponse.json({ success: true, settings, message: "API key removed." });
    }

    return NextResponse.json({ success: false, error: "Invalid delete target." }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
