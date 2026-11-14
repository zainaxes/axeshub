"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import grapesjs, { type Editor, type Component } from "grapesjs";
import "grapesjs/dist/css/grapes.min.css";
import "./grapes-studio.css";
import gjsBlocksBasic from "grapesjs-blocks-basic";
import gjsPluginForms from "grapesjs-plugin-forms";
import gjsCustomCode from "grapesjs-custom-code";
import { confirmDialog } from "@/components/ui/feedback";
import {
  ArrowLeft,
  Monitor,
  Tablet,
  Smartphone,
  Undo2,
  Redo2,
  Code2,
  Save,
  Rocket,
  ExternalLink,
  Terminal,
  Layers,
  LayoutGrid,
  Sliders,
  Settings2,
  Plus,
  SquareDashedBottom,
  Loader2,
  Check,
  X,
  Trash2,
} from "lucide-react";
import { getEcommerceBlockPresets } from "./ecommerce-blocks";
import { AxesAgentWorkspace } from "@/components/axes-agent/AxesAgentWorkspace";
import type { BuilderCanvasPatch } from "@/lib/axes-agent/agent-engine";

interface SelectedElementSummary {
  tagName: string;
  classes: string[];
  html: string;
}

interface GrapesStudioProps {
  storeName: string;
  storeSlug: string;
  initialSlug?: string;
  backHref?: string;
}

interface PageSummaryItem {
  id: string;
  pageName: string;
  pageSlug: string;
  isPublished: boolean;
}

export function GrapesStudio({
  storeName,
  storeSlug,
  initialSlug = "home",
  backHref = "/dashboard",
}: GrapesStudioProps) {
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const blocksHostRef = useRef<HTMLDivElement>(null);
  const layersHostRef = useRef<HTMLDivElement>(null);
  const stylesHostRef = useRef<HTMLDivElement>(null);
  const traitsHostRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<Editor | null>(null);

  const [currentSlug, setCurrentSlug] = useState(initialSlug);
  const [currentTitle, setCurrentTitle] = useState(
    initialSlug === "home" ? "Home" : initialSlug
  );
  const [pages, setPages] = useState<PageSummaryItem[]>([]);
  const [isPublished, setIsPublished] = useState(false);

  const [leftTab, setLeftTab] = useState<"blocks" | "layers">("blocks");
  const [rightTab, setRightTab] = useState<"styles" | "traits">("styles");
  const [agentOpen, setAgentOpen] = useState(false);
  const [agentExpanded, setAgentExpanded] = useState(false);
  const [device, setDevice] = useState<"Desktop" | "Tablet" | "Mobile">("Desktop");
  const [showOutlines, setShowOutlines] = useState(true);
  const [selectedElement, setSelectedElement] =
    useState<SelectedElementSummary | null>(null);

  const [isLoadingPage, setIsLoadingPage] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Code Inspector Modal
  const [codeModalOpen, setCodeModalOpen] = useState(false);
  const [rawHtml, setRawHtml] = useState("");
  const [rawCss, setRawCss] = useState("");

  // New Page Modal
  const [newPageModalOpen, setNewPageModalOpen] = useState(false);
  const [newPageName, setNewPageName] = useState("");

  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const loadPageData = useCallback(
    async (slugToLoad: string, editor: Editor) => {
      setIsLoadingPage(true);
      try {
        const res = await fetch(
          `/api/builder/pages?slug=${encodeURIComponent(slugToLoad)}`
        );
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || "Failed to load page.");
        }

        setPages(
          (data.pages || []).map((p: any) => ({
            id: p.id,
            pageName: p.pageName,
            pageSlug: p.pageSlug,
            isPublished: Boolean(p.isPublished),
          }))
        );

        const page = data.page;
        setCurrentSlug(page.pageSlug);
        setCurrentTitle(page.pageName);
        setIsPublished(Boolean(page.isPublished));

        if (page.projectData && typeof page.projectData === "object") {
          editor.loadProjectData(page.projectData);
        } else if (page.html) {
          editor.setComponents(page.html);
          editor.setStyle(page.css || "");
        } else {
          // Starter luxury hero if brand new empty page
          const starter = getEcommerceBlockPresets(storeSlug)[0];
          editor.setComponents(starter?.content || "<section class='p-12 text-center'><h1>New Page</h1></section>");
          editor.setStyle("");
        }
      } catch (err) {
        notify(err instanceof Error ? err.message : "Error loading page");
      } finally {
        setIsLoadingPage(false);
      }
    },
    [notify, storeSlug]
  );

  useEffect(() => {
    if (
      !canvasHostRef.current ||
      !blocksHostRef.current ||
      !layersHostRef.current ||
      !stylesHostRef.current ||
      !traitsHostRef.current
    ) {
      return;
    }

    const editor = grapesjs.init({
      container: canvasHostRef.current,
      height: "100%",
      width: "auto",
      fromElement: false,
      storageManager: false,
      plugins: [gjsBlocksBasic, gjsPluginForms, gjsCustomCode],
      pluginsOpts: {
        [gjsBlocksBasic as any]: { flexGrid: true },
        [gjsPluginForms as any]: {},
        [gjsCustomCode as any]: {},
      },
      ...({ allowScripts: true } as any),
      showOffsets: true,
      noticeOnUnload: false,
      panels: { defaults: [] },
      blockManager: {
        appendTo: blocksHostRef.current,
      },
      layerManager: {
        appendTo: layersHostRef.current,
      },
      styleManager: {
        appendTo: stylesHostRef.current,
        sectors: [
          {
            name: "Layout & Flex",
            open: true,
            properties: [
              "display",
              "flex-direction",
              "justify-content",
              "align-items",
              "flex-wrap",
              "gap",
            ],
          },
          {
            name: "Spacing & Sizing",
            open: false,
            properties: [
              "width",
              "max-width",
              "height",
              "min-height",
              "margin",
              "padding",
            ],
          },
          {
            name: "Typography",
            open: false,
            properties: [
              {
                property: "font-family",
                type: "select",
                options: [
                  { id: "Inter, sans-serif", label: "Inter" },
                  { id: "'Playfair Display', serif", label: "Playfair Display" },
                  { id: "'Cormorant Garamond', serif", label: "Cormorant Garamond" },
                  { id: "'Plus Jakarta Sans', sans-serif", label: "Plus Jakarta Sans" },
                  { id: "'Space Grotesk', sans-serif", label: "Space Grotesk" },
                  { id: "'Syne', sans-serif", label: "Syne" },
                  { id: "'Outfit', sans-serif", label: "Outfit" },
                  { id: "'DM Sans', sans-serif", label: "DM Sans" },
                ],
              },
              "font-size",
              "font-weight",
              "letter-spacing",
              "line-height",
              "color",
              "text-align",
              "text-transform",
            ],
          },
          {
            name: "Background & Borders",
            open: false,
            properties: [
              "background-color",
              "border-radius",
              "border",
            ],
          },
          {
            name: "Effects",
            open: false,
            properties: ["opacity", "box-shadow", "cursor", "transition"],
          },
        ],
      },
      traitManager: {
        appendTo: traitsHostRef.current,
      },
      deviceManager: {
        devices: [
          { name: "Desktop", width: "" },
          { name: "Tablet", width: "768px", widthMedia: "992px" },
          { name: "Mobile", width: "375px", widthMedia: "480px" },
        ],
      },
      canvas: {
        styles: [
          "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=DM+Sans:wght@400;500;700&family=Inter:wght@300;400;500;600;700&family=Outfit:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&family=Syne:wght@500;600;700;800&display=swap",
        ],
        scripts: ["https://cdn.tailwindcss.com"],
      },
    });

    // Register rich Ecommerce & Luxury blocks
    const blocks = getEcommerceBlockPresets(storeSlug);
    blocks.forEach((b) => {
      editor.BlockManager.add(b.id, {
        label: b.label,
        category: b.category,
        content: b.content,
      });
    });

    const syncSelection = (comp: Component | undefined) => {
      if (!comp || comp.is("wrapper")) {
        setSelectedElement(null);
        return;
      }
      setSelectedElement({
        tagName: comp.get("tagName") || "div",
        classes: comp.getClasses(),
        html: comp.toHTML(),
      });
    };

    editor.on("component:selected", (comp: Component) => syncSelection(comp));
    editor.on("component:deselected", () => {
      const sel = editor.getSelected();
      syncSelection(sel);
    });

    editor.runCommand("core:component-outline");
    editorRef.current = editor;
    loadPageData(initialSlug, editor);

    return () => {
      editor.destroy();
      editorRef.current = null;
    };
  }, [initialSlug, loadPageData, storeSlug]);

  function handleSwitchDevice(next: "Desktop" | "Tablet" | "Mobile") {
    setDevice(next);
    editorRef.current?.setDevice(next);
  }

  function handleToggleOutlines() {
    const editor = editorRef.current;
    if (!editor) return;
    if (showOutlines) {
      editor.stopCommand("core:component-outline");
      setShowOutlines(false);
    } else {
      editor.runCommand("core:component-outline");
      setShowOutlines(true);
    }
  }

  function handleOpenCodeEditor() {
    const editor = editorRef.current;
    if (!editor) return;
    setRawHtml(editor.getHtml());
    setRawCss(editor.getCss() || "");
    setCodeModalOpen(true);
  }

  function handleApplyRawCode() {
    const editor = editorRef.current;
    if (!editor) return;
    editor.setComponents(rawHtml);
    editor.setStyle(rawCss);
    setCodeModalOpen(false);
    notify("Custom HTML & CSS applied to canvas.");
  }

  async function handleSaveDraft() {
    const editor = editorRef.current;
    if (!editor) return;
    setIsSaving(true);
    try {
      const res = await fetch("/api/builder/pages/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: currentSlug,
          title: currentTitle,
          projectData: editor.getProjectData(),
          html: editor.getHtml(),
          css: editor.getCss() || "",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Save failed.");
      notify("Draft saved.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to save draft.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handlePublish() {
    const editor = editorRef.current;
    if (!editor) return;
    setIsPublishing(true);
    try {
      const res = await fetch("/api/builder/pages/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: currentSlug,
          title: currentTitle,
          projectData: editor.getProjectData(),
          html: editor.getHtml(),
          css: editor.getCss() || "",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Publish failed.");
      setIsPublished(true);
      notify("Published live to storefront!");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Publish failed.");
    } finally {
      setIsPublishing(false);
    }
  }

  function handleApplyAxesPatch(patch: BuilderCanvasPatch) {
    const editor = editorRef.current;

    // Inject per-store external libraries into the GrapesJS canvas iframe when provided
    if (editor && patch.externalLibraries && patch.externalLibraries.length > 0) {
      try {
        const frameDoc = editor.Canvas.getDocument();
        if (frameDoc) {
          for (const url of patch.externalLibraries) {
            if (url.endsWith(".css")) {
              const link = frameDoc.createElement("link");
              link.rel = "stylesheet";
              link.href = url;
              frameDoc.head.appendChild(link);
            } else {
              const script = frameDoc.createElement("script");
              script.src = url;
              frameDoc.body.appendChild(script);
            }
          }
        }
      } catch {
        // Non-fatal
      }
    }

    // If multi-page store was created/updated in DB, refresh pages list & load target page
    if (patch.pagesUpdated && patch.pagesUpdated.length > 0 && editor) {
      void loadPageData(patch.targetSlug || currentSlug, editor);
      notify(`Axes Agent updated ${patch.pagesUpdated.length} page(s).`);
      return;
    }

    if (!editor) return;
    const selected = editor.getSelected();

    if (patch.action === "update_styles" && patch.stylePatch && selected) {
      selected.addStyle(patch.stylePatch);
      if (patch.css) {
        editor.Css.addRules(patch.css);
      }
      notify("Axes Agent updated selected element styles.");
      return;
    }

    if (patch.action === "replace_selected" && patch.html && selected && !selected.is("wrapper")) {
      const replaced = selected.replaceWith(patch.html);
      if (Array.isArray(replaced) && replaced[0]) {
        editor.select(replaced[0]);
      }
      if (patch.css) {
        editor.Css.addRules(patch.css);
      }
      notify("Axes Agent updated selected component.");
      return;
    }

    if (patch.action === "insert_section" && patch.html) {
      const added = editor.addComponents(patch.html);
      if (Array.isArray(added) && added[0]) {
        editor.select(added[0]);
      }
      if (patch.css) {
        editor.Css.addRules(patch.css);
      }
      notify("Axes Agent added new section.");
      return;
    }

    if (patch.html) {
      editor.setComponents(patch.html);
      editor.setStyle(patch.css || "");
      notify("Axes Agent applied full page design.");
    }
  }

  function handleCreatePage(e: React.FormEvent) {
    e.preventDefault();
    const cleanedSlug = newPageName
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-|-$/g, "");
    if (!cleanedSlug || !editorRef.current) return;

    const title = newPageName.trim();
    setNewPageModalOpen(false);
    setNewPageName("");
    setCurrentSlug(cleanedSlug);
    setCurrentTitle(title);
    setIsPublished(false);
    setPages((prev) =>
      prev.some((p) => p.pageSlug === cleanedSlug)
        ? prev
        : [...prev, { id: cleanedSlug, pageName: title, pageSlug: cleanedSlug, isPublished: false }]
    );
    editorRef.current.setComponents(
      `<section class="py-24 px-8 text-center bg-white text-neutral-900"><h1 style="font-family:'Playfair Display',serif;" class="text-4xl font-semibold mb-4">${title}</h1><p class="text-neutral-500">Start designing with blocks, code, or Axes Agent.</p></section>`
    );
    editorRef.current.setStyle("");
  }

  const liveUrl =
    currentSlug === "home"
      ? `/s/${storeSlug}`
      : `/s/${storeSlug}/pages/${currentSlug}`;

  return (
    <div className="axes-gjs-studio flex flex-col h-screen w-full bg-[#c8c2cf] text-[#000000] overflow-hidden">
      {/* Top Studio Bar */}
      <header className="h-12 shrink-0 border-b border-[#a59cb0] bg-[#bbb4c4] px-3 flex items-center justify-between gap-3">
        {/* Left: Back + Store + Page Switcher */}
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href={backHref}
            className="h-8 px-2.5 rounded-md bg-[#d6d1dc] hover:bg-[#e1dde7] border border-[#968da3] text-xs text-[#000000] inline-flex items-center gap-1.5 shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Dashboard</span>
          </Link>

          <div className="h-4 w-px bg-[#968da3]" />

          <span className="text-xs font-semibold text-[#000000] truncate max-w-[140px] hidden md:inline">
            {storeName}
          </span>

          <select
            value={currentSlug}
            onChange={(e) => {
              if (editorRef.current) {
                loadPageData(e.target.value, editorRef.current);
              }
            }}
            className="h-8 rounded-md bg-[#e1dde7] border border-[#968da3] px-2.5 text-xs text-[#000000] focus:outline-none focus:border-[#1e3f20]"
          >
            {pages.map((p) => (
              <option key={p.pageSlug} value={p.pageSlug}>
                /{p.pageSlug} {p.isPublished ? "• Live" : "• Draft"}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setNewPageModalOpen(true)}
            title="Create new page"
            className="h-8 px-2 rounded-md bg-[#d6d1dc] hover:bg-[#e1dde7] border border-[#968da3] text-xs text-[#000000] inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">New Page</span>
          </button>
        </div>

        {/* Center: Devices & Canvas Tools */}
        <div className="flex items-center gap-1 bg-[#d6d1dc] p-1 rounded-lg border border-[#968da3]">
          {(
            [
              { id: "Desktop", icon: Monitor },
              { id: "Tablet", icon: Tablet },
              { id: "Mobile", icon: Smartphone },
            ] as const
          ).map((d) => {
            const Icon = d.icon;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => handleSwitchDevice(d.id)}
                title={d.id}
                className={`p-1.5 rounded cursor-pointer transition-colors ${
                  device === d.id
                    ? "bg-[#1e3f20] text-[#e1dde7]"
                    : "text-[#1f1c24] hover:text-[#000000] hover:bg-[#c8c2cf]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}

          <div className="w-px h-4 bg-[#968da3] mx-1" />

          <button
            type="button"
            onClick={() => editorRef.current?.UndoManager.undo()}
            title="Undo"
            className="p-1.5 rounded text-[#1f1c24] hover:text-[#000000] cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editorRef.current?.UndoManager.redo()}
            title="Redo"
            className="p-1.5 rounded text-[#1f1c24] hover:text-[#000000] cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleToggleOutlines}
            title="Toggle element outlines"
            className={`p-1.5 rounded cursor-pointer ${
              showOutlines ? "text-[#1e3f20] bg-[#c1d3c1]" : "text-[#1f1c24] hover:text-[#000000]"
            }`}
          >
            <SquareDashedBottom className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleOpenCodeEditor}
            title="Edit Raw HTML & CSS"
            className="px-2 py-1 rounded text-xs text-[#000000] hover:bg-[#c8c2cf] inline-flex items-center gap-1 cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5 text-[#1e3f20]" />
            <span className="hidden md:inline">Code</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              const ok = await confirmDialog({
                title: "Clear page canvas",
                message: "Clear all elements and styles from the current page canvas?",
                confirmLabel: "Clear canvas",
                destructive: true,
              });
              if (ok) {
                editorRef.current?.setComponents("");
                editorRef.current?.setStyle("");
              }
            }}
            title="Clear canvas"
            className="p-1.5 rounded text-[#1f1c24] hover:text-[#7f1d1d] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right: Axes Agent + Save + Publish + Live Link */}
        <div className="flex items-center gap-2 shrink-0">
          {toastMsg && (
            <span className="hidden xl:inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-[#c1d3c1] text-[#1e3f20] border border-[#87a987]">
              <Check className="w-3 h-3" />
              {toastMsg}
            </span>
          )}

          <button
            type="button"
            onClick={() => setAgentOpen((o) => !o)}
            className={`h-8 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
              agentOpen
                ? "bg-[#1e3f20] border-[#1e3f20] text-[#e1dde7]"
                : "bg-[#d6d1dc] border-[#968da3] text-[#000000] hover:bg-[#c1d3c1] hover:border-[#87a987]"
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Axes Agent</span>
          </button>

          <button
            type="button"
            onClick={handleSaveDraft}
            disabled={isSaving}
            className="h-8 px-3 rounded-md bg-[#d6d1dc] hover:bg-[#e1dde7] border border-[#968da3] text-xs font-medium text-[#000000] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Save</span>
          </button>

          <button
            type="button"
            onClick={handlePublish}
            disabled={isPublishing}
            className="h-8 px-3.5 rounded-md bg-[#1e3f20] hover:bg-[#142c16] text-[#e1dde7] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isPublishing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Rocket className="w-3.5 h-3.5" />
            )}
            <span>{isPublished ? "Update Live" : "Publish"}</span>
          </button>

          <a
            href={liveUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open live page"
            className="h-8 w-8 rounded-md bg-[#d6d1dc] hover:bg-[#e1dde7] border border-[#968da3] text-[#000000] inline-flex items-center justify-center"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </header>

      {/* Main 3-Pane Studio */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Sidebar: Blocks & Layers */}
        <aside className="w-60 shrink-0 border-r border-[#a59cb0] bg-[#bbb4c4] flex flex-col min-h-0">
          <div className="grid grid-cols-2 border-b border-[#a59cb0] bg-[#c8c2cf] shrink-0">
            <button
              type="button"
              onClick={() => setLeftTab("blocks")}
              className={`h-9 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer border-b-2 ${
                leftTab === "blocks"
                  ? "border-[#1e3f20] text-[#000000] bg-[#d6d1dc]"
                  : "border-transparent text-[#3d3745] hover:text-[#000000]"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Blocks
            </button>
            <button
              type="button"
              onClick={() => setLeftTab("layers")}
              className={`h-9 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer border-b-2 ${
                leftTab === "layers"
                  ? "border-[#1e3f20] text-[#000000] bg-[#d6d1dc]"
                  : "border-transparent text-[#3d3745] hover:text-[#000000]"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Layers
            </button>
          </div>
          <div className="flex-1 overflow-y-auto relative">
            <div
              ref={blocksHostRef}
              className={leftTab === "blocks" ? "block" : "hidden"}
            />
            <div
              ref={layersHostRef}
              className={leftTab === "layers" ? "block" : "hidden"}
            />
          </div>
        </aside>

        {/* Center Canvas */}
        <main className="flex-1 relative bg-[#c8c2cf] min-w-0 min-h-0">
          {isLoadingPage && (
            <div className="absolute inset-0 z-20 bg-[#c8c2cf]/85 backdrop-blur-sm flex items-center justify-center gap-2 text-xs text-[#000000]">
              <Loader2 className="w-4 h-4 animate-spin text-[#1e3f20]" />
              Loading studio canvas...
            </div>
          )}
          <div ref={canvasHostRef} className="w-full h-full" />
        </main>

        {/* Right Sidebar: Styles + Properties (clean manual workspace) */}
        <aside className="w-80 shrink-0 border-l border-[#a59cb0] bg-[#bbb4c4] flex flex-col min-h-0">
          <div className="grid grid-cols-2 border-b border-[#a59cb0] bg-[#c8c2cf] shrink-0">
            <button
              type="button"
              onClick={() => setRightTab("styles")}
              className={`h-9 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer border-b-2 ${
                rightTab === "styles"
                  ? "border-[#1e3f20] text-[#000000] bg-[#d6d1dc]"
                  : "border-transparent text-[#3d3745] hover:text-[#000000]"
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              Styles
            </button>
            <button
              type="button"
              onClick={() => setRightTab("traits")}
              className={`h-9 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer border-b-2 ${
                rightTab === "traits"
                  ? "border-[#1e3f20] text-[#000000] bg-[#d6d1dc]"
                  : "border-transparent text-[#3d3745] hover:text-[#000000]"
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" />
              Props
            </button>
          </div>

          <div className="flex-1 overflow-hidden min-h-0">
            <div
              ref={stylesHostRef}
              className={rightTab === "styles" ? "block h-full overflow-y-auto" : "hidden"}
            />
            <div
              ref={traitsHostRef}
              className={rightTab === "traits" ? "block h-full overflow-y-auto p-2" : "hidden"}
            />
          </div>
        </aside>

        {/* On-Demand Top-Bar Triggered Axes Agent Panel (Sidebar or Expanded) */}
        {agentOpen && (
          <div
            className={
              agentExpanded
                ? "fixed inset-4 z-50 rounded-2xl border border-[#968da3] bg-[#d6d1dc] shadow-2xl overflow-hidden"
                : "w-[420px] shrink-0 border-l border-[#a59cb0] bg-[#d6d1dc] flex flex-col min-h-0"
            }
          >
            <AxesAgentWorkspace
              storeName={storeName}
              storeSlug={storeSlug}
              variant={agentExpanded ? "builder-expanded" : "builder-sidebar"}
              onMinimize={() => {
                setAgentExpanded(false);
                setAgentOpen(false);
              }}
              onToggleExpandBuilder={() => setAgentExpanded((e) => !e)}
              builderContext={{
                inBuilder: true,
                pageSlug: currentSlug,
                pageTitle: currentTitle,
                currentHtml: editorRef.current?.getHtml() || "",
                selectedElement,
              }}
              onApplyBuilderPatch={handleApplyAxesPatch}
            />
          </div>
        )}
      </div>

      {/* Raw HTML / CSS Code Modal */}
      {codeModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-5xl h-[82vh] bg-[#d6d1dc] border border-[#968da3] rounded-xl flex flex-col overflow-hidden shadow-2xl text-[#000000]">
            <div className="px-4 py-3 border-b border-[#a59cb0] bg-[#bbb4c4] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 text-[#1e3f20]" />
                <h3 className="text-sm font-semibold">Custom HTML &amp; CSS Inspector</h3>
              </div>
              <button
                type="button"
                onClick={() => setCodeModalOpen(false)}
                className="p-1 text-[#3d3745] hover:text-[#000000] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 grid md:grid-cols-2 gap-0 min-h-0">
              <div className="flex flex-col border-r border-[#a59cb0] min-h-0">
                <div className="px-3 py-1.5 bg-[#bbb4c4] border-b border-[#a59cb0] text-[11px] font-mono text-[#1f1c24]">
                  HTML Markup
                </div>
                <textarea
                  value={rawHtml}
                  onChange={(e) => setRawHtml(e.target.value)}
                  spellCheck={false}
                  className="flex-1 w-full bg-[#e1dde7] p-3 font-mono text-xs text-[#000000] focus:outline-none resize-none"
                />
              </div>
              <div className="flex flex-col min-h-0">
                <div className="px-3 py-1.5 bg-[#bbb4c4] border-b border-[#a59cb0] text-[11px] font-mono text-[#1f1c24]">
                  CSS Stylesheet
                </div>
                <textarea
                  value={rawCss}
                  onChange={(e) => setRawCss(e.target.value)}
                  spellCheck={false}
                  className="flex-1 w-full bg-[#e1dde7] p-3 font-mono text-xs text-[#1e3f20] focus:outline-none resize-none"
                />
              </div>
            </div>
            <div className="px-4 py-3 border-t border-[#a59cb0] flex items-center justify-end gap-2 bg-[#bbb4c4]">
              <button
                type="button"
                onClick={() => setCodeModalOpen(false)}
                className="h-8 px-3 rounded-md bg-[#d6d1dc] hover:bg-[#c8c2cf] border border-[#968da3] text-xs text-[#000000] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyRawCode}
                className="h-8 px-4 rounded-md bg-[#1e3f20] hover:bg-[#142c16] text-[#e1dde7] text-xs font-semibold cursor-pointer"
              >
                Apply Code to Canvas
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Page Modal */}
      {newPageModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreatePage}
            className="w-full max-w-sm bg-[#d6d1dc] border border-[#968da3] rounded-xl p-5 space-y-4 shadow-2xl text-[#000000]"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Create Store Page</h3>
              <button
                type="button"
                onClick={() => setNewPageModalOpen(false)}
                className="text-[#3d3745] hover:text-[#000000] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs text-[#1f1c24] mb-1.5">
                Page Title (e.g. Lookbook, About Us, VIP Drop)
              </label>
              <input
                type="text"
                autoFocus
                required
                value={newPageName}
                onChange={(e) => setNewPageName(e.target.value)}
                placeholder="Summer Lookbook"
                className="w-full h-9 rounded-md bg-[#e1dde7] border border-[#968da3] px-3 text-sm text-[#000000] focus:outline-none focus:border-[#1e3f20]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewPageModalOpen(false)}
                className="h-8 px-3 rounded-md bg-[#bbb4c4] hover:bg-[#ada4b8] text-xs text-[#000000] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-8 px-4 rounded-md bg-[#1e3f20] hover:bg-[#142c16] text-[#e1dde7] text-xs font-semibold cursor-pointer"
              >
                Create &amp; Edit
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
