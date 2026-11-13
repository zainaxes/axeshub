import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import {
  getAllAxesAgentCommands,
  getAxesAgentCommandByToolName,
  toFunctionToolSchemas,
} from "@/lib/axes-agent/registry-bridge";
import {
  listAxesCustomizations,
  pushAxesNotification,
  resolveAxesAgentRuntimeCredentials,
} from "@/lib/axes-agent/store-sync";
import { checkCommandPermissions } from "@/lib/zed/permissions";
import { logZedMutation } from "@/lib/zed/audit";
import type { ZedExecutionContext } from "@/lib/zed/types";

export const dynamic = "force-dynamic";

async function mintGeminiLiveEphemeralToken(apiKey: string): Promise<{
  token: string | null;
  error?: string;
}> {
  try {
    const expireTime = new Date(Date.now() + 30 * 60_000).toISOString();
    const newSessionExpireTime = new Date(Date.now() + 2 * 60_000).toISOString();

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1alpha/auth_tokens?key=${encodeURIComponent(
        apiKey.trim()
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uses: 1,
          expireTime,
          newSessionExpireTime,
        }),
        signal: AbortSignal.timeout(10_000),
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      return { token: null, error: `Live token provisioning failed (${res.status}): ${errText.slice(0, 180)}` };
    }

    const data = (await res.json()) as { name?: string };
    return { token: data?.name || null };
  } catch (err) {
    return {
      token: null,
      error: err instanceof Error ? err.message : "Failed to mint ephemeral live token.",
    };
  }
}

export async function GET() {
  try {
    const { storeId, client, ctx } = await getStoreAndClient();
    const creds = await resolveAxesAgentRuntimeCredentials(client, storeId, "gemini");
    const customizations = await listAxesCustomizations(client, storeId);
    const commands = getAllAxesAgentCommands();
    const toolSchemas = toFunctionToolSchemas(commands);

    const activeSkills = customizations
      .filter((c) => c.isEnabled && (c.kind === "skill" || c.kind === "rule"))
      .map((c) => `- ${c.name}: ${c.content}`)
      .join("\n");

    const systemInstruction = `You are Axes Agent in real-time Live Voice Interaction mode for "${ctx.storeName}" (slug: ${ctx.storeSlug}).
You can speak naturally and concisely while executing live store & page-builder operations via function tools.
Always confirm concrete results briefly (e.g. updated stock, created product, updated page) and use real data from tools.
${activeSkills ? `\nActive Skills:\n${activeSkills}` : ""}
${creds.settings.customSystemInstructions ? `\nCustom Instructions:\n${creds.settings.customSystemInstructions}` : ""}`;

    const hasGemini = Boolean(creds.apiKey && creds.providerId === "gemini");
    const minted = hasGemini
      ? await mintGeminiLiveEphemeralToken(creds.apiKey)
      : { token: null };

    // Security guarantee: NEVER transmit raw permanent BYOK apiKey to the browser
    return NextResponse.json({
      success: true,
      liveSupported: Boolean(minted.token),
      ephemeralToken: minted.token,
      liveError: minted.error || undefined,
      model: "models/gemini-2.5-flash-native-audio-preview-12-2025",
      voiceName: creds.settings.liveVoiceName || "Aoede",
      systemInstruction,
      tools: toolSchemas.map((t) => ({
        name: t.fnName,
        description: t.description,
        parameters: t.parameters,
      })),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to initialize live session";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { storeId, client, ctx } = await getStoreAndClient();
    const body = await req.json();
    const toolName = String(body.name || "").trim();
    const args = (body.args && typeof body.args === "object" ? body.args : {}) as Record<string, any>;

    const cmd = getAxesAgentCommandByToolName(toolName);
    if (!cmd) {
      return NextResponse.json(
        { success: false, result: { success: false, message: `Unknown tool: ${toolName}` } },
        { status: 404 }
      );
    }

    const zedCtx: ZedExecutionContext = {
      storeId,
      storeName: ctx.storeName,
      storeSlug: ctx.storeSlug,
      userId: ctx.userId,
      userEmail: ctx.userEmail,
      isSuperAdmin: ctx.isSuperAdmin,
      conversationId: String(body.conversationId || `live_${storeId}`),
      client,
    };

    const perm = await checkCommandPermissions(cmd, zedCtx);
    if (!perm.authorized) {
      return NextResponse.json({
        success: false,
        result: { success: false, message: perm.error || "Permission denied." },
      });
    }

    const result = await cmd.handler(zedCtx, args);
    logZedMutation({
      command: cmd,
      ctx: zedCtx,
      params: args,
      result,
      riskLevel: cmd.riskLevel,
      providerMode: "byok",
    }).catch(() => {});

    if (result.success && cmd.riskLevel !== "low") {
      await pushAxesNotification(client, storeId, {
        title: `Live Action: ${cmd.name}`,
        message: result.message,
        status: "completed",
      }).catch(() => {});
    }

    return NextResponse.json({ success: result.success, result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Live tool execution failed";
    return NextResponse.json(
      { success: false, result: { success: false, message } },
      { status: 500 }
    );
  }
}
