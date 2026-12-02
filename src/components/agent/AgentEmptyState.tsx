"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, KeyRound } from "lucide-react";
import type { AgentRoleMode } from "@/lib/agent/types";
import { AxesMark } from "./icons/AxesMark";

interface AgentEmptyStateProps {
  roleMode: AgentRoleMode;
  storeName: string;
  currentRoute: string;
  hasAnyKeyConfigured: boolean;
  onSelectPrompt: (prompt: string) => void;
  compact?: boolean;
}

interface StarterCard {
  label: string;
  description: string;
  prompt: string;
}

function getContextualStarters(
  roleMode: AgentRoleMode,
  currentRoute: string
): StarterCard[] {
  if (roleMode === "FOUNDER_OWNER") {
    return [
      {
        label: "Executive Daily Briefing",
        description: "Stores, 24h GMV, unresolved errors & pending approvals",
        prompt: "/briefing",
      },
      {
        label: "Global COD Fraud Sweep",
        description: "Flag repeat cancel patterns across platform stores",
        prompt: "/cod-sweep",
      },
      {
        label: "Audit Priority Client Store",
        description: "Inspect catalog health, SEO/GEO coverage & error queue",
        prompt: "/store-audit",
      },
    ];
  }

  if (currentRoute.includes("/orders")) {
    return [
      {
        label: "Flag High-Risk COD Orders",
        description: "Detect incomplete addresses or repeat cancellation patterns",
        prompt: "/cod-risk",
      },
      {
        label: "Unfulfilled Dispatch Digest",
        description: "Summarize open orders awaiting fulfillment",
        prompt: "Summarize all unfulfilled orders prioritized by age and value.",
      },
      {
        label: "Today Store Digest",
        description: "Zero-token snapshot of revenue, orders & low stock",
        prompt: "/digest",
      },
    ];
  }

  if (currentRoute.includes("/products") || currentRoute.includes("/categories")) {
    return [
      {
        label: "Low & Out-of-Stock Sweep",
        description: "Identify products below safety threshold right now",
        prompt: "/low-stock",
      },
      {
        label: "SEO & GEO Metadata Audit",
        description: "Check missing meta titles, descriptions & structured data",
        prompt: "Audit SEO metadata across my top products and propose concise improvements.",
      },
      {
        label: "Top Revenue Performers",
        description: "Rank top-selling SKUs over the last 30 days",
        prompt: "/top-products",
      },
    ];
  }

  return [
    {
      label: "Daily Store Digest",
      description: "Live sales, open orders & inventory alerts",
      prompt: "/digest",
    },
    {
      label: "COD Risk & Order Audit",
      description: "Spot suspicious COD orders before dispatching",
      prompt: "/cod-risk",
    },
    {
      label: "Low-Stock & Top SKUs",
      description: "Restock alerts paired with 30-day revenue leaders",
      prompt: "Check low stock items and summarize top-performing products this month.",
    },
  ];
}

export function AgentEmptyState({
  roleMode,
  storeName,
  currentRoute,
  hasAnyKeyConfigured,
  onSelectPrompt,
  compact = false,
}: AgentEmptyStateProps) {
  const starters = getContextualStarters(roleMode, currentRoute);

  return (
    <div
      className={`flex-1 flex flex-col justify-center ${
        compact ? "px-4 py-6" : "px-6 py-10 max-w-2xl mx-auto w-full"
      }`}
    >
      <div className="space-y-2 mb-5">
        <div className="w-8 h-8 rounded-md border border-[#E5E5E5] bg-[#FAFAFA] flex items-center justify-center text-[#000000]">
          <AxesMark className="w-4 h-4" />
        </div>
        <h2 className="text-sm font-semibold text-[#000000] tracking-tight">
          {roleMode === "FOUNDER_OWNER"
            ? "Axes Founder Executive Console"
            : `Axes Agent · ${storeName}`}
        </h2>
        <p className="text-xs text-[#737373] leading-relaxed">
          {roleMode === "FOUNDER_OWNER"
            ? "Autonomous cross-store operations, error triage, COD fraud sweeps, and Sovereign Vault execution."
            : "Type / for instant zero-token commands, @ to attach products or orders, or ask any store operation."}
        </p>
      </div>

      {!hasAnyKeyConfigured && (
        <div className="mb-4 p-3 rounded-md border border-[#E5E5E5] bg-[#FAFAFA] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <KeyRound className="w-4 h-4 text-[#171717] shrink-0 stroke-[1.5]" />
            <div className="text-xs text-[#525252]">
              <span className="font-medium text-[#171717]">BYOK key required for AI reasoning.</span>{" "}
              Slash commands like <code className="font-mono">/digest</code> work free immediately.
            </div>
          </div>
          <Link
            href="/dashboard/settings/ai"
            className="h-7 px-2.5 rounded bg-[#000000] text-white text-[11px] font-medium shrink-0 flex items-center"
          >
            Connect Key
          </Link>
        </div>
      )}

      <div className={`grid gap-2 ${compact ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-3"}`}>
        {starters.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => onSelectPrompt(card.prompt)}
            className="group text-left p-3 rounded-md border border-[#E5E5E5] bg-white hover:bg-[#FAFAFA] hover:border-[#D4D4D4] transition-colors cursor-pointer flex flex-col justify-between gap-2"
          >
            <div>
              <div className="text-xs font-semibold text-[#171717] flex items-center justify-between gap-1">
                <span>{card.label}</span>
                <ArrowRight className="w-3 h-3 text-[#A3A3A3] group-hover:text-[#000000] shrink-0 stroke-[1.5]" />
              </div>
              <p className="text-[11px] text-[#737373] mt-1 leading-snug">
                {card.description}
              </p>
            </div>
            <span className="text-[10px] font-mono text-[#737373]">{card.prompt}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
