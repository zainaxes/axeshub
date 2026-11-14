import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import { createServerAgentRuntime, redactSecrets } from "@/lib/agent";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { storeId, client } = await getStoreAndClient();
    const { searchParams } = new URL(req.url);
    const days = Math.min(90, Math.max(1, Number(searchParams.get("days") || 30)));

    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);

    const periodStart = new Date(Date.now() - days * 86_400_000).toISOString();
    const { repository } = createServerAgentRuntime({ client });

    const daily = await repository.getStoreDailyUsageCost(storeId, startOfToday.toISOString());

    const { data: ledgerRows, error } = await client
      .from("agent_usage_ledger")
      .select(
        "id, run_id, provider_id, model_id, input_tokens, cached_input_tokens, cache_write_tokens, output_tokens, reasoning_tokens, total_tokens, estimated_cost_usd, latency_ms, usage_source, created_at"
      )
      .eq("store_id", storeId)
      .gte("created_at", periodStart)
      .order("created_at", { ascending: false })
      .limit(100);

    const rows = !error && Array.isArray(ledgerRows) ? ledgerRows : [];
    let periodTotalTokens = 0;
    let periodCachedTokens = 0;
    let periodCostUsd = 0;

    for (const r of rows) {
      periodTotalTokens += Number(r.total_tokens || 0);
      periodCachedTokens += Number(r.cached_input_tokens || 0);
      periodCostUsd += Number(r.estimated_cost_usd || 0);
    }

    return NextResponse.json({
      success: true,
      daily,
      period: {
        days,
        totalTokens: periodTotalTokens,
        cachedInputTokens: periodCachedTokens,
        estimatedCostUsd: Number(periodCostUsd.toFixed(6)),
        requestCount: rows.length,
      },
      entries: rows,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load agent usage ledger";
    const status = message.toLowerCase().includes("no store associated") ? 401 : 500;
    return NextResponse.json({ success: false, error: redactSecrets(message) }, { status });
  }
}
