"use client";

import React, { useState } from "react";
import { Check, ChevronDown, ChevronRight, AlertCircle, Loader2 } from "lucide-react";
import type { UiStepItem } from "../client-types";

interface ExecutionTraceProps {
  steps: UiStepItem[];
  isRunning?: boolean;
}

export function ExecutionTrace({ steps, isRunning = false }: ExecutionTraceProps) {
  const [expanded, setExpanded] = useState(false);

  if (!steps || steps.length === 0) return null;

  const totalDurationMs = steps.reduce((sum, s) => sum + (s.durationMs || 0), 0);
  const doneCount = steps.filter((s) => s.state === "done").length;
  const errCount = steps.filter((s) => s.state === "error").length;
  const activeStep = steps.find((s) => s.state === "running");

  return (
    <div className="mb-2 rounded-md border border-[#E5E5E5] bg-[#FAFAFA] text-[#171717] overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-left hover:bg-[#F5F5F5] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          {isRunning || activeStep ? (
            <Loader2 className="w-3.5 h-3.5 text-[#171717] animate-spin shrink-0" />
          ) : errCount > 0 ? (
            <AlertCircle className="w-3.5 h-3.5 text-[#EF4444] shrink-0" />
          ) : (
            <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
          )}
          <span className="text-[11px] font-medium truncate text-[#171717]">
            {activeStep
              ? activeStep.label
              : `Executed ${doneCount} step${doneCount === 1 ? "" : "s"}${
                  errCount > 0 ? ` (${errCount} issue${errCount === 1 ? "" : "s"})` : ""
                }`}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0 text-[11px] font-mono text-[#737373] tabular-nums">
          {totalDurationMs > 0 && <span>{totalDurationMs}ms</span>}
          {expanded ? (
            <ChevronDown className="w-3.5 h-3.5 stroke-[1.5]" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 stroke-[1.5]" />
          )}
        </div>
      </button>

      {expanded && (
        <div className="px-2.5 py-2 border-t border-[#E5E5E5] bg-white space-y-1.5">
          {steps.map((step) => (
            <div
              key={step.id}
              className="flex items-center justify-between gap-2 text-xs text-[#525252]"
            >
              <div className="flex items-center gap-2 min-w-0">
                {step.state === "running" ? (
                  <Loader2 className="w-3 h-3 text-[#171717] animate-spin shrink-0" />
                ) : step.state === "error" ? (
                  <AlertCircle className="w-3 h-3 text-[#EF4444] shrink-0" />
                ) : (
                  <Check className="w-3 h-3 text-[#10B981] shrink-0" />
                )}
                <span className="truncate">{step.label}</span>
              </div>
              {typeof step.durationMs === "number" && (
                <span className="text-[11px] font-mono text-[#737373] tabular-nums shrink-0">
                  {step.durationMs}ms
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
