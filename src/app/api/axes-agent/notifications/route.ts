import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import {
  listAxesNotifications,
  markAxesNotificationsRead,
} from "@/lib/axes-agent/store-sync";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { storeId, client } = await getStoreAndClient();
    const notifications = await listAxesNotifications(client, storeId);
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return NextResponse.json({ success: true, notifications, unreadCount });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load notifications";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const { storeId, client } = await getStoreAndClient();
    const body = await req.json().catch(() => ({}));
    await markAxesNotificationsRead(client, storeId, body.ids);
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to mark read";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
