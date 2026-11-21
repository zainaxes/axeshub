"use client";

import React from "react";
import { StorefrontHeader, type StorefrontNavPage } from "./StorefrontHeader";
import { StorefrontFooter } from "./StorefrontFooter";

interface StorefrontShellProps {
  storeName: string;
  storeSlug: string;
  pages?: StorefrontNavPage[];
  activePath?: string;
  children: React.ReactNode;
}

export function StorefrontShell({
  storeName,
  storeSlug,
  pages = [],
  activePath = "",
  children,
}: StorefrontShellProps) {
  return (
    <div className="min-h-screen bg-[#09090c] text-zinc-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-black">
      <StorefrontHeader
        storeName={storeName}
        storeSlug={storeSlug}
        pages={pages}
        activePath={activePath}
      />
      <main className="flex-1 w-full">{children}</main>
      <StorefrontFooter
        storeName={storeName}
        storeSlug={storeSlug}
        pages={pages}
      />
    </div>
  );
}
