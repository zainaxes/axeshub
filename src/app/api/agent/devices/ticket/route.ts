import { NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { getScopedClient } from "@/lib/current-store";
import { issueWebSocketTicket } from "@/lib/agent/devices/device-manager";
import { redactSecrets } from "@/lib/agent";

export const dynamic = "force-dynamic";

const TicketSchema = z.object({
  deviceId: z.string().uuid(),
});

function hashSecret(secret: string): string {
  return crypto.createHash("sha256").update(`axeshub::device::${secret}`).digest("hex");
}

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return NextResponse.json({ success: false, error: "Missing authorization token." }, { status: 401 });
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = TicketSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: "Invalid payload. Expected { deviceId }." }, { status: 400 });
    }

    const client = await getScopedClient(false);
    const tokenHash = hashSecret(token);

    // Verify session
    const { data: session, error: sessErr } = await client
      .from("agent_device_sessions")
      .select("id, device_id, user_id, store_id, expires_at, is_active")
      .eq("device_id", parsed.data.deviceId)
      .eq("session_token_hash", tokenHash)
      .eq("is_active", true)
      .gt("expires_at", new Date().toISOString())
      .single();

    if (sessErr || !session) {
      return NextResponse.json({ success: false, error: "Invalid or expired device session." }, { status: 401 });
    }

    const ticketRes = await issueWebSocketTicket({
      client,
      deviceId: session.device_id,
      userId: session.user_id,
      storeId: session.store_id,
    });

    return NextResponse.json({
      success: true,
      ticket: ticketRes.ticket,
      expiresAt: ticketRes.expiresAt,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to issue ticket.";
    return NextResponse.json({ success: false, error: redactSecrets(message) }, { status: 400 });
  }
}
