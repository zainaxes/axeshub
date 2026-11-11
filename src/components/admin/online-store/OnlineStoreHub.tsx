"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Globe,
  ExternalLink,
  Copy,
  Check,
  Palette,
  LayoutTemplate,
  Sparkles,
  FileText,
  ArrowUpRight,
  Loader2,
} from "lucide-react";
import { activateThemeAction } from "@/app/dashboard/theme/actions";

interface ThemeOption {
  id: string;
  name: string;
  category: string;
  description: string;
}

interface PageSummary {
  id: string;
  pageName: string;
  pageSlug: string;
  isPublished: boolean;
  updatedAt: string;
}

interface OnlineStoreHubProps {
  storeName: string;
  storeSlug: string;
  activeThemeId: string;
  availableThemes: ThemeOption[];
  pages: PageSummary[];
}

export function OnlineStoreHub({
  storeName,
  storeSlug,
  activeThemeId: initialThemeId,
  availableThemes,
  pages,
}: OnlineStoreHubProps) {
  const [activeThemeId, setActiveThemeId] = useState(initialThemeId);
  const [activatingId, setActivatingId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const livePath = `/s/${storeSlug}`;

  function handleCopyUrl() {
    const fullUrl =
      typeof window !== "undefined" ? `${window.location.origin}${livePath}` : livePath;
    navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleActivateTheme(themeId: string) {
    setActivatingId(themeId);
    setStatusMessage(null);
    const res = await activateThemeAction(themeId);
    setActivatingId(null);
    if (res.success) {
      setActiveThemeId(themeId);
      setStatusMessage("Theme activated and published to live storefront.");
    } else {
      setStatusMessage(res.error || "Failed to activate theme.");
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#a59cb0] pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#3d3745] mb-1">
            <Globe className="w-3.5 h-3.5" />
            <span>Sales Channel • Live Storefront</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#000000]">
            Online Store
          </h1>
          <p className="text-sm text-[#1f1c24] mt-0.5">
            Manage your live storefront domain, active theme preset, and published pages for{" "}
            <strong className="font-medium text-[#000000]">{storeName}</strong>.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <a
            href="/builder"
            target="_blank"
            rel="noopener noreferrer"
            className="h-9 px-4 rounded-lg border border-[#968da3] bg-[#d6d1dc] hover:bg-[#bbb4c4] text-xs font-medium text-[#000000] inline-flex items-center gap-2 transition-colors"
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            Open Page Builder
          </a>
          <a
            href={livePath}
            target="_blank"
            rel="noopener noreferrer"
            className="h-9 px-4 rounded-lg bg-[#000000] hover:bg-[#1d1a22] text-xs font-medium text-[#e1dde7] inline-flex items-center gap-2 transition-colors"
          >
            <span>View Live Store</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Live Storefront URL Card */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Storefront Online
            </span>
          </div>
          <p className="text-sm font-mono text-[#000000]">{livePath}</p>
          <p className="text-xs text-[#3d3745]">
            Customers visiting this URL see your published Home page or active Flagship Theme.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyUrl}
            className="h-9 px-3.5 rounded-lg border border-[#968da3] bg-[#d6d1dc] hover:bg-[#f5f4ef] text-xs font-medium text-[#000000] inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? "Copied" : "Copy Link"}</span>
          </button>
          <a
            href="/builder?slug=home"
            target="_blank"
            rel="noopener noreferrer"
            className="h-9 px-3.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-xs font-semibold text-[#7a4b00] inline-flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Customize with Axes Agent</span>
          </a>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {statusMessage}
        </div>
      )}

      {/* Storefront Pages */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#a59cb0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#1f1c24]" />
            <h2 className="text-sm font-semibold text-[#000000]">Storefront Pages</h2>
          </div>
          <a
            href="/builder"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-medium text-[#000000] hover:underline inline-flex items-center gap-1"
          >
            <span>Manage in Page Builder</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="divide-y divide-[#a59cb0]">
          {pages.map((p) => {
            const url = p.pageSlug === "home" ? `/s/${storeSlug}` : `/s/${storeSlug}/pages/${p.pageSlug}`;
            return (
              <div
                key={p.pageSlug}
                className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[#c8c2cf] transition-colors"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[#000000]">{p.pageName}</span>
                    <span
                      className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                        p.isPublished
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-zinc-200 text-zinc-700"
                      }`}
                    >
                      {p.isPublished ? "Published" : "Draft"}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-[#3d3745] mt-0.5">{url}</p>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={`/builder?slug=${encodeURIComponent(p.pageSlug)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-8 px-3 rounded-md border border-[#968da3] bg-[#d6d1dc] hover:bg-[#bbb4c4] text-xs font-medium text-[#000000] inline-flex items-center"
                  >
                    Edit in Builder
                  </a>
                  {p.isPublished && (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-8 px-3 rounded-md bg-[#000000] text-[#e1dde7] text-xs font-medium inline-flex items-center gap-1"
                    >
                      <span>View</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Flagship Fallback Themes */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Palette className="w-4 h-4 text-[#1f1c24]" />
          <h2 className="text-sm font-semibold text-[#000000]">
            Flagship Storefront Themes
          </h2>
        </div>
          <p className="text-xs text-[#3d3745]">
          Base theme system for Shop, Product Detail, Collection, and fallback pages.
        </p>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {availableThemes.map((theme) => {
            const isActive = theme.id === activeThemeId;
            return (
              <div
                key={theme.id}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-4 bg-[#d6d1dc] ${
                  isActive ? "border-[#000000] ring-1 ring-[#000000]" : "border-[#a59cb0]"
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#000000]">
                      {theme.name}
                    </span>
                    {isActive && (
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#000000] text-[#e1dde7]">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] uppercase tracking-wider text-[#3d3745]">
                    {theme.category}
                  </p>
                  <p className="text-xs text-[#1f1c24] leading-relaxed">
                    {theme.description}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isActive || activatingId === theme.id}
                  onClick={() => handleActivateTheme(theme.id)}
                  className={`h-8 w-full rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    isActive
                      ? "bg-[#bbb4c4] text-[#3d3745] cursor-default"
                      : "bg-[#000000] hover:bg-[#1d1a22] text-[#e1dde7]"
                  }`}
                >
                  {activatingId === theme.id && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  <span>{isActive ? "Currently Active" : "Activate Theme"}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
