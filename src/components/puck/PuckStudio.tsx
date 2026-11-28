"use client";

import React, { useState } from "react";
import { Puck, Render, type Data } from "@measured/puck";
import "@measured/puck/puck.css";
import { puckStoreConfig, type PuckComponents } from "./puck-store-config";
import { ArrowLeft, Save, Eye, Sparkles } from "lucide-react";
import Link from "next/link";

interface PuckStudioProps {
  storeName: string;
  storeSlug: string;
  initialSlug: string;
  initialData?: Data<PuckComponents>;
  onSave?: (data: Data<PuckComponents>) => Promise<void>;
  backHref?: string;
}

const DEFAULT_HOME_PUCK_DATA: Data<PuckComponents> = {
  content: [
    {
      type: "Hero3D",
      props: {
        id: "hero_3d_main",
        headline: "Spatial Luxury Timepiece",
        subheadline: "Experience 3D WebGL precision. Rotate, inspect, and purchase with zero friction.",
        badge: "Limited Edition",
        price: "$2,450",
        ctaText: "Acquire Now",
        ctaLink: "#buy",
        theme: "dark",
        pedestalType: "glass",
        showcaseGeometry: "watch",
        accentColor: "#10b981",
        autoRotateSpeed: 0.8,
        environmentPreset: "studio",
      },
    },
    {
      type: "ProductGrid",
      props: {
        id: "grid_curated_main",
        title: "Curated Masterpieces",
        columns: 3,
        showPrice: true,
      },
    },
    {
      type: "FeatureCallout",
      props: {
        id: "feat_craftsmanship_main",
        headline: "Craftsmanship Without Compromise",
        description: "Every detail rendered with physically based materials and sub-millimeter geometry.",
        badge: "Pure Precision",
      },
    },
    {
      type: "FaqAccordion",
      props: {
        id: "faq_inquiries_main",
        title: "Collector Inquiries",
        items: [
          { question: "How does the 3D showcase render?", answer: "Directly in WebGL with React Three Fiber at 60fps." },
          { question: "What is your warranty?", answer: "5-year global comprehensive concierge warranty." },
        ],
      },
    },
    {
      type: "FooterSection",
      props: {
        id: "footer_luxury_main",
        brandName: "Axes Hub Luxury Edition",
        copyrightText: "© 2026 Axes Hub. All Rights Reserved.",
      },
    },
  ],
  root: { props: { title: "Store Home" } },
};

export function PuckStudio({
  storeName,
  storeSlug,
  initialSlug,
  initialData = DEFAULT_HOME_PUCK_DATA,
  onSave,
  backHref = "/dashboard",
}: PuckStudioProps) {
  const [data, setData] = useState<Data<PuckComponents>>(initialData);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const handleSave = async (savedData: Data<PuckComponents>) => {
    setIsSaving(true);
    setData(savedData);
    try {
      if (onSave) {
        await onSave(savedData);
      } else {
        // Save to builder_pages API
        await fetch("/api/builder/pages/save", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            slug: initialSlug,
            components_json: savedData,
          }),
        });
      }
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error("Failed to save Puck page:", err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#0d0d12] text-zinc-100 font-sans">
      {/* Studio Top Navbar */}
      <header className="h-14 bg-[#14141c] border-b border-zinc-800 px-4 flex items-center justify-between z-20 shrink-0">
        <div className="flex items-center gap-3">
          <Link
            href={backHref}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors flex items-center gap-1.5 text-xs font-medium cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Dashboard</span>
          </Link>
          <div className="h-4 w-px bg-zinc-800" />
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm text-zinc-100">{storeName}</span>
            <span className="text-xs px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono">
              /{initialSlug}
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              Puck Visual Studio + 3D WebGL
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href={`/s/${storeSlug}`}
            target="_blank"
            className="px-3 py-1.5 rounded-lg border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Preview Live</span>
          </Link>

          <button
            type="button"
            onClick={() => handleSave(data)}
            disabled={isSaving}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              saveSuccess
                ? "bg-emerald-600 text-white"
                : "bg-emerald-500 hover:bg-emerald-400 text-black shadow-md shadow-emerald-500/20"
            }`}
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? "Saving..." : saveSuccess ? "Saved Successfully!" : "Publish Changes"}</span>
          </button>
        </div>
      </header>

      {/* Main Puck Editor */}
      <div className="flex-1 overflow-hidden relative flex">
        <div className="flex-1 overflow-hidden relative">
          <Puck
            config={puckStoreConfig}
            data={data}
            onPublish={handleSave}
            onChange={(newData) => setData(newData)}
          />
        </div>

      </div>
    </div>
  );
}
