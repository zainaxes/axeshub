import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-white text-black flex items-center justify-center p-6">
      <div className="max-w-md w-full border border-[#E5E5E5] bg-white p-8 space-y-4">
        <p className="text-xs font-mono uppercase tracking-wider text-[#737373]">404 — Not Found</p>
        <h1 className="text-xl font-semibold tracking-tight text-black">
          This page could not be found
        </h1>
        <p className="text-sm text-[#737373] leading-relaxed">
          The route you requested does not exist or may have been moved.
        </p>
        <div className="pt-2 flex items-center gap-3">
          <Link
            href="/"
            className="h-9 px-4 inline-flex items-center justify-center bg-black text-white text-xs font-medium hover:bg-neutral-800 transition-colors"
          >
            Go to home
          </Link>
          <Link
            href="/dashboard"
            className="h-9 px-4 inline-flex items-center justify-center border border-[#E5E5E5] text-black text-xs font-medium hover:bg-[#FAFAFA] transition-colors"
          >
            Open dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
