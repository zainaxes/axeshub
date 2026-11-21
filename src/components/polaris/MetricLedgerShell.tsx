import React from "react";
import { PageShell } from "../ui/page-shell";

export interface MetricItem {
  label: string;
  value: string | number;
  change?: string;
  positive?: boolean;
}

interface MetricLedgerShellProps {
  title: string;
  primaryAction?: React.ReactNode;
  secondaryActions?: React.ReactNode;
  metrics: MetricItem[];
  children: React.ReactNode;
}

export function MetricLedgerShell({
  title,
  primaryAction,
  secondaryActions,
  metrics,
  children,
}: MetricLedgerShellProps) {
  return (
    <PageShell
      title={title}
      primaryAction={primaryAction}
      secondaryActions={secondaryActions}
      maxWidth="default"
    >
      {/* Unified Metric Summary Strip (Flat hairline strip) */}
      <div className="bg-white border border-[#E5E5E5] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E5E5]">
        {metrics.map((metric, idx) => (
          <div key={idx} className="p-4 sm:p-5 space-y-1 hover:bg-[#FAFAFA] transition-colors">
            <p className="text-[12px] font-medium text-[#737373]">
              {metric.label}
            </p>
            <div className="flex items-baseline gap-2">
              <span className="text-[20px] font-semibold text-black tabular-nums tracking-tight">
                {metric.value}
              </span>
              {metric.change && (
                <span
                  className="text-[12px] font-mono text-[#737373] tabular-nums"
                >
                  {metric.change}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Main Ledger / Chronological Flow */}
      <div className="space-y-4">{children}</div>
    </PageShell>
  );
}
