import { NextResponse } from "next/server";
import { loadMobileRemoteConfig } from "@/lib/mobile/remote-config";

export const dynamic = "force-dynamic";

export async function GET() {
  const config = await loadMobileRemoteConfig();
  return NextResponse.json(config, {
    headers: {
      "Cache-Control": "public, max-age=30, stale-while-revalidate=60",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
