import { NextRequest, NextResponse } from "next/server";
import {
  listAxesQueueItems,
  enqueueAxesMessage,
  updateAxesQueueItem,
  deleteAxesQueueItem,
  reorderAxesQueueItems,
  clearAxesQueue,
} from "@/lib/axes-agent/store-sync";
import { AxesAgentQueueReorderItem } from "@/lib/axes-agent/types";

export const runtime = "nodejs";

/**
 * GET /api/axes-agent/queue?storeId=...&conversationId=...
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const storeId = searchParams.get("storeId");
    const conversationId = searchParams.get("conversationId");

    if (!storeId || !conversationId) {
      return NextResponse.json(
        { error: "storeId and conversationId are required" },
        { status: 400 }
      );
    }

    const items = await listAxesQueueItems(storeId, conversationId);
    return NextResponse.json({ items });
  } catch (error: any) {
    console.error("Failed to list queue items:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to list queue" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/axes-agent/queue
 * Body actions:
 *  - { action: "enqueue", storeId, conversationId, text, attachments }
 *  - { action: "edit", storeId, conversationId, id, text }
 *  - { action: "delete", storeId, conversationId, id }
 *  - { action: "reorder", storeId, conversationId, updates: AxesAgentQueueReorderItem[] }
 *  - { action: "clear_all", storeId, conversationId }
 *  - { action: "update_status", storeId, conversationId, id, status }
 *  - { action: "next", storeId, conversationId }
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, storeId, conversationId } = body;

    if (!storeId || !conversationId) {
      return NextResponse.json(
        { error: "storeId and conversationId are required" },
        { status: 400 }
      );
    }

    if (action === "enqueue") {
      const { text, attachments } = body;
      if (!text || typeof text !== "string") {
        return NextResponse.json(
          { error: "text is required to enqueue" },
          { status: 400 }
        );
      }
      const item = await enqueueAxesMessage(storeId, conversationId, text, attachments);
      return NextResponse.json({ success: true, item });
    }

    if (action === "edit") {
      const { id, text } = body;
      if (!id || !text) {
        return NextResponse.json(
          { error: "id and text are required for edit" },
          { status: 400 }
        );
      }
      const item = await updateAxesQueueItem(storeId, conversationId, id, { text });
      return NextResponse.json({ success: true, item });
    }

    if (action === "delete") {
      const { id } = body;
      if (!id) {
        return NextResponse.json(
          { error: "id is required for delete" },
          { status: 400 }
        );
      }
      await deleteAxesQueueItem(storeId, conversationId, id);
      return NextResponse.json({ success: true });
    }

    if (action === "reorder") {
      const { updates } = body as { updates: AxesAgentQueueReorderItem[] };
      if (!updates || !Array.isArray(updates)) {
        return NextResponse.json(
          { error: "updates array is required for reorder" },
          { status: 400 }
        );
      }
      await reorderAxesQueueItems(storeId, conversationId, updates);
      return NextResponse.json({ success: true });
    }

    if (action === "clear_all") {
      await clearAxesQueue(storeId, conversationId);
      return NextResponse.json({ success: true });
    }

    if (action === "update_status") {
      const { id, status } = body;
      if (!id || !status) {
        return NextResponse.json(
          { error: "id and status are required for update_status" },
          { status: 400 }
        );
      }
      const item = await updateAxesQueueItem(storeId, conversationId, id, { status });
      return NextResponse.json({ success: true, item });
    }

    if (action === "next") {
      const items = await listAxesQueueItems(storeId, conversationId);
      const pendingItems = items.filter((i) => i.status === "waiting");
      const nextItem = pendingItems.length > 0 ? pendingItems[0] : null;
      return NextResponse.json({ item: nextItem });
    }

    return NextResponse.json(
      { error: `Unknown action "${action}"` },
      { status: 400 }
    );
  } catch (error: any) {
    console.error("Queue route POST failed:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to process queue operation" },
      { status: 500 }
    );
  }
}
