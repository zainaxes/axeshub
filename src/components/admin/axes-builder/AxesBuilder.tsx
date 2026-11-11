"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { ExternalLink } from "lucide-react";
import { AxesBuilderErrorBoundary } from "./AxesBuilderErrorBoundary";
import { AxesBuilderLoading } from "./AxesBuilderLoading";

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

  return (
    <div className="flex flex-col w-full h-full min-h-[780px] space-y-3">
      {/* React-owned Admin Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-base font-semibold tracking-tight text-[#1a1917]">
              Axes Builder — {storeName}
            </h1>
            {isDirty && (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#fef3c7] border border-[#fde68a] px-2 py-0.5 text-[11px] font-medium text-[#92400e]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#d97706]" />
                Unsaved edits
              </span>
            )}
          </div>
          <p className="text-xs text-[#5c5952] mt-0.5">
            Visual storefront page editor with structured block layout, live catalog binding, and revision-safe publishing.
          </p>
        </div>

        {storeSlug && (
          <a
            href={`/s/${storeSlug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="h-8 inline-flex items-center gap-1.5 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-3 text-xs font-medium text-[#1a1917] hover:bg-[#efeee8] transition-colors"
          >
            <span>View storefront</span>
            <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
          </a>
        )}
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
    </div>
  );
}
