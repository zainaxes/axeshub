"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowDown, Check, Copy, RotateCw } from "lucide-react";
import type { DryRunDiff, RiskTier } from "@/lib/agent/types";
import type {
  AgentMessageItem,
  CanvasArtifact,
  UiCardEnvelope,
} from "./client-types";
import { ActionResultCard } from "./cards/ActionResultCard";
import { ApprovalCard } from "./cards/ApprovalCard";
import { ClarificationChips } from "./cards/ClarificationChips";
import { DataCard, type DataCardColumn, type DataCardKpi } from "./cards/DataCard";
import { ExecutionTrace } from "./cards/ExecutionTrace";
import { TelemetryFooter } from "./cards/TelemetryFooter";
import { ThemePreviewCard } from "./cards/ThemePreviewCard";

interface AgentMessageListProps {
  messages: AgentMessageItem[];
  isStreaming: boolean;
  compact?: boolean;
  onApprove: (params: {
    runId: string;
    approvalId: string;
    typedConfirmation?: string;
  }) => Promise<void>;
  onReject: (params: {
    runId: string;
    approvalId: string;
    reason?: string;
  }) => Promise<void>;
  onUndo: (auditId: string) => Promise<{ success: boolean; summary: string }>;
  onSelectClarification: (option: string) => void;
  onRetryPrompt?: (prompt: string) => void;
  onExpandCanvas?: (artifact: CanvasArtifact) => void;
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded bg-[#F5F5F5] border border-[#E5E5E5] font-mono text-[11.5px] text-[#000000]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return (
        <strong key={idx} className="font-semibold text-[#000000]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function MarkdownProse({ content }: { content: string }) {
  if (!content) return null;

  const blocks = content.split(/(```[\s\S]*?```)/g);
  return (
    <div className="space-y-2 text-[13.5px] leading-relaxed text-[#171717]">
      {blocks.map((block, bIdx) => {
        if (block.startsWith("```") && block.endsWith("```")) {
          const lines = block.slice(3, -3).split("\n");
          const firstLine = lines[0]?.trim() || "";
          const codeBody = (lines.length > 1 && /^[a-z0-9_-]+$/i.test(firstLine)
            ? lines.slice(1)
            : lines
          ).join("\n");
          return (
            <pre
              key={bIdx}
              className="p-2.5 rounded-md bg-[#FAFAFA] border border-[#E5E5E5] font-mono text-[11.5px] overflow-x-auto text-[#171717]"
            >
              <code>{codeBody}</code>
            </pre>
          );
        }

        const paragraphs = block
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean);

        return paragraphs.map((para, pIdx) => {
          const lines = para.split("\n");
          const isList = lines.every(
            (l) => /^[-*•]\s+/.test(l.trim()) || /^\d+\.\s+/.test(l.trim())
          );

          if (isList) {
            return (
              <ul key={`${bIdx}-${pIdx}`} className="space-y-1 pl-4 list-disc">
                {lines.map((l, lIdx) => (
                  <li key={lIdx} className="text-[13.5px]">
                    {renderInlineMarkdown(l.trim().replace(/^([-*•]|\d+\.)\s+/, ""))}
                  </li>
                ))}
              </ul>
            );
          }

          if (para.startsWith("### ")) {
            return (
              <h4 key={`${bIdx}-${pIdx}`} className="text-xs font-semibold uppercase tracking-wide text-[#525252] pt-1">
                {renderInlineMarkdown(para.slice(4))}
              </h4>
            );
          }
          if (para.startsWith("## ") || para.startsWith("# ")) {
            return (
              <h3 key={`${bIdx}-${pIdx}`} className="text-sm font-semibold text-[#000000] pt-1">
                {renderInlineMarkdown(para.replace(/^#{1,3}\s+/, ""))}
              </h3>
            );
          }

          return (
            <p key={`${bIdx}-${pIdx}`} className="whitespace-pre-wrap break-words">
              {renderInlineMarkdown(para)}
            </p>
          );
        });
      })}
    </div>
  );
}

function renderCard(
  card: UiCardEnvelope,
  opts: {
    compact: boolean;
    disabled: boolean;
    onApprove: AgentMessageListProps["onApprove"];
    onReject: AgentMessageListProps["onReject"];
    onUndo: AgentMessageListProps["onUndo"];
    onSelectClarification: AgentMessageListProps["onSelectClarification"];
    onExpandCanvas?: AgentMessageListProps["onExpandCanvas"];
  }
) {
  const payload = card.uiPayload || {};

  if (card.uiComponentType === "approval_card") {
    const approvalId = String(payload.approvalId || "");
    const runId = String(payload.runId || "");
    const riskTier = Number(payload.riskTier ?? 2) as RiskTier;
    const diff = (payload.diff as DryRunDiff) || {
      title: String(payload.title || "Approval Required"),
      description: String(payload.description || ""),
      affectedCount: 1,
      items: [],
    };
    return (
      <ApprovalCard
        key={card.callId}
        approvalId={approvalId}
        runId={runId}
        toolName={card.toolName}
        riskTier={riskTier}
        title={String(payload.title || diff.title)}
        description={String(payload.description || diff.description)}
        diff={diff}
        status={card.approvalStatus || "PENDING"}
        onApprove={opts.onApprove}
        onReject={opts.onReject}
      />
    );
  }

  if (card.uiComponentType === "action_result") {
    return (
      <ActionResultCard
        key={card.callId}
        title={String(payload.title || card.toolName)}
        detail={typeof payload.detail === "string" ? payload.detail : undefined}
        status={typeof payload.status === "string" ? payload.status : "success"}
        deepLink={card.deepLink || (typeof payload.deepLink === "string" ? payload.deepLink : undefined)}
        undoSnapshotId={card.undoSnapshotId}
        initialRolledBack={card.rolledBack}
        onUndo={opts.onUndo}
      />
    );
  }

  if (card.uiComponentType === "data_card") {
    return (
      <DataCard
        key={card.callId}
        title={String(payload.title || card.toolName)}
        kpis={Array.isArray(payload.kpis) ? (payload.kpis as DataCardKpi[]) : undefined}
        columns={Array.isArray(payload.columns) ? (payload.columns as DataCardColumn[]) : undefined}
        rows={
          Array.isArray(payload.rows)
            ? (payload.rows as Array<Record<string, unknown>>)
            : undefined
        }
        compact={opts.compact}
        onExpandCanvas={opts.onExpandCanvas}
      />
    );
  }

  if (card.uiComponentType === "theme_preview") {
    return (
      <ThemePreviewCard
        key={card.callId}
        title={String(payload.title || "Theme Preview")}
        filePath={typeof payload.filePath === "string" ? payload.filePath : undefined}
        html={typeof payload.html === "string" ? payload.html : undefined}
        previewUrl={typeof payload.previewUrl === "string" ? payload.previewUrl : undefined}
        onExpandCanvas={opts.onExpandCanvas}
      />
    );
  }

  if (card.uiComponentType === "clarification_chips") {
    return (
      <ClarificationChips
        key={card.callId}
        question={typeof payload.question === "string" ? payload.question : undefined}
        options={Array.isArray(payload.options) ? payload.options.map(String) : []}
        disabled={opts.disabled}
        onSelect={opts.onSelectClarification}
      />
    );
  }

  return null;
}

export function AgentMessageList({
  messages,
  isStreaming,
  compact = false,
  onApprove,
  onReject,
  onUndo,
  onSelectClarification,
  onRetryPrompt,
  onExpandCanvas,
}: AgentMessageListProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);
  const [showJumpButton, setShowJumpButton] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isNear = distanceFromBottom < 80;
    nearBottomRef.current = isNear;
    setShowJumpButton(!isNear && messages.length > 0);
  };

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || !nearBottomRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, isStreaming]);

  const jumpToLatest = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    nearBottomRef.current = true;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    setShowJumpButton(false);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="relative flex-1 min-h-0 flex flex-col">
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className={`flex-1 overflow-y-auto ${compact ? "px-3 py-3 space-y-4" : "px-4 sm:px-6 py-5 space-y-5"}`}
      >
        {messages.map((msg, index) => {
          const isUser = msg.role === "user";
          if (isUser) {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-md bg-[#F5F5F5] border border-[#E5E5E5] px-3 py-2 text-[13.5px] text-[#000000]">
                  {msg.mentions && msg.mentions.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-1.5">
                      {msg.mentions.map((m) => (
                        <span
                          key={`${m.kind}-${m.id}`}
                          className="inline-flex items-center px-1.5 py-0.5 rounded bg-white border border-[#E5E5E5] text-[10px] font-mono text-[#525252]"
                        >
                          @{m.kind}:{m.label}
                        </span>
                      ))}
                    </div>
                  )}
                  {msg.attachments && msg.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-1.5">
                      {msg.attachments.map((att, aIdx) => (
                        <span
                          key={att.id || aIdx}
                          className="inline-flex items-center px-1.5 py-0.5 rounded bg-white border border-[#E5E5E5] text-[10px] font-mono text-[#525252]"
                        >
                          {att.name}
                        </span>
                      ))}
                    </div>
                  )}
                  <p className="whitespace-pre-wrap break-words leading-relaxed">
                    {msg.content}
                  </p>
                </div>
              </div>
            );
          }

          const priorUserMsg = messages
            .slice(0, index)
            .reverse()
            .find((m) => m.role === "user");

          return (
            <div key={msg.id} className="group space-y-1">
              {msg.steps && msg.steps.length > 0 && (
                <ExecutionTrace
                  steps={msg.steps}
                  isRunning={msg.status === "running"}
                />
              )}

              {msg.status === "running" && !msg.content && (!msg.steps || msg.steps.length === 0) && (
                <div className="flex items-center gap-2 py-1 text-xs text-[#737373]">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#171717] animate-pulse" />
                  <span>Thinking...</span>
                </div>
              )}

              {msg.content && <MarkdownProse content={msg.content} />}

              {msg.cards &&
                msg.cards.map((card) =>
                  renderCard(card, {
                    compact,
                    disabled: isStreaming,
                    onApprove,
                    onReject,
                    onUndo,
                    onSelectClarification,
                    onExpandCanvas,
                  })
                )}

              {msg.status !== "running" && (
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <div className="flex-1 min-w-0">
                    <TelemetryFooter metrics={msg.metrics} compact={compact} />
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                    {msg.content && (
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.content)}
                        className="p-1 rounded border border-transparent hover:border-[#E5E5E5] hover:bg-[#FAFAFA] text-[#737373] hover:text-[#000000] cursor-pointer"
                        title="Copy response"
                      >
                        {copiedId === msg.id ? (
                          <Check className="w-3 h-3 text-[#10B981]" />
                        ) : (
                          <Copy className="w-3 h-3 stroke-[1.5]" />
                        )}
                      </button>
                    )}
                    {onRetryPrompt && priorUserMsg && (
                      <button
                        type="button"
                        onClick={() => onRetryPrompt(priorUserMsg.content)}
                        disabled={isStreaming}
                        className="p-1 rounded border border-transparent hover:border-[#E5E5E5] hover:bg-[#FAFAFA] text-[#737373] hover:text-[#000000] disabled:opacity-40 cursor-pointer"
                        title="Retry prompt"
                      >
                        <RotateCw className="w-3 h-3 stroke-[1.5]" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {showJumpButton && (
        <button
          type="button"
          onClick={jumpToLatest}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 h-7 px-3 rounded-full bg-white border border-[#E5E5E5] shadow-[0_2px_8px_rgba(0,0,0,0.08)] text-[11px] font-medium text-[#171717] hover:bg-[#FAFAFA] flex items-center gap-1.5 cursor-pointer z-10"
        >
          <ArrowDown className="w-3 h-3 stroke-[1.5]" />
          <span>Jump to latest</span>
        </button>
      )}
    </div>
  );
}
