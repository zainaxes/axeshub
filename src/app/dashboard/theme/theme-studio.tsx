"use client";

import React, { useState, useTransition, useEffect } from "react";
import Link from "next/link";
import { 
  Monitor, 
  Tablet, 
  Smartphone, 
  Undo2, 
  Redo2, 
  Save, 
  Globe, 
  Layers, 
  Palette, 
  History, 
  Sliders, 
  Plus, 
  Eye, 
  EyeOff, 
  Trash2, 
  Copy, 
  ArrowUp, 
  ArrowDown, 
  ExternalLink, 
  Sparkles, 
  Star,
  Check, 
  AlertCircle,
  X,
  ChevronRight,
  Package
} from "lucide-react";
import { 
  StoreThemeDocument, 
  PublishedThemeState, 
  TemplateDefinition, 
  SectionInstance 
} from "@/lib/theme-engine/types";
import { SECTION_REGISTRY } from "@/lib/theme-engine/registry";
import { AVAILABLE_THEMES } from "@/lib/theme-engine/themes";
import { CommerceContext } from "@/lib/theme-engine/bindings";
import { StorefrontTemplate } from "@/components/theme-storefront/storefront-template";
import { 
  saveThemeDraftAction, 
  publishThemeAction, 
  applyPresetAction, 
  activateThemeAction,
  rollbackRevisionAction 
} from "./actions";
import { PublicProduct, PublicCategory } from "@/lib/types";

interface ThemeStudioProps {
  initialDoc: StoreThemeDocument;
  commerce: CommerceContext;
  storeName: string;
  storeSlug: string;
}

export function ThemeStudio({
  initialDoc,
  commerce,
  storeName,
  storeSlug,
}: ThemeStudioProps) {
  // Master draft state
  const [draft, setDraft] = useState<PublishedThemeState>(
    JSON.parse(JSON.stringify(initialDoc.activeDraft))
  );

  // Undo/Redo history stack
  const [undoStack, setUndoStack] = useState<PublishedThemeState[]>([]);
  const [redoStack, setRedoStack] = useState<PublishedThemeState[]>([]);

  // Navigation & UI state
  const [activeTemplateId, setActiveTemplateId] = useState<string>("home");
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [sidebarTab, setSidebarTab] = useState<"structure" | "settings" | "presets" | "history">("structure");
  const [viewportMode, setViewportMode] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [previewProductId, setPreviewProductId] = useState<string>(
    commerce.products[0]?.id || ""
  );

  // Modals & alerts
  const [isAddSectionModalOpen, setIsAddSectionModalOpen] = useState(false);
  const [presetModal, setPresetModal] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [publishStatus, setPublishStatus] = useState<"idle" | "publishing" | "published" | "error">("idle");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Helper to push history
  const pushUndo = (prevState: PublishedThemeState) => {
    setUndoStack((prev) => [JSON.parse(JSON.stringify(prevState)), ...prev].slice(0, 20));
    setRedoStack([]);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const [prev, ...rest] = undoStack;
    setRedoStack((r) => [JSON.parse(JSON.stringify(draft)), ...r]);
    setUndoStack(rest);
    setDraft(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const [next, ...rest] = redoStack;
    setUndoStack((u) => [JSON.parse(JSON.stringify(draft)), ...u]);
    setRedoStack(rest);
    setDraft(next);
  };

  // Resolve current active template with type-aware defaults
  const getDefaultTemplateForType = (typeId: string): TemplateDefinition => {
    switch (typeId) {
      case "shop":
        return {
          id: "shop",
          name: "Shop Hub",
          type: "shop",
          sections: [
            { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
            { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
            { id: "sec-shop-hdr", type: "shop-hub-header", settings: {}, blocks: [] },
            { id: "sec-departments", type: "shop-departments", settings: {}, blocks: [] },
            { id: "sec-features", type: "trust-features-strip", settings: {}, blocks: [] },
            { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
          ],
        };
      case "products":
        return {
          id: "products",
          name: "All Products",
          type: "products",
          sections: [
            { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
            { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
            { id: "sec-catalog", type: "catalog-browse", settings: {}, blocks: [] },
            { id: "sec-trust-strip", type: "trust-features-strip", settings: {}, blocks: [] },
            { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
          ],
        };
      case "cart":
        return {
          id: "cart",
          name: "Shopping Cart",
          type: "cart",
          sections: [
            { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
            { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
            { id: "sec-cart-page", type: "cart-page-main", settings: {}, blocks: [] },
            { id: "sec-features", type: "trust-features-strip", settings: {}, blocks: [] },
            { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
          ],
        };
      case "contact":
        return {
          id: "contact",
          name: "Contact & Concierge",
          type: "contact",
          sections: [
            { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
            { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
            { id: "sec-contact-main", type: "contact-form-main", settings: {}, blocks: [] },
            { id: "sec-faq", type: "faq-accordion", settings: {}, blocks: [] },
            { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
          ],
        };
      case "search":
        return {
          id: "search",
          name: "Search Catalog",
          type: "search",
          sections: [
            { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
            { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
            { id: "sec-search-main", type: "search-page-main", settings: {}, blocks: [] },
            { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
          ],
        };
      case "page":
        return {
          id: "page",
          name: "CMS Content Page",
          type: "page",
          sections: [
            { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
            { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
            { id: "sec-content-main", type: "rich-text-page", settings: {}, blocks: [] },
            { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
          ],
        };
      default:
        return draft.templates.home || { id: "home", name: "Home", type: "home", sections: [] };
    }
  };

  const currentTemplate: TemplateDefinition =
    draft.templates[activeTemplateId] || getDefaultTemplateForType(activeTemplateId);

  // Find selected section
  const selectedSection =
    currentTemplate.sections.find((s) => s.id === selectedSectionId) || null;

  // Selected preview product
  const previewProduct: PublicProduct | null =
    commerce.products.find((p) => p.id === previewProductId) ||
    commerce.products[0] ||
    null;

  // ─────────────────────────────────────────────────────────────
  // SECTION MUTATIONS (Draggable / Reorder / Add / Delete / Edit)
  // ─────────────────────────────────────────────────────────────
  const updateSectionSettings = (sectionId: string, patch: Record<string, any>) => {
    pushUndo(draft);
    setDraft((prev) => {
      const next = JSON.parse(JSON.stringify(prev));
      const targetTpl = next.templates[activeTemplateId];
      if (!targetTpl) return prev;
      const targetSec = targetTpl.sections.find((s: SectionInstance) => s.id === sectionId);
      if (targetSec) {
        targetSec.settings = { ...targetSec.settings, ...patch };
      }
      return next;
    });
  };

  const toggleSectionDisabled = (sectionId: string) => {
    pushUndo(draft);
    setDraft((prev) => {
      const next = JSON.parse(JSON.stringify(prev));
      const targetTpl = next.templates[activeTemplateId];
      const targetSec = targetTpl?.sections.find((s: SectionInstance) => s.id === sectionId);
      if (targetSec) {
        targetSec.disabled = !targetSec.disabled;
      }
      return next;
    });
  };

  const moveSection = (sectionId: string, direction: "up" | "down") => {
    pushUndo(draft);
    setDraft((prev) => {
      const next = JSON.parse(JSON.stringify(prev));
      const targetTpl = next.templates[activeTemplateId];
      if (!targetTpl) return prev;
      const idx = targetTpl.sections.findIndex((s: SectionInstance) => s.id === sectionId);
      if (idx === -1) return prev;
      const targetIdx = direction === "up" ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= targetTpl.sections.length) return prev;

      const temp = targetTpl.sections[idx];
      targetTpl.sections[idx] = targetTpl.sections[targetIdx];
      targetTpl.sections[targetIdx] = temp;
      return next;
    });
  };

  const duplicateSection = (sectionId: string) => {
    pushUndo(draft);
    setDraft((prev) => {
      const next = JSON.parse(JSON.stringify(prev));
      const targetTpl = next.templates[activeTemplateId];
      const idx = targetTpl?.sections.findIndex((s: SectionInstance) => s.id === sectionId);
      if (idx === -1 || idx === undefined) return prev;

      const original = targetTpl.sections[idx];
      const clone: SectionInstance = {
        ...JSON.parse(JSON.stringify(original)),
        id: `sec-${Date.now()}`,
      };
      targetTpl.sections.splice(idx + 1, 0, clone);
      setSelectedSectionId(clone.id);
      return next;
    });
  };

  const deleteSection = (sectionId: string) => {
    pushUndo(draft);
    setDraft((prev) => {
      const next = JSON.parse(JSON.stringify(prev));
      const targetTpl = next.templates[activeTemplateId];
      if (!targetTpl) return prev;
      targetTpl.sections = targetTpl.sections.filter((s: SectionInstance) => s.id !== sectionId);
      if (selectedSectionId === sectionId) setSelectedSectionId(null);
      return next;
    });
  };

  const addSection = (type: string) => {
    const def = SECTION_REGISTRY[type];
    if (!def) return;
    pushUndo(draft);

    const defaultSettings: Record<string, any> = {};
    def.settings.forEach((s) => {
      defaultSettings[s.id] = s.default;
    });

    const newSec: SectionInstance = {
      id: `sec-${Date.now()}`,
      type,
      settings: defaultSettings,
      blocks: [],
    };

    setDraft((prev) => {
      const next = JSON.parse(JSON.stringify(prev));
      const targetTpl = next.templates[activeTemplateId];
      if (targetTpl) {
        // Insert right before footer if footer exists
        const footerIdx = targetTpl.sections.findIndex((s: SectionInstance) => s.type === "site-footer");
        if (footerIdx > -1) {
          targetTpl.sections.splice(footerIdx, 0, newSec);
        } else {
          targetTpl.sections.push(newSec);
        }
      }
      return next;
    });

    setSelectedSectionId(newSec.id);
    setIsAddSectionModalOpen(false);
  };

  // ─────────────────────────────────────────────────────────────
  // GLOBAL SETTINGS MUTATIONS
  // ─────────────────────────────────────────────────────────────
  const updateGlobalSettings = (path: string, val: any) => {
    pushUndo(draft);
    setDraft((prev) => {
      const next = JSON.parse(JSON.stringify(prev));
      const keys = path.split(".");
      let cur = next.globalSettings;
      for (let i = 0; i < keys.length - 1; i++) {
        cur = cur[keys[i]];
      }
      cur[keys[keys.length - 1]] = val;
      return next;
    });
  };

  // ─────────────────────────────────────────────────────────────
  // DRAFT SAVE & ATOMIC PUBLISH ACTIONS
  // ─────────────────────────────────────────────────────────────
  const handleSaveDraft = () => {
    setSaveStatus("saving");
    setStatusMessage(null);
    startTransition(async () => {
      const res = await saveThemeDraftAction(draft);
      if (res.success) {
        setSaveStatus("saved");
        setTimeout(() => setSaveStatus("idle"), 2500);
      } else {
        setSaveStatus("error");
        setStatusMessage(res.error || "Failed to save draft.");
      }
    });
  };

  const handlePublish = () => {
    setPublishStatus("publishing");
    setStatusMessage(null);
    startTransition(async () => {
      const res = await publishThemeAction(draft, `Published from Studio (${activeTemplateId})`);
      if (res.success) {
        setPublishStatus("published");
        setTimeout(() => setPublishStatus("idle"), 3500);
      } else {
        setPublishStatus("error");
        setStatusMessage(res.error || "Publishing failed.");
      }
    });
  };

  const handleApplyPreset = (presetId: string) => {
    startTransition(async () => {
      const res = await applyPresetAction(presetId);
      if (res.success && res.draft) {
        setDraft(res.draft);
        setPresetModal(null);
        setSelectedSectionId(null);
      } else {
        setStatusMessage(res.error || "Failed to apply preset.");
      }
    });
  };

  const handleActivateTheme = (themeId: string) => {
    setPublishStatus("publishing");
    setStatusMessage(null);
    startTransition(async () => {
      const res = await activateThemeAction(themeId);
      if (res.success) {
        setPublishStatus("published");
        setStatusMessage("Theme activated and published live!");
        setTimeout(() => {
          setPublishStatus("idle");
          window.location.reload();
        }, 1200);
      } else {
        setPublishStatus("error");
        setStatusMessage(res.error || "Failed to activate theme.");
      }
    });
  };

  const handleRollback = (revId: string) => {
    startTransition(async () => {
      const res = await rollbackRevisionAction(revId);
      if (res.success) {
        window.location.reload();
      } else {
        setStatusMessage(res.error || "Rollback failed.");
      }
    });
  };

  return (
    <div className="flex flex-col h-[calc(100vh-64px)] -m-6 bg-neutral-900 text-neutral-100 overflow-hidden font-sans">
      {/* ─────────────────────────────────────────────────────────────
          1. TOP NAVIGATION & STUDIO TOOLBAR
      ───────────────────────────────────────────────────────────── */}
      <header className="h-14 border-b border-neutral-800 bg-neutral-950 px-4 flex items-center justify-between shrink-0 z-30">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="text-neutral-600 hover:text-white transition-colors text-xs font-semibold"
          >
            ← Exit Studio
          </Link>
          <div className="h-4 w-px bg-neutral-800" />
          <div className="flex items-center gap-2">
            <span className="font-black text-sm tracking-wider uppercase text-white">ZEDOT</span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-neutral-800 text-neutral-200 border border-neutral-700 uppercase tracking-widest">
              Theme Studio
            </span>
          </div>
        </div>

        {/* Center: Template & Resource Context Selector */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-neutral-900 border border-neutral-800 px-3 py-1 rounded-lg">
            <span className="text-[11px] font-bold text-neutral-600 uppercase tracking-wider">Template:</span>
            <select
              value={activeTemplateId}
              onChange={(e) => {
                setActiveTemplateId(e.target.value);
                setSelectedSectionId(null);
              }}
              className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer"
            >
              <option value="home" className="bg-neutral-900">Homepage</option>
              <option value="shop" className="bg-neutral-900">Shop Hub (Departments)</option>
              <option value="products" className="bg-neutral-900">All Products (Catalog)</option>
              <option value="product-default" className="bg-neutral-900">Product: Detail</option>
              <option value="collection-default" className="bg-neutral-900">Collection: Category</option>
              <option value="cart" className="bg-neutral-900">Shopping Cart (Review)</option>
              <option value="contact" className="bg-neutral-900">Contact & Concierge</option>
              <option value="search" className="bg-neutral-900">Search Catalog</option>
              <option value="page" className="bg-neutral-900">CMS Content / Policy</option>
              <option value="new-drops" className="bg-neutral-900">New Drops (30 Days)</option>
            </select>
          </div>

          {/* Product Preview Context Switcher (When on Product Template) */}
          {activeTemplateId === "product-default" && (
            <div className="flex items-center gap-2 bg-neutral-900 border border-neutral-800 px-3 py-1 rounded-lg">
              <span className="text-[11px] font-bold text-neutral-600 uppercase tracking-wider">Previewing:</span>
              <select
                value={previewProductId}
                onChange={(e) => setPreviewProductId(e.target.value)}
                className="bg-transparent text-xs font-semibold text-white focus:outline-none max-w-[140px] truncate cursor-pointer"
              >
                {commerce.products.map((prod) => (
                  <option key={prod.id} value={prod.id} className="bg-neutral-900 text-white">
                    {prod.name}
                  </option>
                ))}
              </select>

              {/* Contextual "Edit Product" Button */}
              {previewProduct && (
                <Link
                  href={`/dashboard/products/${previewProduct.id}`}
                  target="_blank"
                  title="Edit product price, images, or variants in backend"
                  className="text-[10px] font-bold text-neutral-200 hover:text-white flex items-center gap-1 pl-1 border-l border-neutral-800"
                >
                  <Package className="w-3 h-3" /> Edit Product
                </Link>
              )}
            </div>
          )}

          {/* Viewport Resizer */}
          <div className="hidden md:flex items-center gap-1 bg-neutral-900 border border-neutral-800 p-1 rounded-lg">
            <button
              onClick={() => setViewportMode("desktop")}
              className={`p-1.5 rounded transition-colors ${
                viewportMode === "desktop" ? "bg-neutral-800 text-white" : "text-neutral-600 hover:text-white"
              }`}
              title="Desktop (100%)"
            >
              <Monitor className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewportMode("tablet")}
              className={`p-1.5 rounded transition-colors ${
                viewportMode === "tablet" ? "bg-neutral-800 text-white" : "text-neutral-600 hover:text-white"
              }`}
              title="Tablet (768px)"
            >
              <Tablet className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewportMode("mobile")}
              className={`p-1.5 rounded transition-colors ${
                viewportMode === "mobile" ? "bg-neutral-800 text-white" : "text-neutral-600 hover:text-white"
              }`}
              title="Mobile (375px)"
            >
              <Smartphone className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right Actions: Undo/Redo, Save Draft, Publish */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className="p-1.5 rounded text-neutral-600 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
            title="Undo"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            className="p-1.5 rounded text-neutral-600 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
            title="Redo"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <div className="h-4 w-px bg-neutral-800" />

          {/* Live Storefront Link */}
          <a
            href={`/s/${storeSlug}`}
            target="_blank"
            rel="noreferrer"
            className="hidden sm:flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:text-white transition-colors"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Storefront</span>
            <ExternalLink className="w-3 h-3 text-neutral-500" />
          </a>

          <button
            onClick={handleSaveDraft}
            disabled={isPending || saveStatus === "saving"}
            className="px-3 py-1.5 text-xs font-semibold rounded bg-neutral-800 hover:bg-neutral-700 text-white transition-colors flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            {saveStatus === "saving" ? "Saving..." : saveStatus === "saved" ? "Saved!" : "Save Draft"}
          </button>

          <button
            onClick={handlePublish}
            disabled={isPending || publishStatus === "publishing"}
            className="px-4 py-1.5 text-xs font-bold uppercase tracking-wider rounded bg-[#e9e9e0] hover:bg-white text-neutral-950 transition-colors shadow-xs flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {publishStatus === "publishing" ? "Deploying..." : publishStatus === "published" ? "Live!" : "Publish Live"}
          </button>
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          2. THREE-REGION WORKSPACE (LEFT TREE, CENTER VIEWPORT, RIGHT INSPECTOR)
      ───────────────────────────────────────────────────────────── */}
      <div className="flex-1 flex overflow-hidden">
        {/* LEFT SIDEBAR: Structure Tree & Design Controls */}
        <aside className="w-80 border-r border-neutral-800 bg-neutral-950 flex flex-col shrink-0 z-20">
          {/* Tab Headers */}
          <div className="flex border-b border-neutral-800 bg-neutral-900/60 p-1">
            <button
              onClick={() => setSidebarTab("structure")}
              className={`flex-1 py-1.5 text-xs font-bold rounded flex items-center justify-center gap-1.5 transition-colors ${
                sidebarTab === "structure" ? "bg-neutral-800 text-white shadow-2xs" : "text-neutral-600 hover:text-white"
              }`}
            >
              <Layers className="w-3.5 h-3.5" /> Structure
            </button>
            <button
              onClick={() => setSidebarTab("settings")}
              className={`flex-1 py-1.5 text-xs font-bold rounded flex items-center justify-center gap-1.5 transition-colors ${
                sidebarTab === "settings" ? "bg-neutral-800 text-white shadow-2xs" : "text-neutral-600 hover:text-white"
              }`}
            >
              <Sliders className="w-3.5 h-3.5" /> Theme
            </button>
            <button
              onClick={() => setSidebarTab("presets")}
              className={`flex-1 py-1.5 text-xs font-bold rounded flex items-center justify-center gap-1.5 transition-colors ${
                sidebarTab === "presets" ? "bg-neutral-800 text-white shadow-2xs" : "text-neutral-600 hover:text-white"
              }`}
            >
              <Palette className="w-3.5 h-3.5" /> Themes
            </button>
            <button
              onClick={() => setSidebarTab("history")}
              className={`py-1.5 px-2.5 text-xs font-bold rounded flex items-center justify-center transition-colors ${
                sidebarTab === "history" ? "bg-neutral-800 text-white shadow-2xs" : "text-neutral-600 hover:text-white"
              }`}
              title="Revision History"
            >
              <History className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* TAB 1: STRUCTURE TREE */}
          {sidebarTab === "structure" && (
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="p-3 border-b border-neutral-800/80 flex items-center justify-between text-xs text-neutral-600">
                <span className="font-semibold uppercase tracking-wider text-[10px]">
                  Sections ({currentTemplate.sections.length})
                </span>
                <button
                  onClick={() => setIsAddSectionModalOpen(true)}
                  className="flex items-center gap-1 text-neutral-200 hover:text-white font-bold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Section
                </button>
              </div>

              {/* Section Tree List */}
              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {currentTemplate.sections.map((sec, idx) => {
                  const isSelected = selectedSectionId === sec.id;
                  const secDef = SECTION_REGISTRY[sec.type];

                  return (
                    <div
                      key={sec.id}
                      onClick={() => setSelectedSectionId(sec.id)}
                      className={`group p-2.5 rounded-lg border text-xs flex items-center justify-between transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-neutral-800/90 border-neutral-500 text-white shadow-xs"
                          : "bg-neutral-900/50 border-neutral-800 text-neutral-700 hover:bg-neutral-800/50 hover:text-white"
                      } ${sec.disabled ? "opacity-50" : ""}`}
                    >
                      <div className="flex items-center gap-2 truncate flex-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-white shrink-0" />
                        <span className="font-semibold truncate">
                          {secDef?.name || sec.type}
                        </span>
                      </div>

                      {/* Controls on Hover/Active */}
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            moveSection(sec.id, "up");
                          }}
                          disabled={idx === 0}
                          className="p-1 hover:text-white disabled:opacity-20"
                          title="Move Up"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            moveSection(sec.id, "down");
                          }}
                          disabled={idx === currentTemplate.sections.length - 1}
                          className="p-1 hover:text-white disabled:opacity-20"
                          title="Move Down"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSectionDisabled(sec.id);
                          }}
                          className="p-1 hover:text-white"
                          title={sec.disabled ? "Enable" : "Hide"}
                        >
                          {sec.disabled ? <EyeOff className="w-3 h-3 text-amber-400" /> : <Eye className="w-3 h-3" />}
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            duplicateSection(sec.id);
                          }}
                          className="p-1 hover:text-white"
                          title="Duplicate"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteSection(sec.id);
                          }}
                          className="p-1 text-neutral-500 hover:text-red-400"
                          title="Delete"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Add Section Button Bottom */}
              <div className="p-3 border-t border-neutral-800">
                <button
                  onClick={() => setIsAddSectionModalOpen(true)}
                  className="w-full py-2 px-3 text-xs font-bold uppercase tracking-wider text-neutral-700 hover:text-white bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Section to Template
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: GLOBAL THEME SETTINGS */}
          {sidebarTab === "settings" && (
            <div className="flex-1 overflow-y-auto p-4 space-y-6 text-xs">
              {/* Colors */}
              <div className="space-y-3">
                <h4 className="font-bold text-neutral-700 uppercase tracking-wider text-[11px] pb-1 border-b border-neutral-800">
                  Global Colors
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] text-neutral-600 block mb-1">Primary Accent</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={draft.globalSettings.colors.primary}
                        onChange={(e) => updateGlobalSettings("colors.primary", e.target.value)}
                        className="w-6 h-6 rounded border-0 cursor-pointer bg-transparent"
                      />
                      <span className="font-mono text-[11px] text-neutral-700">{draft.globalSettings.colors.primary}</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] text-neutral-600 block mb-1">Background</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={draft.globalSettings.colors.background}
                        onChange={(e) => updateGlobalSettings("colors.background", e.target.value)}
                        className="w-6 h-6 rounded border-0 cursor-pointer bg-transparent"
                      />
                      <span className="font-mono text-[11px] text-neutral-700">{draft.globalSettings.colors.background}</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] text-neutral-600 block mb-1">Text Color</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={draft.globalSettings.colors.text}
                        onChange={(e) => updateGlobalSettings("colors.text", e.target.value)}
                        className="w-6 h-6 rounded border-0 cursor-pointer bg-transparent"
                      />
                      <span className="font-mono text-[11px] text-neutral-700">{draft.globalSettings.colors.text}</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] text-neutral-600 block mb-1">Sale Badge</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={draft.globalSettings.colors.saleBadge}
                        onChange={(e) => updateGlobalSettings("colors.saleBadge", e.target.value)}
                        className="w-6 h-6 rounded border-0 cursor-pointer bg-transparent"
                      />
                      <span className="font-mono text-[11px] text-neutral-700">{draft.globalSettings.colors.saleBadge}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Typography */}
              <div className="space-y-3">
                <h4 className="font-bold text-neutral-700 uppercase tracking-wider text-[11px] pb-1 border-b border-neutral-800">
                  Typography &amp; Fonts
                </h4>
                <div>
                  <label className="text-[10px] text-neutral-600 block mb-1">Heading Font Family</label>
                  <select
                    value={draft.globalSettings.typography.headingFont}
                    onChange={(e) => updateGlobalSettings("typography.headingFont", e.target.value)}
                    className="w-full bg-neutral-900 border border-neutral-800 rounded p-2 text-white"
                  >
                    <option value="Montserrat, sans-serif">Montserrat (Geometric Sans)</option>
                    <option value="'Playfair Display', serif">Playfair Display (Editorial Serif)</option>
                    <option value="'Cinzel', serif">Cinzel (Haute Luxury)</option>
                    <option value="Inter, sans-serif">Inter (Modern Clean)</option>
                  </select>
                </div>
              </div>

              {/* Buttons & Radii */}
              <div className="space-y-3">
                <h4 className="font-bold text-neutral-700 uppercase tracking-wider text-[11px] pb-1 border-b border-neutral-800">
                  Buttons &amp; Elements
                </h4>
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-neutral-600">Corner Radius:</span>
                    <span className="font-bold">{draft.globalSettings.buttons.borderRadius}px</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="24"
                    step="2"
                    value={draft.globalSettings.buttons.borderRadius}
                    onChange={(e) => updateGlobalSettings("buttons.borderRadius", Number(e.target.value))}
                    className="w-full accent-neutral-200"
                  />
                </div>
              </div>

              {/* Product Cards */}
              <div className="space-y-3">
                <h4 className="font-bold text-neutral-700 uppercase tracking-wider text-[11px] pb-1 border-b border-neutral-800">
                  Product Card Behavior
                </h4>
                <div>
                  <label className="text-[10px] text-neutral-600 block mb-1">Image Ratio</label>
                  <select
                    value={draft.globalSettings.productCards.aspectRatio}
                    onChange={(e) => updateGlobalSettings("productCards.aspectRatio", e.target.value)}
                    className="w-full bg-neutral-900 border border-neutral-800 rounded p-2 text-white"
                  >
                    <option value="3:4">3:4 (Editorial Portrait)</option>
                    <option value="1:1">1:1 (Square Standard)</option>
                    <option value="4:5">4:5 (Apparel Tall)</option>
                  </select>
                </div>

                <div className="space-y-2 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.globalSettings.productCards.showSecondImageOnHover}
                      onChange={(e) => updateGlobalSettings("productCards.showSecondImageOnHover", e.target.checked)}
                      className="rounded accent-neutral-200"
                    />
                    <span className="text-neutral-700">Show second image on hover</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.globalSettings.productCards.showQuickAdd}
                      onChange={(e) => updateGlobalSettings("productCards.showQuickAdd", e.target.checked)}
                      className="rounded accent-neutral-200"
                    />
                    <span className="text-neutral-700">Enable 1-Click Quick Add</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: FLAGSHIP THEMES GALLERY */}
          {sidebarTab === "presets" && (
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="text-xs text-neutral-600 leading-relaxed mb-1">
                Select from {AVAILABLE_THEMES.length} flagship standalone themes, including our premier <strong className="text-amber-400">Star Pro</strong> interactive engine. Switching themes updates storefront templates, palettes, and typography while <strong className="text-white">your products, catalog, and collections are never changed.</strong>
              </div>

              {AVAILABLE_THEMES.map((theme) => {
                const preset = theme.presets[0];
                const isDraftActive = draft.themeId === theme.id || draft.presetId === preset.id;
                const isLivePublished = initialDoc.published?.themeId === theme.id || initialDoc.published?.presetId === preset.id;

                return (
                  <div
                    key={theme.id}
                    className={`rounded-xl border overflow-hidden transition-all ${
                      isDraftActive
                        ? "border-neutral-500 bg-neutral-900 shadow-md ring-1 ring-white"
                        : theme.isPro
                        ? "border-amber-500/40 bg-neutral-900/80 hover:border-amber-500/70"
                        : "border-neutral-800 bg-neutral-900/60 hover:border-neutral-700"
                    }`}
                  >
                    <div className="aspect-video relative overflow-hidden bg-neutral-800">
                      <img src={theme.thumbnail} alt={theme.name} className="w-full h-full object-cover" />
                      
                      {/* Top Left: STAR PRO Badge */}
                      {theme.badge && (
                        <div className="absolute top-2 left-2 z-10 flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-neutral-950 font-black text-[9px] uppercase tracking-wider shadow-lg">
                          <Star className="w-2.5 h-2.5 fill-neutral-950" />
                          {theme.badge}
                        </div>
                      )}

                      <div className="absolute top-2 right-2 flex items-center gap-1.5">
                        {isLivePublished && (
                          <div className="px-2 py-0.5 rounded bg-white text-neutral-950 font-bold text-[9px] uppercase tracking-wider shadow-xs">
                            Active Live
                          </div>
                        )}
                        {isDraftActive && !isLivePublished && (
                          <div className="px-2 py-0.5 rounded bg-amber-500 text-neutral-950 font-bold text-[9px] uppercase tracking-wider shadow-xs">
                            In Draft
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-xs font-black uppercase tracking-wide text-white">{theme.name}</h4>
                          {theme.isStar && (
                            <span className="text-amber-400 text-xs" title="Star Pro Tier">★</span>
                          )}
                        </div>
                        <span className="text-[10px] font-mono text-neutral-500">v{theme.version}</span>
                      </div>
                      <p className="text-[11px] text-neutral-600 line-clamp-2 leading-relaxed">{theme.description}</p>
                      
                      {/* Color Palette & Font Previews */}
                      <div className="flex items-center gap-2 pt-1 border-t border-neutral-800">
                        <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider">Palette:</span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-neutral-700 shrink-0"
                            style={{ backgroundColor: preset.globalSettings.colors.primary }}
                            title="Primary"
                          />
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-neutral-700 shrink-0"
                            style={{ backgroundColor: preset.globalSettings.colors.accent }}
                            title="Accent"
                          />
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-neutral-700 shrink-0"
                            style={{ backgroundColor: preset.globalSettings.colors.background }}
                            title="Background"
                          />
                        </div>
                        <span className="text-[10px] text-neutral-600 ml-auto font-medium">
                          {preset.globalSettings.typography.headingFont.split(",")[0]}
                        </span>
                      </div>

                      {/* Action Buttons */}
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          onClick={() => handleApplyPreset(preset.id)}
                          disabled={isDraftActive}
                          className={`py-1.5 text-[11px] font-bold uppercase tracking-wider rounded transition-colors ${
                            isDraftActive
                              ? "bg-neutral-800 text-neutral-500 cursor-default"
                              : "bg-neutral-800 hover:bg-neutral-700 text-white border border-neutral-700"
                          }`}
                        >
                          {isDraftActive ? "In Editor" : "Load Draft"}
                        </button>
                        <button
                          onClick={() => handleActivateTheme(theme.id)}
                          disabled={isLivePublished || publishStatus === "publishing"}
                          className={`py-1.5 text-[11px] font-bold uppercase tracking-wider rounded transition-colors flex items-center justify-center gap-1 ${
                            isLivePublished
                              ? "bg-neutral-800 text-neutral-600 border border-neutral-700 cursor-default"
                              : "bg-[#e9e9e0] hover:bg-white text-neutral-950 shadow-xs"
                          }`}
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>{isLivePublished ? "Active Live" : "Publish Live"}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 4: REVISION HISTORY */}
          {sidebarTab === "history" && (
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <h4 className="font-bold text-neutral-700 uppercase tracking-wider text-[11px] pb-1 border-b border-neutral-800">
                Published Revisions
              </h4>
              {(!initialDoc.history || initialDoc.history.length === 0) ? (
                <div className="py-12 text-center text-xs text-neutral-500">
                  No previous publish revisions recorded yet.
                </div>
              ) : (
                initialDoc.history.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-3 rounded-lg border border-neutral-800 bg-neutral-900/60 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span suppressHydrationWarning className="font-bold text-white text-[11px]">
                        {new Date(rev.createdAt).toLocaleDateString()} at {new Date(rev.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                      <span className="text-[10px] text-neutral-500 font-mono">v{rev.state?.version || 1}</span>
                    </div>
                    <p className="text-neutral-600 text-[11px]">{rev.note}</p>
                    <button
                      onClick={() => handleRollback(rev.id)}
                      className="text-[10px] font-bold text-amber-400 hover:text-amber-300 uppercase tracking-wider pt-1 block"
                    >
                      ↩ Revert Storefront to This Version
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </aside>

        {/* ─────────────────────────────────────────────────────────────
            CENTER VIEWPORT: LIVE MULTI-DEVICE STOREFRONT PREVIEW
        ───────────────────────────────────────────────────────────── */}
        <main className="flex-1 bg-neutral-950/60 flex items-center justify-center p-4 overflow-auto">
          <div
            className={`transition-all duration-300 bg-white rounded-lg shadow-2xl overflow-y-auto h-full border border-neutral-800 ${
              viewportMode === "mobile"
                ? "w-[375px] max-w-full"
                : viewportMode === "tablet"
                ? "w-[768px] max-w-full"
                : "w-full max-w-[1400px]"
            }`}
          >
            <StorefrontTemplate
              template={currentTemplate}
              globalSettings={draft.globalSettings}
              commerce={commerce}
              product={previewProduct}
              isEditorMode={true}
              selectedSectionId={selectedSectionId}
              onSelectSection={(secId) => {
                setSelectedSectionId(secId);
                setSidebarTab("structure");
              }}
            />
          </div>
        </main>

        {/* ─────────────────────────────────────────────────────────────
            RIGHT INSPECTOR: CONTEXTUAL SECTION SETTINGS PANEL
        ───────────────────────────────────────────────────────────── */}
        <aside className="w-84 border-l border-neutral-800 bg-neutral-950 flex flex-col shrink-0 z-20 overflow-hidden">
          {selectedSection ? (
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Header */}
              <div className="p-3 border-b border-neutral-800 bg-neutral-900 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold text-neutral-200 uppercase tracking-wider block">
                    Inspecting Section
                  </span>
                  <h3 className="text-xs font-bold text-white">
                    {SECTION_REGISTRY[selectedSection.type]?.name || selectedSection.type}
                  </h3>
                </div>
                <button
                  onClick={() => setSelectedSectionId(null)}
                  className="p-1 text-neutral-600 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Dynamic Field Form from Schema */}
              <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
                {SECTION_REGISTRY[selectedSection.type]?.settings.map((field) => {
                  const val = selectedSection.settings[field.id] ?? field.default;

                  return (
                    <div key={field.id} className="space-y-1.5">
                      <label className="text-[11px] font-bold text-neutral-700 block">
                        {field.label}
                      </label>

                      {/* Text Input */}
                      {field.type === "text" && (
                        <input
                          type="text"
                          value={val || ""}
                          onChange={(e) => updateSectionSettings(selectedSection.id, { [field.id]: e.target.value })}
                          className="w-full bg-neutral-900 border border-neutral-800 rounded px-2.5 py-1.5 text-white focus:outline-none focus:border-neutral-500 text-xs"
                        />
                      )}

                      {/* Textarea */}
                      {field.type === "textarea" && (
                        <textarea
                          rows={3}
                          value={val || ""}
                          onChange={(e) => updateSectionSettings(selectedSection.id, { [field.id]: e.target.value })}
                          className="w-full bg-neutral-900 border border-neutral-800 rounded px-2.5 py-1.5 text-white focus:outline-none focus:border-neutral-500 text-xs resize-none"
                        />
                      )}

                      {/* Range Slider */}
                      {field.type === "range" && (
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px] text-neutral-600">
                            <span>Value</span>
                            <span className="font-bold text-white">{val}</span>
                          </div>
                          <input
                            type="range"
                            min={field.min ?? 0}
                            max={field.max ?? 100}
                            step={field.step ?? 1}
                            value={val}
                            onChange={(e) => updateSectionSettings(selectedSection.id, { [field.id]: Number(e.target.value) })}
                            className="w-full accent-neutral-200"
                          />
                        </div>
                      )}

                      {/* Select Dropdown */}
                      {field.type === "select" && (
                        <select
                          value={val}
                          onChange={(e) => updateSectionSettings(selectedSection.id, { [field.id]: e.target.value })}
                          className="w-full bg-neutral-900 border border-neutral-800 rounded px-2.5 py-1.5 text-white focus:outline-none focus:border-neutral-500 text-xs"
                        >
                          {field.options?.map((opt) => (
                            <option key={opt.value} value={opt.value} className="bg-neutral-900">
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      )}

                      {/* Toggle */}
                      {field.type === "toggle" && (
                        <label className="flex items-center gap-2 cursor-pointer pt-1">
                          <input
                            type="checkbox"
                            checked={Boolean(val)}
                            onChange={(e) => updateSectionSettings(selectedSection.id, { [field.id]: e.target.checked })}
                            className="rounded accent-neutral-200"
                          />
                          <span className="text-neutral-700 text-xs">{field.label}</span>
                        </label>
                      )}

                      {/* Color Picker */}
                      {field.type === "color" && (
                        <div className="flex items-center gap-2 pt-1">
                          <input
                            type="color"
                            value={val}
                            onChange={(e) => updateSectionSettings(selectedSection.id, { [field.id]: e.target.value })}
                            className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                          />
                          <span className="font-mono text-xs text-neutral-700">{val}</span>
                        </div>
                      )}

                      {/* Image URL Input */}
                      {field.type === "image" && (
                        <input
                          type="text"
                          value={val || ""}
                          placeholder="https://..."
                          onChange={(e) => updateSectionSettings(selectedSection.id, { [field.id]: e.target.value })}
                          className="w-full bg-neutral-900 border border-neutral-800 rounded px-2.5 py-1.5 text-white text-xs font-mono"
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Bottom Section Actions */}
              <div className="p-3 border-t border-neutral-800 bg-neutral-900 flex items-center justify-between">
                <button
                  onClick={() => duplicateSection(selectedSection.id)}
                  className="text-xs font-semibold text-neutral-700 hover:text-white flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" /> Duplicate
                </button>
                <button
                  onClick={() => deleteSection(selectedSection.id)}
                  className="text-xs font-semibold text-red-400 hover:text-red-700 flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-neutral-500 space-y-2">
              <Sliders className="w-8 h-8 text-neutral-600 stroke-[1.5]" />
              <p className="text-xs font-bold text-neutral-600">No Section Selected</p>
              <p className="text-[11px] text-neutral-600 max-w-[200px]">
                Click any section in the preview or select one from the Structure tree to inspect its settings.
              </p>
            </div>
          )}
        </aside>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          3. ADD SECTION MODAL PICKER
      ───────────────────────────────────────────────────────────── */}
      {isAddSectionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl p-6 space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
              <div>
                <h3 className="text-base font-bold text-white">Add Section</h3>
                <p className="text-xs text-neutral-600">
                  Select a commerce-native section to insert into your template.
                </p>
              </div>
              <button
                onClick={() => setIsAddSectionModalOpen(false)}
                className="text-neutral-600 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto pr-1">
              {Object.values(SECTION_REGISTRY)
                .filter((sec) => !sec.allowedTemplates || sec.allowedTemplates.includes(currentTemplate.type))
                .map((sec) => (
                  <button
                    key={sec.type}
                    onClick={() => addSection(sec.type)}
                    className="p-3.5 rounded-xl border border-neutral-800 bg-neutral-950/60 hover:bg-neutral-800/80 hover:border-neutral-500 text-left transition-all group flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-xs text-white group-hover:text-neutral-200 transition-colors">
                          {sec.name}
                        </span>
                        <span className="text-[10px] font-mono uppercase text-neutral-500">
                          {sec.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-neutral-600 line-clamp-2 leading-relaxed">
                        {sec.description}
                      </p>
                    </div>
                    <span className="text-[10px] font-bold text-neutral-200 uppercase tracking-wider mt-2 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                      + Insert Section
                    </span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          4. PRESET APPLICATION CONFIRMATION MODAL
      ───────────────────────────────────────────────────────────── */}
      {presetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
          <div className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-neutral-200" /> Apply Theme Preset
            </h3>
            <div className="text-xs text-neutral-700 space-y-2 leading-relaxed">
              <p>
                Applying this preset will update the storefront layout, section order, fonts, and colors to match the chosen aesthetic.
              </p>
              <div className="p-3 rounded-lg bg-neutral-800/80 border border-neutral-700 text-neutral-200 font-semibold">
                ✓ Your commerce data (products, prices, categories, inventory) will remain completely untouched.
              </div>
            </div>
            <div className="pt-2 flex justify-end gap-3">
              <button
                onClick={() => setPresetModal(null)}
                className="px-4 py-2 text-xs font-semibold text-neutral-600 hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={() => handleApplyPreset(presetModal)}
                className="px-5 py-2 text-xs font-bold uppercase tracking-wider bg-white text-black rounded hover:bg-neutral-200 transition-colors"
              >
                Confirm &amp; Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
