"use client";

import React, { useEffect, useState } from "react";
import {
  Sparkles,
  KeyRound,
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Wand2,
  Layers,
  MousePointerClick,
  Store,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
} from "lucide-react";
import type {
  ZedBuilderPlanResponse,
  ZedBuilderProvider,
  ZedBuilderScope,
} from "@/lib/zed/builder-ai-engine";

export interface SelectedElementSummary {
  tagName: string;
  classes: string[];
  html: string;
}

interface ZedBuilderCopilotProps {
  storeName: string;
  storeSlug: string;
  currentPageSlug: string;
  currentPageTitle: string;
  selectedElement: SelectedElementSummary | null;
  getCurrentHtmlSnippet: () => string;
  onApplyPlan: (plan: ZedBuilderPlanResponse) => void;
  onCatalogUpdated?: () => void;
}

const PROVIDER_PRESETS: Record<
  ZedBuilderProvider,
  { label: string; placeholderModel: string; suggestions: string[] }
> = {
  gemini: {
    label: "Google Gemini",
    placeholderModel: "gemini-3-flash-preview",
    suggestions: [
      "gemini-3-flash-preview",
      "gemini-3.5-flash",
      "gemini-3.6-flash",
      "gemini-3.8-flash",
    ],
  },
  anthropic: {
    label: "Anthropic Claude",
    placeholderModel: "claude-3-7-sonnet-20250219",
    suggestions: [
      "claude-sonnet-4-20250514",
      "claude-3-7-sonnet-20250219",
      "claude-3-5-sonnet-20241022",
      "claude-3-5-haiku-20241022",
    ],
  },
  openai: {
    label: "OpenAI",
    placeholderModel: "gpt-4.5-preview",
    suggestions: ["gpt-4.5-preview", "gpt-4o", "o3-mini", "o1"],
  },
  openrouter: {
    label: "OpenRouter (Any Model)",
    placeholderModel: "anthropic/claude-3.7-sonnet",
    suggestions: [
      "anthropic/claude-3.7-sonnet",
      "google/gemini-2.5-pro",
      "openai/gpt-4.5-preview",
    ],
  },
  custom: {
    label: "Custom OpenAI-Compatible Endpoint",
    placeholderModel: "argon",
    suggestions: ["argon", "fable-5", "custom-model"],
  },
};

const QUICK_PROMPTS = [
  {
    label: "Ultra-Luxury Store + Products",
    scope: "full_store" as ZedBuilderScope,
    prompt:
      "Build an ultra-luxury editorial flagship storefront with dark obsidian & warm champagne gold accents, Playfair Display typography, a dramatic hero section, a curated live product grid, split craftsmanship story, testimonials, and FAQ. Also create 6 luxury flagship products with realistic pricing and variants.",
  },
  {
    label: "Minimalist Skincare DTC",
    scope: "full_store" as ZedBuilderScope,
    prompt:
      "Design a serene minimalist botanical skincare storefront in warm alabaster (#f8f7f3) and sage/espresso tones. Include announcement strip, hero showcase, live product grid, ingredient transparency section, reviews, and create 4 clinical skincare products.",
  },
  {
    label: "Upgrade Selected Element",
    scope: "edit_selected" as ZedBuilderScope,
    prompt:
      "Elevate the selected element to luxury agency standards: refine typography, spacing, border radius, contrast, and add a subtle hover transition.",
  },
];

const STORAGE_KEY = "axes_zed_builder_byok_v1";

interface LogEntry {
  id: string;
  prompt: string;
  explanation: string;
  action: string;
  createdProductsCount: number;
  createdCategoriesCount: number;
  modelId: string;
  timestamp: string;
}

export function ZedBuilderCopilot({
  currentPageSlug,
  currentPageTitle,
  selectedElement,
  getCurrentHtmlSnippet,
  onApplyPlan,
  onCatalogUpdated,
}: ZedBuilderCopilotProps) {
  const [provider, setProvider] = useState<ZedBuilderProvider>("gemini");
  const [modelId, setModelId] = useState("gemini-2.5-flash");
  const [apiKey, setApiKey] = useState("");
  const [customBaseUrl, setCustomBaseUrl] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [configOpen, setConfigOpen] = useState(true);

  const [scope, setScope] = useState<ZedBuilderScope>("auto");
  const [prompt, setPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);

  // Restore saved BYOK preferences from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.provider && PROVIDER_PRESETS[parsed.provider as ZedBuilderProvider]) {
          setProvider(parsed.provider);
        }
        if (typeof parsed.modelId === "string" && parsed.modelId.trim()) {
          setModelId(parsed.modelId);
        }
        if (typeof parsed.apiKey === "string") {
          setApiKey(parsed.apiKey);
          if (parsed.apiKey.trim()) {
            setConfigOpen(false);
          }
        }
        if (typeof parsed.customBaseUrl === "string") {
          setCustomBaseUrl(parsed.customBaseUrl);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  function persistSettings(
    nextProvider: ZedBuilderProvider,
    nextModel: string,
    nextKey: string,
    nextBaseUrl: string
  ) {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          provider: nextProvider,
          modelId: nextModel,
          apiKey: nextKey,
          customBaseUrl: nextBaseUrl,
        })
      );
    } catch {
      // Ignore
    }
  }

  function handleProviderChange(nextProvider: ZedBuilderProvider) {
    setProvider(nextProvider);
    const defaultModel = PROVIDER_PRESETS[nextProvider].placeholderModel;
    setModelId(defaultModel);
    persistSettings(nextProvider, defaultModel, apiKey, customBaseUrl);
  }

  async function handleRunZed(customPrompt?: string, customScope?: ZedBuilderScope) {
    const finalPrompt = (customPrompt ?? prompt).trim();
    if (!finalPrompt) return;

    setIsGenerating(true);
    setErrorMsg(null);

    const activeScope = customScope ?? scope;
    persistSettings(provider, modelId, apiKey, customBaseUrl);

    try {
      const res = await fetch("/api/admin/zed/builder-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          modelId: modelId.trim(),
          apiKey: apiKey.trim() || undefined,
          customBaseUrl: customBaseUrl.trim() || undefined,
          prompt: finalPrompt,
          scope: activeScope,
          selectedElement: selectedElement
            ? {
                tagName: selectedElement.tagName,
                classes: selectedElement.classes,
                html: selectedElement.html,
              }
            : null,
          currentPage: {
            slug: currentPageSlug,
            title: currentPageTitle,
            htmlSnippet: getCurrentHtmlSnippet(),
          },
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Zed AI generation failed.");
      }

      onApplyPlan(data.plan);

      const createdProductsCount = Array.isArray(data.createdProducts)
        ? data.createdProducts.length
        : 0;
      const createdCategoriesCount = Array.isArray(data.createdCategories)
        ? data.createdCategories.length
        : 0;

      if (createdProductsCount > 0 || createdCategoriesCount > 0) {
        onCatalogUpdated?.();
      }

      setLogs((prev) => [
        {
          id: `${Date.now()}`,
          prompt: finalPrompt,
          explanation: data.plan.explanation || "Updated storefront canvas.",
          action: data.plan.action,
          createdProductsCount,
          createdCategoriesCount,
          modelId: modelId.trim(),
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
        ...prev,
      ]);

      if (!customPrompt) {
        setPrompt("");
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to run Zed AI.");
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <div className="flex flex-col h-full bg-[#141416] text-zinc-100 select-none">
      {/* Header */}
      <div className="px-3.5 py-3 border-b border-zinc-800 flex items-center justify-between bg-[#18181b]">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 flex items-center justify-center text-zinc-950 shadow-sm">
            <Sparkles className="w-3.5 h-3.5 stroke-[2.2]" />
          </div>
          <div>
            <h3 className="text-xs font-semibold tracking-tight text-white">Zed AI Co-Pilot</h3>
            <p className="text-[10px] text-zinc-400">Unconstrained BYOK • Any Model</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setConfigOpen((v) => !v)}
          className="flex items-center gap-1 text-[11px] px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 cursor-pointer"
        >
          <KeyRound className="w-3 h-3 text-amber-400" />
          <span>{apiKey ? modelId : "Setup Key"}</span>
          {configOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
      </div>

      {/* BYOK & Any-Model Config Drawer */}
      {configOpen && (
        <div className="p-3.5 border-b border-zinc-800 bg-[#1a1a1e] space-y-2.5 text-xs">
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-zinc-400 mb-1">
              AI Provider
            </label>
            <select
              value={provider}
              onChange={(e) => handleProviderChange(e.target.value as ZedBuilderProvider)}
              className="w-full h-8 rounded-md bg-zinc-900 border border-zinc-700 px-2.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-400"
            >
              {Object.entries(PROVIDER_PRESETS).map(([id, info]) => (
                <option key={id} value={id}>
                  {info.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[10px] uppercase tracking-wider text-zinc-400">
                Model ID (Any model supported by your key)
              </label>
            </div>
            <input
              type="text"
              value={modelId}
              onChange={(e) => {
                setModelId(e.target.value);
                persistSettings(provider, e.target.value, apiKey, customBaseUrl);
              }}
              placeholder={PROVIDER_PRESETS[provider].placeholderModel}
              className="w-full h-8 rounded-md bg-zinc-900 border border-zinc-700 px-2.5 text-xs font-mono text-amber-200 focus:outline-none focus:border-amber-400"
            />
            <div className="flex flex-wrap gap-1 mt-1.5">
              {PROVIDER_PRESETS[provider].suggestions.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => {
                    setModelId(sug);
                    persistSettings(provider, sug, apiKey, customBaseUrl);
                  }}
                  className={`text-[10px] px-1.5 py-0.5 rounded border cursor-pointer transition-colors ${
                    modelId === sug
                      ? "bg-amber-500/20 border-amber-400 text-amber-200"
                      : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>

          {provider === "custom" && (
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-zinc-400 mb-1">
                Custom Base URL
              </label>
              <input
                type="text"
                value={customBaseUrl}
                onChange={(e) => {
                  setCustomBaseUrl(e.target.value);
                  persistSettings(provider, modelId, apiKey, e.target.value);
                }}
                placeholder="https://api.your-provider.com/v1"
                className="w-full h-8 rounded-md bg-zinc-900 border border-zinc-700 px-2.5 text-xs font-mono text-zinc-200 focus:outline-none focus:border-amber-400"
              />
            </div>
          )}

          <div>
            <label className="block text-[10px] uppercase tracking-wider text-zinc-400 mb-1">
              Your API Key (Optional if saved in Settings → Zed)
            </label>
            <div className="relative">
              <input
                type={showKey ? "text" : "password"}
                value={apiKey}
                onChange={(e) => {
                  setApiKey(e.target.value);
                  persistSettings(provider, modelId, e.target.value, customBaseUrl);
                }}
                placeholder="Paste your key (kept locally in browser)..."
                className="w-full h-8 rounded-md bg-zinc-900 border border-zinc-700 pl-2.5 pr-8 text-xs font-mono text-zinc-100 focus:outline-none focus:border-amber-400"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 cursor-pointer"
              >
                {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Active Target / Scope */}
      <div className="px-3.5 py-2.5 border-b border-zinc-800 bg-[#141416] space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-zinc-400">Canvas Target:</span>
          {selectedElement ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono text-[10px]">
              <MousePointerClick className="w-3 h-3" />
              &lt;{selectedElement.tagName.toLowerCase()}&gt;
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 text-[10px]">
              <Layers className="w-3 h-3" />
              Page: /{currentPageSlug}
            </span>
          )}
        </div>

        <div className="grid grid-cols-4 gap-1">
          {(
            [
              { id: "auto", label: "Auto", icon: Wand2 },
              { id: "edit_selected", label: "Selected", icon: MousePointerClick },
              { id: "insert_section", label: "+ Section", icon: Layers },
              { id: "full_store", label: "Full Store", icon: Store },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = scope === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setScope(item.id)}
                className={`flex items-center justify-center gap-1 py-1.5 rounded text-[10px] font-medium border cursor-pointer transition-colors ${
                  active
                    ? "bg-amber-500/15 border-amber-400/70 text-amber-200"
                    : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Icon className="w-3 h-3" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Execution History / Quick Prompts */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {errorMsg && (
          <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="break-words">{errorMsg}</span>
          </div>
        )}

        {logs.length === 0 ? (
          <div className="space-y-2.5">
            <p className="text-[11px] font-medium text-zinc-400">
              Launch an elite storefront or tweak any single font, button, color, or section:
            </p>
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp.label}
                type="button"
                disabled={isGenerating}
                onClick={() => {
                  setScope(qp.scope);
                  setPrompt(qp.prompt);
                }}
                className="w-full text-left p-2.5 rounded-lg bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 transition-colors cursor-pointer"
              >
                <div className="text-[11px] font-semibold text-amber-300 mb-0.5">{qp.label}</div>
                <div className="text-[11px] text-zinc-400 line-clamp-2 leading-relaxed">
                  {qp.prompt}
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-2.5">
            {logs.map((entry) => (
              <div
                key={entry.id}
                className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800 space-y-1.5"
              >
                <div className="flex items-center justify-between text-[10px] text-zinc-500">
                  <span className="font-mono text-amber-300">{entry.modelId}</span>
                  <span>{entry.timestamp}</span>
                </div>
                <p className="text-[11px] text-zinc-300 font-medium line-clamp-2">
                  &ldquo;{entry.prompt}&rdquo;
                </p>
                <div className="pt-1 border-t border-zinc-800/80 flex items-start gap-1.5 text-[11px] text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-zinc-200 leading-relaxed">{entry.explanation}</p>
                    {(entry.createdProductsCount > 0 || entry.createdCategoriesCount > 0) && (
                      <p className="text-[10px] text-amber-300 mt-1">
                        Created {entry.createdCategoriesCount} categories &amp;{" "}
                        {entry.createdProductsCount} live products in catalog.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Prompt Composer */}
      <div className="p-3 border-t border-zinc-800 bg-[#18181b]">
        <div className="relative">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                handleRunZed();
              }
            }}
            rows={3}
            placeholder={
              selectedElement
                ? `Edit <${selectedElement.tagName.toLowerCase()}> (font, size, colors, layout, code)...`
                : "Describe your elite store, section, products, or custom code... (Ctrl+Enter)"
            }
            className="w-full rounded-lg bg-zinc-900 border border-zinc-700 p-2.5 pr-10 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400 resize-none"
          />
          <button
            type="button"
            disabled={isGenerating || !prompt.trim()}
            onClick={() => handleRunZed()}
            title="Run Zed AI (Ctrl+Enter)"
            className="absolute right-2 bottom-2.5 w-7 h-7 rounded-md bg-gradient-to-br from-amber-400 to-orange-500 text-zinc-950 flex items-center justify-center hover:opacity-90 disabled:opacity-40 cursor-pointer transition-opacity"
          >
            {isGenerating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
