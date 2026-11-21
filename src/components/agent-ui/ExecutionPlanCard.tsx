"use client";

import React, { useState } from "react";
import { CheckCircle2, AlertTriangle, ShieldAlert, Check, X, ArrowRight } from "lucide-react";

export interface PlanStep {
  id: string;
  label: string;
  entityType: "order" | "product" | "inventory" | "customer" | "shipment";
  entityId: string;
  details?: string;
}

export interface ExecutionPlan {
  title: string;
  description: string;
  riskLevel: "low" | "medium" | "high" | "critical";
  steps: PlanStep[];
}

interface ExecutionPlanCardProps {
  plan: ExecutionPlan;
  onApprove: (selectedStepIds: string[]) => void;
  onCancel: () => void;
  isExecuting?: boolean;
}

export function ExecutionPlanCard({
  plan,
  onApprove,
  onCancel,
  isExecuting = false,
}: ExecutionPlanCardProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    new Set(plan.steps.map((s) => s.id))
  );

  const toggleStep = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedIds(next);
  };

  const isRiskHigh = plan.riskLevel === "high" || plan.riskLevel === "critical";

  return (
    <div className="w-full my-4 rounded-2xl border border-amber-500/30 bg-neutral-900/90 p-5 shadow-2xl backdrop-blur-md">
      {/* Header Badge */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          {isRiskHigh ? (
            <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-blue-400 shrink-0" />
          )}
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">
            Human-in-the-Loop Confirmation
          </span>
        </div>
        <span
          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
            plan.riskLevel === "critical"
              ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
              : plan.riskLevel === "high"
              ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
              : "bg-blue-500/20 text-blue-300 border border-blue-500/30"
          }`}
        >
          {plan.riskLevel} Risk
        </span>
      </div>

      <h4 className="text-base font-bold text-white mb-1">{plan.title}</h4>
      <p className="text-xs text-neutral-300 mb-4 leading-relaxed">{plan.description}</p>

      {/* Step Checklist */}
      <div className="space-y-2 mb-5">
        {plan.steps.map((step, idx) => {
          const isChecked = selectedIds.has(step.id);
          return (
            <div
              key={step.id}
              onClick={() => toggleStep(step.id)}
              className={`flex items-start gap-3 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                isChecked
                  ? "bg-neutral-800/80 border-neutral-700 text-white"
                  : "bg-neutral-900/40 border-neutral-800 text-neutral-500 line-through"
              }`}
            >
              <div
                className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                  isChecked
                    ? "bg-emerald-500 border-emerald-400 text-black"
                    : "border-neutral-600 bg-neutral-800"
                }`}
              >
                {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-neutral-400">#{idx + 1}</span>
                  <span className="font-medium truncate">{step.label}</span>
                </div>
                {step.details && (
                  <p className="text-[11px] text-neutral-400 mt-0.5">{step.details}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-end gap-3 pt-2 border-t border-neutral-800">
        <button
          type="button"
          onClick={onCancel}
          disabled={isExecuting}
          className="px-4 py-2 rounded-xl text-xs font-medium text-neutral-300 hover:bg-neutral-800 hover:text-white transition-colors"
        >
          Cancel
        </button>

        <button
          type="button"
          onClick={() => onApprove(Array.from(selectedIds))}
          disabled={isExecuting || selectedIds.size === 0}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-500 text-black hover:bg-emerald-400 active:scale-95 transition-all disabled:opacity-50 disabled:pointer-events-none shadow-lg shadow-emerald-500/20"
        >
          {isExecuting ? (
            <span>Executing Plan...</span>
          ) : (
            <>
              <span>Approve Plan ({selectedIds.size})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
