"use client";

import React from "react";

export function AxesBuilderLoading({ label = "Loading Axes Builder runtime..." }: { label?: string }) {
  return (
    <div
      className="flex flex-col items-center justify-center min-h-[680px] rounded-xl border border-[#e4e2da] bg-[#f7f6f2] text-[#1a1917] p-8"
      role="status"
      aria-live="polite"
    >
      <div className="w-7 h-7 rounded-full border-2 border-[#1a1917] border-t-transparent animate-spin mb-3" />
      <p className="text-sm font-semibold tracking-tight">{label}</p>
      <p className="text-xs text-[#5c5952] mt-1">Initializing isolated visual editor workspace</p>
    </div>
  );
}
