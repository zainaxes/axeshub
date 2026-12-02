"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  CornerDownLeft,
  MessageSquare,
  Package,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Store,
  Tag,
  Users,
  X,
} from "lucide-react";
import { useAgent } from "./AgentProvider";
import { AxesMark } from "./icons/AxesMark";

const QUICK_ROUTES = [
  { label: "Axes Agent Workspace", href: "/dashboard/agent", icon: AxesMark, category: "Agent" },
  { label: "Orders", href: "/dashboard/orders", icon: ShoppingBag, category: "Navigation" },
  { label: "Products", href: "/dashboard/products", icon: Package, category: "Navigation" },
  { label: "Discounts", href: "/dashboard/discounts", icon: Tag, category: "Navigation" },
  { label: "Customers", href: "/dashboard/customers", icon: Users, category: "Navigation" },
  { label: "Analytics", href: "/dashboard/analytics", icon: BarChart3, category: "Navigation" },
  { label: "Point of Sale", href: "/dashboard/pos", icon: Store, category: "Navigation" },
  { label: "AI Vault & Models", href: "/dashboard/settings/ai", icon: Settings, category: "Settings" },
  { label: "Store Settings", href: "/dashboard/settings", icon: Settings, category: "Settings" },
  { label: "Add Product", href: "/dashboard/products/new", icon: Plus, category: "Actions" },
];

function LauncherDialog() {
  const router = useRouter();
  const {
    closeSurface,
    openPanel,
    openWorkspace,
    sendMessage,
    threads,
    selectThread,
    roleMode,
  } = useAgent();

  const [query, setQuery] = useState("");

  const filteredRoutes = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list =
      roleMode === "FOUNDER_OWNER"
        ? [
            {
              label: "Founder Master Stores",
              href: "/dashboard/admin/stores",
              icon: Store,
              category: "Founder",
            },
            {
              label: "Founder Error Monitor",
              href: "/dashboard/admin/errors",
              icon: BarChart3,
              category: "Founder",
            },
            ...QUICK_ROUTES,
          ]
        : QUICK_ROUTES;

    if (!q) return list.slice(0, 6);
    return list.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [query, roleMode]);

  const matchingThreads = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? threads.filter((t) => t.title.toLowerCase().includes(q))
      : threads;
    return list.slice(0, 4);
  }, [threads, query]);

  const launchPrompt = (fullWorkspace = false) => {
    const text = query.trim();
    if (!text) return;
    if (fullWorkspace) {
      openWorkspace();
    } else {
      openPanel();
    }
    void sendMessage(text);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center pt-16 sm:pt-20 p-4"
      onClick={closeSurface}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-xl border border-[#E5E5E5] bg-white shadow-[0_12px_32px_rgba(0,0,0,0.14)] overflow-hidden text-[#171717]"
      >
        <div className="flex items-center gap-3 px-4 h-12 border-b border-[#E5E5E5]">
          <Search className="w-4 h-4 text-[#737373] shrink-0 stroke-[1.5]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && query.trim()) {
                e.preventDefault();
                launchPrompt(e.shiftKey);
              }
            }}
            placeholder="Ask Axes Agent, type / command, or jump to page..."
            className="w-full bg-transparent text-sm text-[#000000] placeholder:text-[#A3A3A3] outline-none"
            autoFocus
          />
          <button
            type="button"
            onClick={closeSurface}
            aria-label="Close launcher"
            className="p-1 rounded text-[#737373] hover:text-black hover:bg-[#FAFAFA] cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-[#F0F0F0]">
          {query.trim().length > 0 && (
            <div className="p-2 bg-[#FAFAFA] space-y-1">
              <button
                type="button"
                onClick={() => launchPrompt(false)}
                className="w-full px-3 py-2 rounded-md bg-white border border-[#E5E5E5] hover:border-[#000000] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <AxesMark className="w-4 h-4 text-[#000000] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#000000] truncate">
                      Run in Side-Panel: &ldquo;{query.trim()}&rdquo;
                    </div>
                    <div className="text-[11px] text-[#737373]">
                      Stream answer cleanly alongside current page
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#737373] shrink-0">
                  <CornerDownLeft className="w-3 h-3" /> Enter
                </span>
              </button>

              <button
                type="button"
                onClick={() => launchPrompt(true)}
                className="w-full px-3 py-1.5 rounded-md hover:bg-white flex items-center justify-between gap-2 text-left text-xs text-[#525252] hover:text-black cursor-pointer"
              >
                <span>Open in Full-Screen Workspace</span>
                <span className="text-[10px] font-mono text-[#737373]">Shift+Enter</span>
              </button>
            </div>
          )}

          {!query.trim() && (
            <div className="p-2 space-y-1">
              <div className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-[#737373]">
                Quick Agent Actions
              </div>
              <div className="grid grid-cols-2 gap-1.5 px-1">
                {(roleMode === "FOUNDER_OWNER"
                  ? [
                      { label: "Executive Briefing", cmd: "/briefing" },
                      { label: "Global COD Sweep", cmd: "/cod-sweep" },
                      { label: "Today Store Digest", cmd: "/digest" },
                      { label: "Store Audit", cmd: "/store-audit" },
                    ]
                  : [
                      { label: "Daily Store Digest", cmd: "/digest" },
                      { label: "Low-Stock Sweep", cmd: "/low-stock" },
                      { label: "COD Fraud Risk", cmd: "/cod-risk" },
                      { label: "Top Products (30d)", cmd: "/top-products" },
                    ]
                ).map((qItem) => (
                  <button
                    key={qItem.cmd}
                    type="button"
                    onClick={() => {
                      openPanel();
                      void sendMessage(qItem.cmd);
                    }}
                    className="px-2.5 py-2 rounded-md border border-[#E5E5E5] bg-[#FAFAFA] hover:bg-white hover:border-[#000000] text-left cursor-pointer transition-colors"
                  >
                    <div className="text-xs font-medium text-[#171717]">{qItem.label}</div>
                    <div className="text-[10px] font-mono text-[#737373]">{qItem.cmd}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchingThreads.length > 0 && (
            <div className="p-2 space-y-0.5">
              <div className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-[#737373]">
                Recent Threads
              </div>
              {matchingThreads.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    void selectThread(t.id);
                    openPanel();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-md hover:bg-[#FAFAFA] flex items-center justify-between gap-2 text-left text-xs cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <MessageSquare className="w-3.5 h-3.5 text-[#737373] shrink-0 stroke-[1.5]" />
                    <span className="truncate font-medium text-[#171717]">{t.title}</span>
                  </div>
                  <span className="text-[10px] font-mono text-[#737373] shrink-0">
                    {t.mode}
                  </span>
                </button>
              ))}
            </div>
          )}

          {filteredRoutes.length > 0 && (
            <div className="p-2 space-y-0.5">
              <div className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-[#737373]">
                Navigate Workspace
              </div>
              {filteredRoutes.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => {
                      closeSurface();
                      router.push(item.href);
                    }}
                    className="w-full px-2.5 h-9 rounded-md hover:bg-[#FAFAFA] flex items-center justify-between gap-2 text-left cursor-pointer group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-3.5 h-3.5 text-[#737373] group-hover:text-black shrink-0" />
                      <span className="text-xs font-medium text-[#171717]">{item.label}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] text-[#737373]">{item.category}</span>
                      <ArrowRight className="w-3 h-3 text-[#A3A3A3] group-hover:text-black" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-4 py-2 bg-[#FAFAFA] border-t border-[#E5E5E5] flex items-center justify-between text-[11px] text-[#737373]">
          <span>
            <kbd className="px-1 py-0.5 bg-white border border-[#E5E5E5] rounded font-mono text-[10px] text-[#171717]">
              ⌘K
            </kbd>{" "}
            Launcher ·{" "}
            <kbd className="px-1 py-0.5 bg-white border border-[#E5E5E5] rounded font-mono text-[10px] text-[#171717]">
              ⌘J
            </kbd>{" "}
            Side Panel
          </span>
          <button
            type="button"
            onClick={openWorkspace}
            className="font-medium text-[#171717] hover:underline cursor-pointer"
          >
            Full Workspace →
          </button>
        </div>
      </div>
    </div>
  );
}

export function AgentCommandLauncher() {
  const { surfaceMode } = useAgent();
  if (surfaceMode !== "launcher") return null;
  return <LauncherDialog />;
}
