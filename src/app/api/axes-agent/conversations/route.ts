import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import {
  clearAllAxesConversations,
  createAxesConversation,
  listAxesConversations,
} from "@/lib/axes-agent/store-sync";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { storeId, client } = await getStoreAndClient();
    const conversations = await listAxesConversations(client, storeId);
    return NextResponse.json({ success: true, conversations });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load conversations";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { storeId, client, ctx } = await getStoreAndClient();
    const body = await req.json().catch(() => ({}));
    const conversation = await createAxesConversation(client, storeId, ctx.userId, {
      title: body.title,
      mode: body.mode,
      modelId: body.modelId,
      reasoningLevel: body.reasoningLevel,
      contextScope: body.contextScope,
    });
    return NextResponse.json({ success: true, conversation });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create conversation";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const { storeId, client } = await getStoreAndClient();
    await clearAllAxesConversations(client, storeId);
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to clear conversations";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
