import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import {
  listStoreDevices,
  revokeDevice,
  revokeAllStoreDevices,
} from "@/lib/agent/devices/device-manager";
import { redactSecrets } from "@/lib/agent";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { storeId, client } = await getStoreAndClient();
    const devices = await listStoreDevices(client, storeId);
    return NextResponse.json({ success: true, devices });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to list devices";
    return NextResponse.json({ success: false, error: redactSecrets(message) }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { storeId, client } = await getStoreAndClient();
    const body = await req.json().catch(() => ({}));

    if (body.action === "revoke_all") {
      await revokeAllStoreDevices(client, storeId);
      return NextResponse.json({ success: true, message: "All devices revoked successfully." });
    }

    const deviceId = String(body.deviceId || "").trim();
    if (!deviceId) {
      return NextResponse.json({ success: false, error: "deviceId is required." }, { status: 400 });
    }

    const ok = await revokeDevice(client, storeId, deviceId);
    if (!ok) {
      return NextResponse.json({ success: false, error: "Device could not be revoked." }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: "Device revoked successfully." });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to revoke device";
    return NextResponse.json({ success: false, error: redactSecrets(message) }, { status: 400 });
  }
}
