import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyAndConsumePairingCredential } from "@/lib/agent/devices/device-manager";
import { redactSecrets } from "@/lib/agent";

export const dynamic = "force-dynamic";

const VerifyPairSchema = z.object({
  rawCredential: z.string().min(10).max(256),
  deviceName: z.string().min(1).max(80),
  platform: z.enum(["windows", "macos", "linux", "unknown"]),
  publicKey: z.string().min(10).max(1024),
  clientVersion: z.string().max(32).optional(),
});

export async function POST(req: Request) {
  try {
    const rawBody = await req.json().catch(() => null);
    const parsed = VerifyPairSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
        },
        { status: 400 }
      );
    }

    // Use admin client to lookup pairing token and register device without requiring browser cookie session
    const client = createAdminClient();
    const session = await verifyAndConsumePairingCredential({
      client,
      rawCredential: parsed.data.rawCredential,
      deviceName: parsed.data.deviceName,
      platform: parsed.data.platform,
      publicKey: parsed.data.publicKey,
      clientVersion: parsed.data.clientVersion,
    });

    return NextResponse.json({
      success: true,
      session,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Pairing verification failed.";
    return NextResponse.json(
      { success: false, error: redactSecrets(message) },
      { status: 400 }
    );
  }
}
