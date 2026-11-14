import { NextResponse } from "next/server";
import { getScopedClient } from "@/lib/current-store";
import { validateAndConsumeWebSocketTicket } from "@/lib/agent/devices/device-manager";
import {
  registerCompanionConnection,
  unregisterCompanionConnection,
  type CompanionConnectionHandle,
  type CompanionTaskMessage,
  type CompanionResponseMessage,
} from "@/lib/agent/execution/local-transport";
import { redactSecrets } from "@/lib/agent";

export const dynamic = "force-dynamic";

// Active subscriber pools per device
const subscribersByDevice = new Map<string, Set<(res: CompanionResponseMessage) => void>>();

/**
 * GET /api/agent/devices/gateway?ticket=axh_wst_...
 * Streaming SSE connection for the companion. The server pushes tasks down this stream.
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const ticket = searchParams.get("ticket") || "";

    const client = await getScopedClient(false);
    const val = await validateAndConsumeWebSocketTicket({ client, ticket });

    if (!val.valid || !val.device) {
      return new NextResponse(
        JSON.stringify({ error: val.error || "Authentication failed." }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    const device = val.device;
    let subscribers = subscribersByDevice.get(device.id);
    if (!subscribers) {
      subscribers = new Set();
      subscribersByDevice.set(device.id, subscribers);
    }

    const encoder = new TextEncoder();
    let streamClosed = false;

    const stream = new ReadableStream({
      start(controller) {
        // Send initial connect acknowledgement
        const ack = JSON.stringify({
          type: "connected",
          deviceId: device.id,
          storeId: device.storeId,
          timestamp: new Date().toISOString(),
        });
        controller.enqueue(encoder.encode(`data: ${ack}\n\n`));

        // Register handle in control plane
        const handle: CompanionConnectionHandle = {
          deviceId: device.id,
          storeId: device.storeId,
          userId: device.userId,
          connectedAt: new Date().toISOString(),
          send: (msg: CompanionTaskMessage) => {
            if (!streamClosed) {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify(msg)}\n\n`));
            }
          },
          close: () => {
            if (!streamClosed) {
              streamClosed = true;
              try {
                controller.close();
              } catch {}
            }
          },
          subscribe: (handler) => {
            subscribers!.add(handler);
            return () => {
              subscribers!.delete(handler);
            };
          },
        };

        registerCompanionConnection(handle);
      },
      cancel() {
        streamClosed = true;
        unregisterCompanionConnection(device.id);
        subscribersByDevice.delete(device.id);
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gateway error";
    return new NextResponse(
      JSON.stringify({ error: redactSecrets(message) }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}

/**
 * POST /api/agent/devices/gateway
 * The companion posts tool execution results or progress updates back to the control plane.
 */
export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("authorization") || "";
    const deviceId = req.headers.get("x-device-id") || "";
    const body = (await req.json().catch(() => null)) as CompanionResponseMessage | null;

    if (!body || !body.id) {
      return NextResponse.json({ success: false, error: "Invalid payload." }, { status: 400 });
    }

    if (!deviceId) {
      return NextResponse.json({ success: false, error: "Missing x-device-id header." }, { status: 401 });
    }

    const subscribers = subscribersByDevice.get(deviceId);
    if (subscribers && subscribers.size > 0) {
      for (const sub of Array.from(subscribers)) {
        try {
          sub(body);
        } catch {}
      }
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Relay error";
    return NextResponse.json({ success: false, error: redactSecrets(message) }, { status: 500 });
  }
}
