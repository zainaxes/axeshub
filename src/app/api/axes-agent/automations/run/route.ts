import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import { runAxesAgent } from "@/lib/axes-agent/agent-engine";
import {
  listAxesAutomations,
  pushAxesNotification,
  updateAxesAutomation,
} from "@/lib/axes-agent/store-sync";
import type { ZedExecutionContext } from "@/lib/zed/types";

export const maxDuration = 120;
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const { storeId, client, ctx } = await getStoreAndClient();
    const body = await req.json();
    const automationId = String(body.id || "").trim();
    if (!automationId) {
      return NextResponse.json({ success: false, error: "Automation ID required." }, { status: 400 });
    }

    const automations = await listAxesAutomations(client, storeId);
    const target = automations.find((a) => a.id === automationId);
    if (!target) {
      return NextResponse.json({ success: false, error: "Automation not found." }, { status: 404 });
    }

    const zedCtx: ZedExecutionContext = {
      storeId,
      storeName: ctx.storeName,
      storeSlug: ctx.storeSlug,
      userId: ctx.userId,
      userEmail: ctx.userEmail,
      isSuperAdmin: ctx.isSuperAdmin,
      conversationId: `auto_${automationId}`,
      client,
    };

    const result = await runAxesAgent({
      ctx: zedCtx,
      prompt: target.prompt,
      history: [],
      mode: target.mode || "turbo",
    });

    await updateAxesAutomation(client, storeId, automationId, {
      lastRunAt: new Date().toISOString(),
      lastStatus: result.status === "error" ? "error" : "completed",
      lastSummary: result.reply.slice(0, 300),
    });

    await pushAxesNotification(client, storeId, {
      title: `Automation: ${target.name}`,
      message: result.reply.slice(0, 180),
      status: result.status === "error" ? "error" : "completed",
    }).catch(() => {});

    return NextResponse.json({
      success: result.status !== "error",
      reply: result.reply,
      steps: result.steps,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to run automation";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
