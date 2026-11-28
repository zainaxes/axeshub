"use client";

import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="min-h-screen bg-white text-black flex items-center justify-center p-6">
      <div className="max-w-md w-full border border-[#E5E5E5] bg-white p-8 space-y-4">
        <p className="text-xs font-mono uppercase tracking-wider text-[#737373]">Application Error</p>
        <h1 className="text-xl font-semibold tracking-tight text-black">
          Something went wrong
        </h1>
        <p className="text-sm text-[#737373] leading-relaxed">
          An unexpected error occurred while rendering this view. You can retry or return to the dashboard.
        </p>
        {error?.digest ? (
          <p className="text-[11px] font-mono text-[#737373]">Reference: {error.digest}</p>
        ) : null}
        <div className="pt-2 flex items-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="h-9 px-4 inline-flex items-center justify-center bg-black text-white text-xs font-medium hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            Try again
          </button>
          <Link
            href="/dashboard"
            className="h-9 px-4 inline-flex items-center justify-center border border-[#E5E5E5] text-black text-xs font-medium hover:bg-[#FAFAFA] transition-colors"
          >
            Dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
