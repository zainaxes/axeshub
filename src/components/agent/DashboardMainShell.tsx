"use client";

import React from "react";
import { usePathname } from "next/navigation";

export function DashboardMainShell({
  banner,
  children,
}: {
  banner?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname() || "";
  const isFullBleedWorkspace =
    pathname.startsWith("/dashboard/agent") ||
    pathname.startsWith("/dashboard/clair");

  if (isFullBleedWorkspace) {
    return (
      <main className="flex-1 overflow-hidden bg-white">
        {children}
      </main>
    );
  }

  return (
    <main className="flex-1 overflow-y-auto bg-[var(--bg-canvas)] pb-24 md:pb-4">
      {banner}
      <div className="min-h-full max-w-7xl mx-auto px-6 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-10 bg-white">
        {children}
      </div>
    </main>
  );
}
