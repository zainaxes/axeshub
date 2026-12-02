"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Download,
  KeyRound,
  MessageSquare,
  PanelLeft,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { useAgent } from "./AgentProvider";
import { AgentComposer } from "./AgentComposer";
import { AgentEmptyState } from "./AgentEmptyState";
import { AgentMessageList } from "./AgentMessageList";
import { ApprovalAuditDrawer } from "./ApprovalAuditDrawer";
import { FounderPlaybooksPanel } from "./FounderPlaybooksPanel";
import { DataCard, type DataCardColumn, type DataCardKpi } from "./cards/DataCard";
import { ThemePreviewCard } from "./cards/ThemePreviewCard";
import { AxesCanvasIcon, AxesMark } from "./icons/AxesMark";

export function AgentWorkspace({
  extraRightTabs,
}: {
  extraRightTabs?: React.ReactNode;
}) {
  const {
    storeName,
    currentRoute,
    roleMode,
    serverRoleMode,
    setRequestedRoleMode,
    threads,
    activeThreadId,
    selectThread,
    startNewThread,
    renameThread,
    deleteThread,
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
    activeCanvas,
    setActiveCanvas,
    draftRestoreText,
    clearDraftRestoreText,
  } = useAgent();

  const [railOpen, setRailOpen] = useState(true);
  const [threadSearch, setThreadSearch] = useState("");
  const [editingThreadId, setEditingThreadId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [governanceOpen, setGovernanceOpen] = useState(false);
  const [playbooksOpen, setPlaybooksOpen] = useState(false);

  const filteredThreads = useMemo(() => {
    const q = threadSearch.trim().toLowerCase();
    return q
      ? threads.filter((t) => t.title.toLowerCase().includes(q))
      : threads;
  }, [threads, threadSearch]);

  const activeThreadTitle =
    threads.find((t) => t.id === activeThreadId)?.title ||
    (roleMode === "FOUNDER_OWNER" ? "Founder Executive Session" : "New Store Session");

  const lastUserPrompt = [...messages]
    .reverse()
    .find((m) => m.role === "user")?.content;

  return (
    <div className="h-[calc(100dvh-3.5rem)] w-full flex bg-white text-[#171717] overflow-hidden">
      {/* Left Rail: Threads + Scope + Quick Governance Links */}
      {railOpen && (
        <aside className="w-64 shrink-0 border-r border-[#E5E5E5] bg-[#FAFAFA] flex flex-col">
          <div className="p-3 border-b border-[#E5E5E5] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <AxesMark className="w-4 h-4 text-[#000000] shrink-0" />
                <span className="text-xs font-semibold text-[#000000] truncate">
                  {roleMode === "FOUNDER_OWNER" ? "Founder Console" : "Axes Agent"}
                </span>
              </div>
              <button
                type="button"
                onClick={startNewThread}
                className="h-7 px-2 rounded bg-[#000000] hover:bg-[#262626] text-white text-[11px] font-medium flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3 stroke-[2]" />
                <span>New</span>
              </button>
            </div>

            {serverRoleMode === "FOUNDER_OWNER" && (
              <div className="grid grid-cols-2 gap-1 p-0.5 rounded border border-[#E5E5E5] bg-white text-[11px]">
                <button
                  type="button"
                  onClick={() => setRequestedRoleMode("FOUNDER_OWNER")}
                  className={`py-1 rounded-xs font-medium cursor-pointer ${
                    roleMode === "FOUNDER_OWNER"
                      ? "bg-[#000000] text-white"
                      : "text-[#737373] hover:text-black"
                  }`}
                >
                  Founder
                </button>
                <button
                  type="button"
                  onClick={() => setRequestedRoleMode("PUBLIC_MERCHANT")}
                  className={`py-1 rounded-xs font-medium cursor-pointer ${
                    roleMode === "PUBLIC_MERCHANT"
                      ? "bg-[#000000] text-white"
                      : "text-[#737373] hover:text-black"
                  }`}
                >
                  Merchant
                </button>
              </div>
            )}

            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-[#737373] absolute left-2.5 pointer-events-none stroke-[1.5]" />
              <input
                type="text"
                value={threadSearch}
                onChange={(e) => setThreadSearch(e.target.value)}
                placeholder="Filter threads..."
                className="w-full h-7 pl-7 pr-2 rounded border border-[#E5E5E5] bg-white text-xs outline-none focus:border-[#000000] placeholder:text-[#A3A3A3]"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
            {filteredThreads.length === 0 ? (
              <p className="px-2 py-4 text-xs text-[#737373] text-center">
                No conversations yet.
              </p>
            ) : (
              filteredThreads.map((t) => {
                const active = t.id === activeThreadId;
                return (
                  <div
                    key={t.id}
                    className={`group rounded-md px-2 py-1.5 flex items-center justify-between gap-1 text-xs cursor-pointer ${
                      active
                        ? "bg-white border border-[#E5E5E5] text-[#000000] font-medium"
                        : "hover:bg-white/70 text-[#525252]"
                    }`}
                  >
                    {editingThreadId === t.id ? (
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onBlur={() => {
                          if (editingTitle.trim()) void renameThread(t.id, editingTitle.trim());
                          setEditingThreadId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            if (editingTitle.trim()) void renameThread(t.id, editingTitle.trim());
                            setEditingThreadId(null);
                          } else if (e.key === "Escape") {
                            setEditingThreadId(null);
                          }
                        }}
                        className="w-full bg-white border border-[#000000] rounded px-1 py-0.5 text-xs outline-none"
                        autoFocus
                      />
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => void selectThread(t.id)}
                          className="flex-1 flex items-center gap-2 min-w-0 text-left cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5 text-[#737373] shrink-0 stroke-[1.5]" />
                          <span className="truncate">{t.title}</span>
                        </button>

                        <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingThreadId(t.id);
                              setEditingTitle(t.title);
                            }}
                            aria-label="Rename thread"
                            className="p-1 rounded hover:bg-[#F5F5F5] text-[#737373] hover:text-black cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteThread(t.id)}
                            aria-label="Delete thread"
                            className="p-1 rounded hover:bg-[#FEF2F2] text-[#737373] hover:text-[#EF4444] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="p-2.5 border-t border-[#E5E5E5] bg-[#FAFAFA] space-y-1 text-xs">
            <button
              type="button"
              onClick={() => setGovernanceOpen(true)}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-white text-[#525252] hover:text-black transition-colors cursor-pointer text-left"
            >
              <ShieldCheck className="w-3.5 h-3.5 stroke-[1.5]" />
              <span>Approvals, Audit & Jobs</span>
            </button>
            <button
              type="button"
              onClick={() => setPlaybooksOpen(true)}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-white text-[#525252] hover:text-black transition-colors cursor-pointer text-left"
            >
              <BookOpen className="w-3.5 h-3.5 stroke-[1.5]" />
              <span>Playbooks & Memory</span>
            </button>
            <Link
              href="/dashboard/settings/ai"
              className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-white text-[#525252] hover:text-black transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5 stroke-[1.5]" />
              <span>AI Vault Credentials</span>
            </Link>
          </div>
        </aside>
      )}

      {/* Center Conversation Stream */}
      <main className="flex-1 min-w-0 flex flex-col bg-white">
        <div className="h-11 px-4 border-b border-[#E5E5E5] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setRailOpen((v) => !v)}
              aria-label="Toggle thread rail"
              className="p-1.5 rounded border border-transparent hover:border-[#E5E5E5] hover:bg-[#FAFAFA] text-[#525252] cursor-pointer"
            >
              <PanelLeft className="w-4 h-4 stroke-[1.5]" />
            </button>
            <h1 className="text-xs font-semibold text-[#000000] truncate">
              {activeThreadTitle}
            </h1>
            <span className="hidden sm:inline text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#FAFAFA] border border-[#E5E5E5] text-[#525252]">
              {roleMode === "FOUNDER_OWNER" ? "FOUNDER_OWNER" : "MERCHANT"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {extraRightTabs}
            <button
              type="button"
              onClick={exportThreadMarkdown}
              className="h-7 px-2 rounded border border-[#E5E5E5] bg-white hover:bg-[#FAFAFA] text-[11px] font-medium text-[#525252] hover:text-black flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3 stroke-[1.5]" />
              <span className="hidden sm:inline">Export .md</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveCanvas(
                  activeCanvas
                    ? null
                    : {
                        id: "canvas-blank",
                        kind: "markdown_report",
                        title: "Live Workspace Canvas",
                        payload: {
                          summary:
                            "Select Canvas on any Data Card or Theme Preview to inspect interactive tables or sandboxed storefront previews here.",
                        },
                      }
                )
              }
              className={`h-7 px-2 rounded border text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                activeCanvas
                  ? "border-[#000000] bg-[#000000] text-white"
                  : "border-[#E5E5E5] bg-white hover:bg-[#FAFAFA] text-[#525252]"
              }`}
            >
              <AxesCanvasIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Canvas</span>
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 w-full max-w-3xl mx-auto flex flex-col">
          {messages.length === 0 ? (
            <AgentEmptyState
              roleMode={roleMode}
              storeName={storeName}
              currentRoute={currentRoute}
              hasAnyKeyConfigured={hasAnyKeyConfigured}
              onSelectPrompt={(prompt) => void sendMessage(prompt)}
            />
          ) : (
            <AgentMessageList
              messages={messages}
              isStreaming={isStreaming}
              onApprove={approveAction}
              onReject={rejectAction}
              onUndo={undoAction}
              onSelectClarification={(opt) => void sendMessage(opt)}
              onRetryPrompt={(p) => void sendMessage(p)}
              onExpandCanvas={(artifact) => setActiveCanvas(artifact)}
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
          />
        </div>
      </main>

      {/* Right Live Canvas */}
      {activeCanvas && (
        <aside className="hidden lg:flex w-[440px] xl:w-[500px] shrink-0 border-l border-[#E5E5E5] bg-[#FAFAFA] flex-col">
          <div className="h-11 px-3 border-b border-[#E5E5E5] bg-white flex items-center justify-between gap-2 shrink-0">
            <span className="text-xs font-semibold text-[#000000] truncate">
              {activeCanvas.title}
            </span>
            <button
              type="button"
              onClick={() => setActiveCanvas(null)}
              aria-label="Close canvas"
              className="p-1 rounded hover:bg-[#FAFAFA] text-[#737373] hover:text-black cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[1.5]" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            {activeCanvas.kind === "data_table" && (
              <DataCard
                title={activeCanvas.title}
                kpis={
                  Array.isArray(activeCanvas.payload.kpis)
                    ? (activeCanvas.payload.kpis as DataCardKpi[])
                    : undefined
                }
                columns={
                  Array.isArray(activeCanvas.payload.columns)
                    ? (activeCanvas.payload.columns as DataCardColumn[])
                    : undefined
                }
                rows={
                  Array.isArray(activeCanvas.payload.rows)
                    ? (activeCanvas.payload.rows as Array<Record<string, unknown>>)
                    : undefined
                }
              />
            )}

            {activeCanvas.kind === "theme_preview" && (
              <ThemePreviewCard
                title={activeCanvas.title}
                filePath={
                  typeof activeCanvas.payload.filePath === "string"
                    ? activeCanvas.payload.filePath
                    : undefined
                }
                html={
                  typeof activeCanvas.payload.html === "string"
                    ? activeCanvas.payload.html
                    : undefined
                }
                previewUrl={
                  typeof activeCanvas.payload.previewUrl === "string"
                    ? activeCanvas.payload.previewUrl
                    : undefined
                }
              />
            )}

            {(activeCanvas.kind === "diff_json" ||
              activeCanvas.kind === "markdown_report") && (
              <div className="rounded-md border border-[#E5E5E5] bg-white p-3 text-xs text-[#525252] leading-relaxed whitespace-pre-wrap">
                {typeof activeCanvas.payload.summary === "string"
                  ? activeCanvas.payload.summary
                  : JSON.stringify(activeCanvas.payload, null, 2)}
              </div>
            )}
          </div>
        </aside>
      )}

      <ApprovalAuditDrawer open={governanceOpen} onClose={() => setGovernanceOpen(false)} />
      <FounderPlaybooksPanel open={playbooksOpen} onClose={() => setPlaybooksOpen(false)} />
    </div>
  );
}
