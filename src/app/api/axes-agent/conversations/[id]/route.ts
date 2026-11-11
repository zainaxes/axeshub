import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import {
  deleteAxesConversation,
  getAxesConversationWithMessages,
} from "@/lib/axes-agent/store-sync";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { storeId, client } = await getStoreAndClient();
    const { id } = await context.params;
    const conversation = await getAxesConversationWithMessages(client, storeId, id);
    if (!conversation) {
      return NextResponse.json({ success: false, error: "Conversation not found." }, { status: 404 });
    }
    return NextResponse.json({ success: true, conversation });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load conversation";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { storeId, client } = await getStoreAndClient();
    const { id } = await context.params;
    await deleteAxesConversation(client, storeId, id);
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete conversation";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
