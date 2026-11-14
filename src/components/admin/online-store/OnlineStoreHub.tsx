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
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#a59cb0] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[#000000]">
              Online Storefront
            </h1>
            <span className="text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#1e3f20] text-[#e1dde7]">
              Appify Theme Active
            </span>
          </div>
          <p className="text-xs text-[#3d3745] mt-1">
            Unified production ecommerce architecture. One coherent website sharing the same header, footer, product catalog, and responsive design system.
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyUrl}
            className="h-9 px-3 rounded-lg border border-[#a59cb0] bg-[#d6d1dc] hover:bg-[#bbb4c4] text-xs font-medium text-[#000000] inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#1e3f20]" /> : <Copy className="w-3.5 h-3.5 text-[#1f1c24]" />}
            <span>{copied ? "Copied" : "Copy Live Link"}</span>
          </button>
          <a
            href={livePath}
            target="_blank"
            rel="noopener noreferrer"
            className="h-9 px-3.5 rounded-lg bg-[#1e3f20] hover:bg-[#142c16] text-xs font-medium text-[#e1dde7] inline-flex items-center gap-1.5"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Open Storefront</span>
            <ExternalLink className="w-3 h-3 opacity-70" />
          </a>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-lg border border-[#87a987] bg-[#c1d3c1] px-4 py-2.5 text-xs font-medium text-[#1e3f20]">
          {statusMessage}
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#a59cb0] pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("pages")}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
            activeTab === "pages"
              ? "bg-[#1e3f20] text-[#e1dde7]"
              : "text-[#000000] hover:bg-[#bbb4c4]"
          }`}
        >
          Pages & Routes ({pages.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("navigation")}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
            activeTab === "navigation"
              ? "bg-[#1e3f20] text-[#e1dde7]"
              : "text-[#000000] hover:bg-[#bbb4c4]"
          }`}
        >
          Navigation Menus
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("theme-settings")}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
            activeTab === "theme-settings"
              ? "bg-[#1e3f20] text-[#e1dde7]"
              : "text-[#000000] hover:bg-[#bbb4c4]"
          }`}
        >
          Appify Theme Settings
        </button>
      </div>

      {/* TAB 1: PAGES MANAGEMENT */}
      {activeTab === "pages" && (
        <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#a59cb0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#1f1c24]" />
                <h2 className="text-sm font-semibold text-[#000000]">Storefront Pages</h2>
              </div>
              <p className="text-xs text-[#3d3745] mt-0.5">
                Every page inherits Appify's global layout, typography, and live commerce components.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRestoreDefaults}
                disabled={isRestoring}
                className="h-8 px-3 rounded-lg border border-[#a59cb0] bg-[#d6d1dc] hover:bg-[#bbb4c4] text-xs font-medium text-[#000000] inline-flex items-center gap-1.5 cursor-pointer"
                title="Restore missing default pages (Home, Shop, Cart, Wishlist, Legal)"
              >
                {isRestoring ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                <span>Restore Defaults</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="h-8 px-3 rounded-lg bg-[#1e3f20] hover:bg-[#142c16] text-[#e1dde7] text-xs font-medium inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Page</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-[#a59cb0]">
            {pages.map((p) => {
              const url = p.pageSlug === "home" ? `/s/${storeSlug}` : p.pageSlug === "shop" ? `/s/${storeSlug}/shop` : p.pageSlug === "cart" ? `/s/${storeSlug}/cart` : `/s/${storeSlug}/pages/${p.pageSlug}`;
              return (
                <div
                  key={p.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#c8c2cf] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-[#000000] truncate">{p.pageName}</span>
                      {p.isSystem && (
                        <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#1e3f20]/15 text-[#1e3f20]">
                          System Page
                        </span>
                      )}
                      <span
                        className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          p.isEnabled
                            ? "bg-[#c1d3c1] text-[#1e3f20]"
                            : "bg-neutral-300 text-neutral-600"
                        }`}
                      >
                        {p.isEnabled ? "Enabled" : "Disabled"}
                      </span>
                      {p.showInNavigation && (
                        <span className="text-[10px] font-mono text-[#3d3745] bg-[#bbb4c4] px-1.5 py-0.5 rounded">
                          Nav: {p.navLocation}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-mono text-[#3d3745] mt-0.5 truncate">{url}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleNav(p)}
                      title={p.showInNavigation ? "Hide from navigation" : "Show in navigation"}
                      className={`h-8 px-2.5 rounded-md text-xs font-medium border border-[#968da3] inline-flex items-center gap-1 cursor-pointer ${
                        p.showInNavigation ? "bg-[#c1d3c1] text-[#1e3f20]" : "bg-[#d6d1dc] text-[#3d3745]"
                      }`}
                    >
                      <Menu className="w-3.5 h-3.5" />
                      <span>{p.showInNavigation ? "In Menu" : "Hidden"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleEnabled(p)}
                      title={p.isEnabled ? "Disable page" : "Enable page"}
                      className="h-8 px-2.5 rounded-md text-xs font-medium border border-[#968da3] bg-[#d6d1dc] hover:bg-[#bbb4c4] inline-flex items-center gap-1 text-[#000000] cursor-pointer"
                    >
                      {p.isEnabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>

                    <a
                      href={`/builder?slug=${encodeURIComponent(p.pageSlug)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-8 px-3 rounded-md border border-[#968da3] bg-[#d6d1dc] hover:bg-[#bbb4c4] text-xs font-medium text-[#000000] inline-flex items-center"
                    >
                      Edit in Builder
                    </a>

                    {p.isEnabled && (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-8 px-3 rounded-md bg-[#1e3f20] text-[#e1dde7] text-xs font-medium inline-flex items-center gap-1"
                      >
                        <span>View</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}

                    {!p.isRequired && (
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        className="h-8 w-8 rounded-md hover:bg-red-100 text-red-600 inline-flex items-center justify-center cursor-pointer"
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

      {/* TAB 2: NAVIGATION MANAGEMENT */}
      {activeTab === "navigation" && (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#000000] flex items-center gap-2">
              <Menu className="w-4 h-4 text-[#1e3f20]" />
              <span>Main Header Menu</span>
            </h2>
            <p className="text-xs text-[#3d3745]">
              Links displayed in the top storefront navigation bar.
            </p>
            <div className="divide-y divide-[#a59cb0]">
              {mainNavPages.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-[#000000]">{p.pageName}</span>
                  <span className="font-mono text-[#3d3745]">
                    {p.pageSlug === "home" ? "/" : `/${p.pageSlug}`}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#000000] flex items-center gap-2">
              <Menu className="w-4 h-4 text-[#1e3f20]" />
              <span>Footer Menu</span>
            </h2>
            <p className="text-xs text-[#3d3745]">
              Informational, contact, and legal links displayed in the website footer.
            </p>
            <div className="divide-y divide-[#a59cb0]">
              {footerNavPages.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-[#000000]">{p.pageName}</span>
                  <span className="font-mono text-[#3d3745]">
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
        <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#000000] flex items-center gap-2">
            <Palette className="w-5 h-5 text-[#1e3f20]" />
            <span>Appify Global Design Tokens</span>
          </h2>
          <p className="text-xs text-[#3d3745] leading-relaxed max-w-2xl">
            Appify enforces unified typography, primary/accent colors, button radius, and container sizing across every page of your store. Editing any setting in GrapesJS or Theme Settings applies immediately across Home, Shop, Product, Cart, and all custom pages.
          </p>

          <div className="grid sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-[#c8c2cf] border border-[#a59cb0] space-y-1">
              <div className="text-xs text-[#3d3745]">Typography</div>
              <div className="text-sm font-semibold text-[#000000]">Plus Jakarta Sans + Inter</div>
            </div>
            <div className="p-4 rounded-xl bg-[#c8c2cf] border border-[#a59cb0] space-y-1">
              <div className="text-xs text-[#3d3745]">Brand Accent</div>
              <div className="text-sm font-semibold text-[#000000] flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-full bg-[#1e3f20] border border-black/20" />
                <span>#1e3f20 Deep Forest</span>
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#c8c2cf] border border-[#a59cb0] space-y-1">
              <div className="text-xs text-[#3d3745]">Architecture</div>
              <div className="text-sm font-semibold text-[#000000]">Single Source Header/Footer</div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE PAGE */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-[#d6d1dc] rounded-2xl border border-black/15 shadow-2xl max-w-md w-full p-6 space-y-4 text-[#000000]">
            <h2 className="text-base font-semibold">Create New Storefront Page</h2>
            <p className="text-xs text-[#3d3745]">
              This page will automatically inherit Appify&apos;s header, footer, typography, and responsive grid.
            </p>

            <form onSubmit={handleCreatePage} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-[#3d3745] block mb-1">Page Title</label>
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
                  className="w-full bg-[#c8c2cf] border border-[#a59cb0] rounded-lg px-3 py-2 text-xs text-[#000000] outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-[#3d3745] block mb-1">URL Slug</label>
                <div className="flex items-center bg-[#c8c2cf] border border-[#a59cb0] rounded-lg px-3 py-2 text-xs">
                  <span className="text-[#3d3745] select-none">/pages/</span>
                  <input
                    type="text"
                    required
                    placeholder="lookbook-2026"
                    value={newPageSlug}
                    onChange={(e) => setNewPageSlug(e.target.value)}
                    className="flex-1 bg-transparent border-0 outline-none text-[#000000] ml-1"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="showNavCheck"
                  checked={newShowNav}
                  onChange={(e) => setNewShowNav(e.target.checked)}
                  className="rounded"
                />
                <label htmlFor="showNavCheck" className="text-xs font-medium cursor-pointer">
                  Include in storefront navigation menu
                </label>
              </div>

              {newShowNav && (
                <div>
                  <label className="text-xs font-medium text-[#3d3745] block mb-1">Menu Location</label>
                  <select
                    value={newNavLoc}
                    onChange={(e) => setNewNavLoc(e.target.value as any)}
                    className="w-full bg-[#c8c2cf] border border-[#a59cb0] rounded-lg px-3 py-2 text-xs text-[#000000] outline-none"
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
                  className="px-3 py-1.5 rounded-lg border border-[#a59cb0] hover:bg-[#bbb4c4] text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="px-4 py-1.5 rounded-lg bg-[#1e3f20] hover:bg-[#142c16] text-[#e1dde7] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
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
