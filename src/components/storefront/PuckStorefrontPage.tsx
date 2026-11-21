"use client";

import React from "react";
import { Render, type Data } from "@measured/puck";
import { puckStoreConfig, type PuckComponents } from "@/components/puck/puck-store-config";
import { StorefrontShell } from "./StorefrontShell";
import type { StorefrontNavPage } from "./StorefrontHeader";

interface PuckStorefrontPageProps {
  storeName: string;
  storeSlug: string;
  data: Data<PuckComponents>;
  pages?: StorefrontNavPage[];
  activePath?: string;
}

export function PuckStorefrontPage({
  storeName,
  storeSlug,
  data,
  pages = [],
  activePath = "",
}: PuckStorefrontPageProps) {
  return (
    <StorefrontShell
      storeName={storeName}
      storeSlug={storeSlug}
      pages={pages}
      activePath={activePath}
    >
      <Render config={puckStoreConfig} data={data} />
    </StorefrontShell>
  );
}
