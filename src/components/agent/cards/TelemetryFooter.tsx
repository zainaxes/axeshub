"use client";

import React from "react";
import type { RunMetrics } from "@/lib/agent/types";

interface TelemetryFooterProps {
  metrics?: RunMetrics;
  compact?: boolean;
}

export function TelemetryFooter({ metrics, compact = false }: TelemetryFooterProps) {
  if (!metrics) return null;

  const cachePct = Math.round((metrics.cacheHitRatio || 0) * 100);
  const latencyDisplay =
    metrics.latencyMs >= 1000
      ? `${(metrics.latencyMs / 1000).toFixed(1)}s`
      : `${metrics.latencyMs}ms`;

  return (
    <div
      className={`mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-[#737373] tabular-nums select-none ${
        compact ? "pt-1" : "pt-1.5 border-t border-[#F0F0F0]"
      }`}
    >
      <span className="text-[#525252]">{metrics.modelId}</span>
      <span>
        {metrics.inputTokens.toLocaleString()} in / {metrics.outputTokens.toLocaleString()} out
      </span>
      {cachePct > 0 && (
        <span className="px-1.5 py-0.2 rounded bg-[#F5F5F5] border border-[#E5E5E5] text-[#171717]">
          {cachePct}% cached
        </span>
      )}
      {metrics.estimatedCostUsd > 0 && (
        <span>${metrics.estimatedCostUsd.toFixed(4)}</span>
      )}
      <span>{latencyDisplay}</span>
    </div>
  );
}
