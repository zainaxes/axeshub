import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import {
  createServerAgentRuntime,
  detectStoreBusinessProfile,
  redactSecrets,
} from "@/lib/agent";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { storeId, client } = await getStoreAndClient();
    const { repository } = createServerAgentRuntime({ client });

    let profile = await repository.getStoreProfile(storeId);
    if (!profile) {
      profile = await detectStoreBusinessProfile({ client, storeId });
      await repository.saveStoreProfile(profile);
    }

    return NextResponse.json({ success: true, profile });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load store profile";
    const status =
      message.toLowerCase().includes("no store") || message.toLowerCase().includes("unauthorized")
        ? 401
        : 500;
    return NextResponse.json({ success: false, error: redactSecrets(message) }, { status });
  }
}

export async function POST() {
  try {
    const { storeId, client } = await getStoreAndClient();
    const { repository } = createServerAgentRuntime({ client });

    const profile = await detectStoreBusinessProfile({ client, storeId });
    await repository.saveStoreProfile(profile);

    return NextResponse.json({ success: true, profile, refreshed: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to refresh store profile";
    const status =
      message.toLowerCase().includes("no store") || message.toLowerCase().includes("unauthorized")
        ? 401
        : 500;
    return NextResponse.json({ success: false, error: redactSecrets(message) }, { status });
  }
}
