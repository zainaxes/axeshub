"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { ExternalLink, Sparkles, Bot } from "lucide-react";
import { AxesBuilderErrorBoundary } from "./AxesBuilderErrorBoundary";
import { AxesBuilderLoading } from "./AxesBuilderLoading";
import { SidekickDrawer } from "@/components/agent-ui/SidekickDrawer";

const AxesBuilderMount = dynamic(
  () => import("./AxesBuilderMount").then((m) => m.AxesBuilderMount),
  {
    ssr: false,
    loading: () => <AxesBuilderLoading />,
  }
);

export interface AxesBuilderProps {
  storeName: string;
  storeSlug: string;
  initialSlug?: string;
}

export function AxesBuilder({
  storeName,
  storeSlug,
  initialSlug = "home",
}: AxesBuilderProps) {
  const [isDirty, setIsDirty] = useState(false);
  const [isAgentOpen, setIsAgentOpen] = useState(false);

  return (
    <div className="flex flex-col w-full h-full min-h-[780px] space-y-3 bg-white">
      {/* React-owned Admin Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-3 border-b border-[#E5E5E5] pb-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-base font-semibold tracking-tight text-[#000000]">
              Axes Builder — {storeName}
            </h1>
            {isDirty && (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#F5F5F5] border border-[#E5E5E5] px-2 py-0.5 text-[11px] font-medium text-black">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                Unsaved edits
              </span>
            )}
          </div>
          <p className="text-xs text-[#737373] mt-0.5">
            Visual storefront page editor with structured block layout, live catalog binding, and 3D WebGL scenes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Axes Agent (3D Builder Mode) Trigger */}
          <button
            type="button"
            onClick={() => setIsAgentOpen((v) => !v)}
            className={`h-8 inline-flex items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-all cursor-pointer ${
              isAgentOpen
                ? "bg-black text-white border-black shadow-sm"
                : "border-[#E5E5E5] bg-white text-black hover:bg-[#F5F5F5] hover:border-black"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
            <span>Axes Agent</span>
            <span className="px-1.5 py-0.2 rounded text-[10px] font-bold uppercase bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
              3D
            </span>
          </button>

          {storeSlug && (
            <a
              href={`/s/${storeSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 text-xs font-medium text-[#000000] hover:bg-[#F5F5F5] hover:border-black transition-colors"
            >
              <span>View storefront</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#737373]" strokeWidth={1.5} />
            </a>
          )}
        </div>
      </div>

      {/* Isolated Runtime Container */}
      <div className="flex-1 px-2 pb-2">
        <AxesBuilderErrorBoundary>
          <AxesBuilderMount
            initialSlug={initialSlug}
            onDirtyChange={setIsDirty}
          />
        </AxesBuilderErrorBoundary>
      </div>

      {/* Floating Quick-Access Trigger (Always visible in Page Builder) */}
      <button
        type="button"
        onClick={() => setIsAgentOpen((v) => !v)}
        className="fixed bottom-6 right-6 z-30 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-black text-white text-xs font-semibold shadow-2xl border border-white/20 hover:scale-105 active:scale-95 transition-all cursor-pointer"
        title="Open Axes Agent 3D Copilot"
      >
        <Sparkles className="w-4 h-4 text-emerald-400" />
        <span>Axes Agent (3D)</span>
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
      </button>

      {/* Unified Persistent Dual-Mode Drawer (Axes Agent) */}
      <SidekickDrawer
        storeName={storeName}
        storeSlug={storeSlug}
        initialMode="builder"
        isOpen={isAgentOpen}
        onOpenChange={setIsAgentOpen}
      />
    </div>
  );
}
