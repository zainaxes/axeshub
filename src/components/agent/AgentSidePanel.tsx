"use client";

import React, { useEffect, useState } from "react";
import { Download, Maximize2, Plus, ShieldCheck, X } from "lucide-react";
import { useAgent } from "./AgentProvider";
import { AgentComposer } from "./AgentComposer";
import { AgentEmptyState } from "./AgentEmptyState";
import { AgentMessageList } from "./AgentMessageList";
import { ApprovalAuditDrawer } from "./ApprovalAuditDrawer";
import { AxesMark } from "./icons/AxesMark";

const PANEL_WIDTH_STORAGE_KEY = "axes_agent_panel_width_v2";

export function AgentSidePanel() {
  const {
    surfaceMode,
    togglePanel,
    closeSurface,
    openWorkspace,
    currentRoute,
    storeName,
    roleMode,
    serverRoleMode,
    setRequestedRoleMode,
    threads,
    activeThreadId,
    selectThread,
    startNewThread,
    messages,
    isStreaming,
    executionMode,
    setExecutionMode,
    forceTier,
    setForceTier,
    modelId,
    hasAnyKeyConfigured,
    sendMessage,
    stopStreaming,
    approveAction,
    rejectAction,
    undoAction,
    exportThreadMarkdown,
    setActiveCanvas,
    draftRestoreText,
    clearDraftRestoreText,
  } = useAgent();

  const [panelWidth, setPanelWidth] = useState(420);
  const [resizing, setResizing] = useState(false);
  const [governanceOpen, setGovernanceOpen] = useState(false);

  const isDedicatedPage =
    currentRoute.startsWith("/dashboard/agent") ||
    currentRoute.startsWith("/dashboard/clair");

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = Number(localStorage.getItem(PANEL_WIDTH_STORAGE_KEY) || "0");
        if (saved >= 380 && saved <= 560) setPanelWidth(saved);
      } catch {
        // ignore
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!resizing) return;
    const onMove = (e: MouseEvent) => {
      const next = Math.min(560, Math.max(380, window.innerWidth - e.clientX));
      setPanelWidth(next);
    };
    const onUp = () => {
      setResizing(false);
      try {
        localStorage.setItem(PANEL_WIDTH_STORAGE_KEY, String(panelWidth));
      } catch {
        // ignore
      }
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [resizing, panelWidth]);

  if (isDedicatedPage) return null;

  const lastUserPrompt = [...messages]
    .reverse()
    .find((m) => m.role === "user")?.content;

  // Floating minimal monochrome trigger when drawer is closed
  if (surfaceMode !== "panel") {
    return (
      <button
        type="button"
        onClick={togglePanel}
        aria-label="Open Axes Agent Side Panel"
        className="fixed bottom-4 right-4 z-40 h-10 px-3.5 rounded-full bg-[#000000] hover:bg-[#171717] text-white border border-[#262626] shadow-[0_8px_24px_rgba(0,0,0,0.16)] flex items-center gap-2 text-xs font-medium cursor-pointer transition-colors"
      >
        <AxesMark className="w-3.5 h-3.5" />
        <span>Axes Agent</span>
        <kbd className="hidden sm:inline text-[10px] font-mono text-[#A3A3A3] border border-[#333333] px-1 rounded">
          ⌘J
        </kbd>
      </button>
    );
  }

  return (
    <>
      {/* Mobile backdrop */}
      <div
        className="md:hidden fixed inset-0 z-40 bg-black/40"
        onClick={closeSurface}
      />

      {/* Desktop: Resizable Right Side Panel; Mobile: Bottom Sheet */}
      <aside
        style={{ ["--axes-panel-w" as string]: `${panelWidth}px` }}
        className="fixed z-50 bg-white border-[#E5E5E5] flex flex-col text-[#171717] shadow-[0_12px_36px_rgba(0,0,0,0.14)]
          inset-x-0 bottom-0 h-[88dvh] rounded-t-2xl border-t
          md:inset-x-auto md:top-14 md:bottom-0 md:right-0 md:h-auto md:rounded-none md:border-t-0 md:border-l md:w-[var(--axes-panel-w)]"
      >
        {/* Desktop left drag resize handle */}
        <div
          onMouseDown={() => setResizing(true)}
          className="hidden md:block absolute left-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-[#000000]/20 transition-colors"
          title="Drag to resize panel (380px–560px)"
        />

        {/* Mobile sheet drag indicator */}
        <div className="md:hidden pt-2 pb-1 flex justify-center">
          <div className="w-9 h-1 rounded-full bg-[#D4D4D4]" />
        </div>

        {/* Top Header */}
        <div className="px-3 py-2 border-b border-[#E5E5E5] bg-[#FAFAFA] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <AxesMark className="w-4 h-4 text-[#000000] shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-[#000000] truncate">
                  {roleMode === "FOUNDER_OWNER" ? "Founder Console" : "Axes Agent"}
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-white border border-[#E5E5E5] text-[#737373] truncate max-w-[110px]">
                  {currentRoute.replace("/dashboard", "") || "/home"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {serverRoleMode === "FOUNDER_OWNER" && (
              <button
                type="button"
                onClick={() =>
                  setRequestedRoleMode(
                    roleMode === "FOUNDER_OWNER" ? "PUBLIC_MERCHANT" : "FOUNDER_OWNER"
                  )
                }
                className="h-6 px-1.5 rounded border border-[#E5E5E5] bg-white hover:bg-[#F5F5F5] text-[10px] font-mono text-[#171717] cursor-pointer"
                title="Switch Founder Executive vs Merchant scope"
              >
                {roleMode === "FOUNDER_OWNER" ? "Founder" : "Merchant"}
              </button>
            )}

            <button
              type="button"
              onClick={startNewThread}
              title="New thread"
              className="h-7 w-7 rounded border border-transparent hover:border-[#E5E5E5] hover:bg-white flex items-center justify-center text-[#525252] hover:text-black cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[1.75]" />
            </button>

            <button
              type="button"
              onClick={() => setGovernanceOpen(true)}
              title="Approvals, Audit & Jobs"
              className="h-7 w-7 rounded border border-transparent hover:border-[#E5E5E5] hover:bg-white flex items-center justify-center text-[#525252] hover:text-black cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 stroke-[1.5]" />
            </button>

            <button
              type="button"
              onClick={exportThreadMarkdown}
              title="Export transcript (.md)"
              className="h-7 w-7 rounded border border-transparent hover:border-[#E5E5E5] hover:bg-white flex items-center justify-center text-[#525252] hover:text-black cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 stroke-[1.5]" />
            </button>

            <button
              type="button"
              onClick={openWorkspace}
              title="Open Full-Screen Workspace"
              className="h-7 w-7 rounded border border-transparent hover:border-[#E5E5E5] hover:bg-white flex items-center justify-center text-[#525252] hover:text-black cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5 stroke-[1.5]" />
            </button>

            <button
              type="button"
              onClick={closeSurface}
              title="Close panel (⌘J)"
              className="h-7 w-7 rounded border border-transparent hover:border-[#E5E5E5] hover:bg-white flex items-center justify-center text-[#525252] hover:text-black cursor-pointer"
            >
              <X className="w-3.5 h-3.5 stroke-[1.75]" />
            </button>
          </div>
        </div>

        {/* Compact Thread Switcher Strip */}
        {threads.length > 0 && (
          <div className="px-3 py-1.5 border-b border-[#F0F0F0] bg-white flex items-center justify-between gap-2 text-[11px]">
            <select
              value={activeThreadId || ""}
              onChange={(e) => {
                if (e.target.value) void selectThread(e.target.value);
                else startNewThread();
              }}
              aria-label="Select conversation thread"
              className="flex-1 bg-transparent font-medium text-[#525252] hover:text-[#000000] outline-none truncate cursor-pointer"
            >
              <option value="">Current / New Thread</option>
              {threads.slice(0, 15).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Messages or Empty State */}
        {messages.length === 0 ? (
          <AgentEmptyState
            roleMode={roleMode}
            storeName={storeName}
            currentRoute={currentRoute}
            hasAnyKeyConfigured={hasAnyKeyConfigured}
            onSelectPrompt={(prompt) => void sendMessage(prompt)}
            compact
          />
        ) : (
          <AgentMessageList
            messages={messages}
            isStreaming={isStreaming}
            compact
            onApprove={approveAction}
            onReject={rejectAction}
            onUndo={undoAction}
            onSelectClarification={(opt) => void sendMessage(opt)}
            onRetryPrompt={(p) => void sendMessage(p)}
            onExpandCanvas={(artifact) => {
              setActiveCanvas(artifact);
              openWorkspace();
            }}
          />
        )}

        <AgentComposer
          roleMode={roleMode}
          isStreaming={isStreaming}
          executionMode={executionMode}
          onChangeExecutionMode={setExecutionMode}
          forceTier={forceTier}
          onChangeForceTier={setForceTier}
          modelId={modelId}
          onSend={sendMessage}
          onStop={stopStreaming}
          onClearThread={startNewThread}
          lastUserPrompt={lastUserPrompt}
          draftRestoreText={draftRestoreText}
          onClearDraftRestore={clearDraftRestoreText}
          compact
        />
      </aside>
      <ApprovalAuditDrawer open={governanceOpen} onClose={() => setGovernanceOpen(false)} />
    </>
  );
}
