"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Globe,
  ExternalLink,
  Copy,
  Check,
  Palette,
  Sparkles,
  FileText,
  ArrowUpRight,
  Loader2,
  Plus,
  RotateCcw,
  Eye,
  EyeOff,
  Trash2,
  Sliders,
  Settings,
  Menu,
} from "lucide-react";
import {
  createPageAction,
  updatePageAction,
  deletePageAction,
  restoreAppifyDefaultsAction,
} from "@/app/dashboard/theme/page-actions";

export interface ManagedPageItem {
  id: string;
  pageName: string;
  pageSlug: string;
  pageType: string;
  isSystem: boolean;
  isRequired: boolean;
  isEnabled: boolean;
  showInNavigation: boolean;
  navLocation: "main" | "footer" | "both" | "none";
  isPublished: boolean;
  updatedAt: string;
}

interface OnlineStoreHubProps {
  storeName: string;
  storeSlug: string;
  activeThemeId: string;
  availableThemes: Array<{
    id: string;
    name: string;
    category: string;
    description: string;
  }>;
  pages: ManagedPageItem[];
}

export function OnlineStoreHub({
  storeName,
  storeSlug,
  pages: initialPages,
}: OnlineStoreHubProps) {
  const [pages, setPages] = useState<ManagedPageItem[]>(initialPages);
  const [copied, setCopied] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newPageName, setNewPageName] = useState("");
  const [newPageSlug, setNewPageSlug] = useState("");
  const [newShowNav, setNewShowNav] = useState(true);
  const [newNavLoc, setNewNavLoc] = useState<"main" | "footer" | "both">("main");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"pages" | "navigation" | "theme-settings">("pages");

  const livePath = `/s/${storeSlug}`;

  function handleCopyUrl() {
    const fullUrl =
      typeof window !== "undefined" ? `${window.location.origin}${livePath}` : livePath;
    navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleToggleEnabled(page: ManagedPageItem) {
    if (page.isRequired && page.isEnabled) {
      alert(`"${page.pageName}" is required for basic checkout and store navigation.`);
      return;
    }
    const newEnabled = !page.isEnabled;
    const res = await updatePageAction({
      pageId: page.id,
      isEnabled: newEnabled,
    });
    if (res.success) {
      setPages((prev) =>
        prev.map((p) => (p.id === page.id ? { ...p, isEnabled: newEnabled } : p))
      );
    } else {
      alert(res.error || "Failed to update page status.");
    }
  }

  async function handleToggleNav(page: ManagedPageItem) {
    const newShow = !page.showInNavigation;
    const res = await updatePageAction({
      pageId: page.id,
      showInNavigation: newShow,
      navLocation: newShow ? (page.navLocation === "none" ? "main" : page.navLocation) : "none",
    });
    if (res.success) {
      setPages((prev) =>
        prev.map((p) =>
          p.id === page.id
            ? { ...p, showInNavigation: newShow, navLocation: newShow ? (p.navLocation === "none" ? "main" : p.navLocation) : "none" }
            : p
        )
      );
    } else {
      alert(res.error || "Failed to update navigation visibility.");
    }
  }

  async function handleDelete(page: ManagedPageItem) {
    if (page.isRequired) {
      alert(`Cannot delete "${page.pageName}": This is a core required store page.`);
      return;
    }
    if (!confirm(`Are you sure you want to delete "${page.pageName}"?`)) return;

    const res = await deletePageAction(page.id);
    if (res.success) {
      setPages((prev) => prev.filter((p) => p.id !== page.id));
    } else {
      alert(res.error || "Failed to delete page.");
    }
  }

  async function handleRestoreDefaults() {
    if (!confirm("Restore missing Appify default pages? Existing custom edits will be preserved.")) return;
    setIsRestoring(true);
    const res = await restoreAppifyDefaultsAction();
    setIsRestoring(false);
    if (res.success) {
      setStatusMessage(`Appify defaults restored (${res.seededCount} new/recovered pages). Refreshing view...`);
      setTimeout(() => window.location.reload(), 1200);
    } else {
      alert(res.error || "Failed to restore defaults.");
    }
  }

  async function handleCreatePage(e: React.FormEvent) {
    e.preventDefault();
    if (!newPageName.trim()) return alert("Please enter a page title.");
    setIsCreating(true);

    const res = await createPageAction({
      pageName: newPageName.trim(),
      pageSlug: newPageSlug.trim() || newPageName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      showInNavigation: newShowNav,
      navLocation: newShowNav ? newNavLoc : "none",
    });

    setIsCreating(false);
    if (res.success) {
      setShowCreateModal(false);
      setNewPageName("");
      setNewPageSlug("");
      window.location.reload();
    } else {
      alert(res.error || "Failed to create page.");
    }
  }

  const mainNavPages = pages.filter((p) => p.isEnabled && p.showInNavigation && (p.navLocation === "main" || p.navLocation === "both"));
  const footerNavPages = pages.filter((p) => p.isEnabled && p.showInNavigation && (p.navLocation === "footer" || p.navLocation === "both"));

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12 text-black">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E5E5] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-black">
              Online Storefront
            </h1>
            <span className="text-[10px] font-mono border border-black px-2 py-0.5 text-black font-medium">
              APPIFY THEME
            </span>
          </div>
          <p className="text-xs text-[#737373] mt-0.5 max-w-xl">
            Unified production ecommerce architecture. One coherent website sharing the same header, footer, product catalog, and responsive design system.
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyUrl}
            className="h-8.5 px-3 border border-[#E5E5E5] bg-white hover:bg-[#F5F5F5] text-xs font-medium text-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-black" /> : <Copy className="w-3.5 h-3.5 text-[#737373]" />}
            <span>{copied ? "Copied" : "Copy Live Link"}</span>
          </button>
          <a
            href={livePath}
            target="_blank"
            rel="noopener noreferrer"
            className="h-8.5 px-3.5 bg-black hover:bg-neutral-800 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Open Storefront</span>
            <ExternalLink className="w-3 h-3 text-[#A3A3A3]" />
          </a>
        </div>
      </div>

      {statusMessage && (
        <div className="border border-black bg-[#F5F5F5] px-4 py-2 text-xs font-mono text-black">
          {statusMessage}
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-[#E5E5E5] pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("pages")}
          className={`px-3 py-1.5 text-xs font-medium transition-colors ${
            activeTab === "pages"
              ? "bg-black text-white"
              : "text-[#737373] hover:text-black hover:bg-[#F5F5F5]"
          }`}
        >
          Pages & Routes ({pages.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("navigation")}
          className={`px-3 py-1.5 text-xs font-medium transition-colors ${
            activeTab === "navigation"
              ? "bg-black text-white"
              : "text-[#737373] hover:text-black hover:bg-[#F5F5F5]"
          }`}
        >
          Navigation Menus
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("theme-settings")}
          className={`px-3 py-1.5 text-xs font-medium transition-colors ${
            activeTab === "theme-settings"
              ? "bg-black text-white"
              : "text-[#737373] hover:text-black hover:bg-[#F5F5F5]"
          }`}
        >
          Theme Settings
        </button>
      </div>

      {/* TAB 1: PAGES MANAGEMENT (Flat Enterprise Ledger, NO CARDS) */}
      {activeTab === "pages" && (
        <div className="border border-[#E5E5E5] bg-white">
          <div className="px-4 py-3.5 border-b border-[#E5E5E5] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
            <div>
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-black" />
                <h2 className="text-sm font-semibold text-black">Storefront Pages</h2>
              </div>
              <p className="text-xs text-[#737373] mt-0.5">
                Every page inherits Appify&apos;s global layout, typography, and live commerce components.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRestoreDefaults}
                disabled={isRestoring}
                className="h-8 px-3 border border-[#E5E5E5] bg-white hover:bg-[#F5F5F5] text-xs font-medium text-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Restore missing default pages (Home, Shop, Cart, Wishlist, Legal)"
              >
                {isRestoring ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5 text-[#737373]" />}
                <span>Restore Defaults</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="h-8 px-3 bg-black hover:bg-neutral-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Page</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-[#E5E5E5]">
            {pages.map((p) => {
              const url = p.pageSlug === "home" ? `/s/${storeSlug}` : p.pageSlug === "shop" ? `/s/${storeSlug}/shop` : p.pageSlug === "cart" ? `/s/${storeSlug}/cart` : `/s/${storeSlug}/pages/${p.pageSlug}`;
              return (
                <div
                  key={p.id}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FAFAFA] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-medium text-black truncate">{p.pageName}</span>
                      {p.isSystem && (
                        <span className="text-[10px] font-mono border border-[#E5E5E5] px-1.5 py-0.2 text-[#737373]">
                          SYSTEM
                        </span>
                      )}
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.2 border ${
                          p.isEnabled
                            ? "border-black text-black bg-white"
                            : "border-[#E5E5E5] text-[#A3A3A3] bg-[#FAFAFA]"
                        }`}
                      >
                        {p.isEnabled ? "ENABLED" : "DISABLED"}
                      </span>
                      {p.showInNavigation && (
                        <span className="text-[10px] font-mono text-[#737373] border border-[#E5E5E5] px-1.5 py-0.2">
                          NAV: {p.navLocation}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-mono text-[#737373] mt-0.5 truncate">{url}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleNav(p)}
                      title={p.showInNavigation ? "Hide from navigation" : "Show in navigation"}
                      className={`h-7.5 px-2.5 text-xs font-medium border inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        p.showInNavigation ? "bg-[#F5F5F5] border-[#E5E5E5] text-black" : "bg-white border-[#E5E5E5] text-[#737373]"
                      }`}
                    >
                      <Menu className="w-3.5 h-3.5" />
                      <span>{p.showInNavigation ? "In Menu" : "Hidden"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleEnabled(p)}
                      title={p.isEnabled ? "Disable page" : "Enable page"}
                      className="h-7.5 px-2.5 text-xs font-medium border border-[#E5E5E5] bg-white hover:bg-[#F5F5F5] inline-flex items-center gap-1 text-black cursor-pointer transition-colors"
                    >
                      {p.isEnabled ? <Eye className="w-3.5 h-3.5 text-black" /> : <EyeOff className="w-3.5 h-3.5 text-[#A3A3A3]" />}
                    </button>

                    <a
                      href={`/builder?slug=${encodeURIComponent(p.pageSlug)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-7.5 px-2.5 border border-[#E5E5E5] bg-white hover:bg-[#F5F5F5] text-xs font-medium text-black inline-flex items-center transition-colors"
                    >
                      Edit in Builder
                    </a>

                    {p.isEnabled && (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-7.5 px-2.5 bg-black hover:bg-neutral-800 text-white text-xs font-medium inline-flex items-center gap-1 transition-colors"
                      >
                        <span>View</span>
                        <ExternalLink className="w-3 h-3 text-[#A3A3A3]" />
                      </a>
                    )}

                    {!p.isRequired && (
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        className="h-7.5 w-7.5 text-black hover:bg-[#F5F5F5] border border-transparent hover:border-[#E5E5E5] inline-flex items-center justify-center cursor-pointer transition-colors"
                        title="Delete page"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: NAVIGATION MANAGEMENT (Flat Ledger) */}
      {activeTab === "navigation" && (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="border border-[#E5E5E5] bg-white p-4 space-y-3">
            <h2 className="text-sm font-semibold text-black flex items-center gap-2">
              <Menu className="w-4 h-4 text-black" />
              <span>Main Header Menu</span>
            </h2>
            <p className="text-xs text-[#737373]">
              Links displayed in the top storefront navigation bar.
            </p>
            <div className="divide-y divide-[#E5E5E5]">
              {mainNavPages.map((p) => (
                <div key={p.id} className="py-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-black">{p.pageName}</span>
                  <span className="font-mono text-[#737373]">
                    {p.pageSlug === "home" ? "/" : `/${p.pageSlug}`}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-[#E5E5E5] bg-white p-4 space-y-3">
            <h2 className="text-sm font-semibold text-black flex items-center gap-2">
              <Menu className="w-4 h-4 text-black" />
              <span>Footer Menu</span>
            </h2>
            <p className="text-xs text-[#737373]">
              Informational, contact, and legal links displayed in the website footer.
            </p>
            <div className="divide-y divide-[#E5E5E5]">
              {footerNavPages.map((p) => (
                <div key={p.id} className="py-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-black">{p.pageName}</span>
                  <span className="font-mono text-[#737373]">
                    {`/pages/${p.pageSlug}`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: THEME SETTINGS OVERVIEW */}
      {activeTab === "theme-settings" && (
        <div className="border border-[#E5E5E5] bg-white p-5 space-y-4">
          <h2 className="text-base font-semibold text-black flex items-center gap-2">
            <Palette className="w-4 h-4 text-black" />
            <span>Appify Global Design Tokens</span>
          </h2>
          <p className="text-xs text-[#737373] leading-relaxed max-w-2xl">
            Appify enforces unified typography, primary/accent colors, button radius, and container sizing across every page of your store.
          </p>

          <div className="grid sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3.5 bg-white border border-[#E5E5E5] space-y-1">
              <div className="text-[11px] font-mono text-[#737373]">TYPOGRAPHY</div>
              <div className="text-xs font-semibold text-black">Inter + Geist Mono</div>
            </div>
            <div className="p-3.5 bg-white border border-[#E5E5E5] space-y-1">
              <div className="text-[11px] font-mono text-[#737373]">PALETTE</div>
              <div className="text-xs font-semibold text-black flex items-center gap-2">
                <span className="w-3 h-3 bg-black border border-black" />
                <span>Monochrome (Black & White)</span>
              </div>
            </div>
            <div className="p-3.5 bg-white border border-[#E5E5E5] space-y-1">
              <div className="text-[11px] font-mono text-[#737373]">ARCHITECTURE</div>
              <div className="text-xs font-semibold text-black">Single Source Engine</div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE PAGE (Strict Black & White) */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white border border-black max-w-md w-full p-6 space-y-4 text-black">
            <h2 className="text-base font-semibold text-black">Create New Storefront Page</h2>
            <p className="text-xs text-[#737373]">
              This page will automatically inherit Appify&apos;s header, footer, typography, and responsive grid.
            </p>

            <form onSubmit={handleCreatePage} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-black block mb-1">Page Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Lookbook 2026"
                  value={newPageName}
                  onChange={(e) => {
                    setNewPageName(e.target.value);
                    if (!newPageSlug) {
                      setNewPageSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-"));
                    }
                  }}
                  className="w-full bg-white border border-[#E5E5E5] focus:border-black rounded-none px-3 py-2 text-xs text-black outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-black block mb-1">URL Slug</label>
                <div className="flex items-center bg-white border border-[#E5E5E5] focus-within:border-black px-3 py-2 text-xs">
                  <span className="text-[#737373] select-none">/pages/</span>
                  <input
                    type="text"
                    required
                    placeholder="lookbook-2026"
                    value={newPageSlug}
                    onChange={(e) => setNewPageSlug(e.target.value)}
                    className="flex-1 bg-transparent border-0 outline-none text-black ml-1"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="showNavCheck"
                  checked={newShowNav}
                  onChange={(e) => setNewShowNav(e.target.checked)}
                  className="accent-black"
                />
                <label htmlFor="showNavCheck" className="text-xs font-medium cursor-pointer text-black">
                  Include in storefront navigation menu
                </label>
              </div>

              {newShowNav && (
                <div>
                  <label className="text-xs font-medium text-black block mb-1">Menu Location</label>
                  <select
                    value={newNavLoc}
                    onChange={(e) => setNewNavLoc(e.target.value as any)}
                    className="w-full bg-white border border-[#E5E5E5] px-3 py-2 text-xs text-black outline-none"
                  >
                    <option value="main">Main Header Navigation</option>
                    <option value="footer">Website Footer</option>
                    <option value="both">Both Header & Footer</option>
                  </select>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3.5 py-1.5 border border-[#E5E5E5] hover:bg-[#F5F5F5] text-xs font-medium text-black cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="px-4 py-1.5 bg-black hover:bg-neutral-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  {isCreating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Create Page</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
