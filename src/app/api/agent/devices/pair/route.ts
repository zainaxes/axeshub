import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import { generatePairingCredential } from "@/lib/agent/devices/device-manager";
import { redactSecrets } from "@/lib/agent";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const { storeId, client, userId } = await getStoreAndClient();
    const pairing = await generatePairingCredential({
      client,
      userId,
      storeId,
    });

    return NextResponse.json({
      success: true,
      pairing,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to generate pairing credential.";
    return NextResponse.json(
      { success: false, error: redactSecrets(message) },
      { status: 500 }
    );
  }
}
