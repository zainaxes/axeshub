"use client";

import { AlertTriangle } from "lucide-react";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] px-4">
      <div className="rounded-xl border border-[#b98390] bg-[#dfc5cc] p-8 text-center max-w-md space-y-4">
        <div className="w-11 h-11 rounded-lg bg-[#fee2e2] border border-[#b98390] flex items-center justify-center mx-auto">
          <AlertTriangle className="w-5 h-5 text-[#7f1d1d] stroke-[1.5]" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-base font-medium text-[#7f1d1d]">
            Unable to load workspace view
          </h2>
          <p className="text-xs text-[#7f1d1d] leading-relaxed">
            {error.message || "An unexpected error occurred while loading this page."}
          </p>
        </div>
        <button
          onClick={reset}
          className="h-9 rounded-lg bg-[#1e3f20] px-4 text-xs font-medium text-[#e1dde7] hover:bg-[#142c16] transition-colors cursor-pointer"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
