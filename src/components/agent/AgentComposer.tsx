"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  AtSign,
  Loader2,
  Paperclip,
  Square,
  X,
} from "lucide-react";
import type { AgentRoleMode, ExecutionMode, ModelTier } from "@/lib/agent/types";
import type { UiAttachmentItem, UiMentionItem } from "./client-types";
import { AxesVoiceWaveIcon } from "./icons/AxesMark";

interface SlashCommandOption {
  command: string;
  description: string;
  tierLabel: string;
  founderOnly?: boolean;
}

const SLASH_COMMANDS: SlashCommandOption[] = [
  { command: "/digest", description: "Instant today store KPI summary", tierLabel: "0 tok" },
  { command: "/low-stock", description: "Check low & out-of-stock SKUs", tierLabel: "0 tok" },
  { command: "/cod-risk", description: "Scan open COD orders for risk signals", tierLabel: "0 tok" },
  { command: "/top-products", description: "30-day revenue leaders", tierLabel: "0 tok" },
  { command: "/approve", description: "Approve pending governance action", tierLabel: "HITL" },
  { command: "/reject", description: "Reject pending action safely", tierLabel: "HITL" },
  { command: "/undo", description: "Rollback last Tier 1/2 change", tierLabel: "Undo" },
  { command: "/clear", description: "Start a fresh thread cleanly", tierLabel: "UI" },
  { command: "/briefing", description: "Executive cross-store briefing", tierLabel: "Founder", founderOnly: true },
  { command: "/cod-sweep", description: "Global repeat COD offender sweep", tierLabel: "Founder", founderOnly: true },
  { command: "/store-audit", description: "Deep audit client stores & health", tierLabel: "Founder", founderOnly: true },
  { command: "/launch-check", description: "Pre-deploy SEO, GEO & domain readiness", tierLabel: "Founder", founderOnly: true },
];

interface AgentComposerProps {
  roleMode: AgentRoleMode;
  isStreaming: boolean;
  executionMode: ExecutionMode;
  onChangeExecutionMode: (mode: ExecutionMode) => void;
  forceTier: ModelTier | null;
  onChangeForceTier: (tier: ModelTier | null) => void;
  modelId: string;
  onSend: (
    text: string,
    opts?: {
      mentions?: UiMentionItem[];
      attachments?: UiAttachmentItem[];
      steerIfRunning?: boolean;
    }
  ) => Promise<void>;
  onStop: () => Promise<void>;
  onClearThread?: () => void;
  lastUserPrompt?: string;
  draftRestoreText?: string | null;
  onClearDraftRestore?: () => void;
  compact?: boolean;
  placeholder?: string;
}

export function AgentComposer({
  roleMode,
  isStreaming,
  executionMode,
  onChangeExecutionMode,
  forceTier,
  onChangeForceTier,
  modelId,
  onSend,
  onStop,
  onClearThread,
  lastUserPrompt,
  draftRestoreText,
  onClearDraftRestore,
  compact = false,
  placeholder,
}: AgentComposerProps) {
  const [text, setText] = useState("");
  const [mentions, setMentions] = useState<UiMentionItem[]>([]);
  const [attachments, setAttachments] = useState<UiAttachmentItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [slashIndex, setSlashIndex] = useState(0);
  const [mentionResults, setMentionResults] = useState<UiMentionItem[]>([]);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (!draftRestoreText) return;
    const timer = setTimeout(() => {
      setText(draftRestoreText);
      onClearDraftRestore?.();
      textareaRef.current?.focus();
    }, 0);
    return () => clearTimeout(timer);
  }, [draftRestoreText, onClearDraftRestore]);

  // Auto-grow height (1-6 rows)
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [text]);

  // `/` Slash autocomplete matching
  const slashMatches = useMemo(() => {
    if (!text.startsWith("/") || text.includes(" ")) return [];
    const q = text.toLowerCase();
    return SLASH_COMMANDS.filter((c) => {
      if (c.founderOnly && roleMode !== "FOUNDER_OWNER") return false;
      if (roleMode === "PUBLIC_SHOPPER") return false;
      return c.command.startsWith(q);
    });
  }, [text, roleMode]);

  const activeSlashIndex =
    slashMatches.length > 0 ? Math.min(slashIndex, slashMatches.length - 1) : 0;

  // Derived `@query` from text (zero setState-in-effect)
  const mentionQuery = useMemo(() => {
    if (roleMode === "PUBLIC_SHOPPER") return null;
    const match = text.match(/(?:^|\s)@([\w.-]{0,40})$/);
    return match ? match[1] : null;
  }, [text, roleMode]);

  // Debounced `@` fetch
  useEffect(() => {
    if (mentionQuery === null) return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/agent/mentions?q=${encodeURIComponent(mentionQuery)}`
        );
        if (!res.ok) return;
        const json = (await res.json()) as { items?: UiMentionItem[] };
        setMentionResults(json.items || []);
        setMentionIndex(0);
      } catch {
        // ignore
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [mentionQuery]);

  const handleUploadFile = async (file: File) => {
    setErrorBanner(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/agent/upload", { method: "POST", body: form });
      const data = (await res.json()) as {
        ok?: boolean;
        attachment?: UiAttachmentItem;
        error?: string;
      };
      if (!res.ok || !data.attachment) {
        throw new Error(data.error || "Upload failed.");
      }
      setAttachments((prev) => [...prev, data.attachment!]);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const toggleRecording = async () => {
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }

    setErrorBanner(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (blob.size === 0) return;
        setTranscribing(true);
        try {
          const form = new FormData();
          form.append("audio", blob, "voice.webm");
          const res = await fetch("/api/agent/transcribe", { method: "POST", body: form });
          const data = (await res.json()) as { ok?: boolean; text?: string; error?: string };
          if (!res.ok || !data.ok) {
            throw new Error(data.error || "Transcription unavailable.");
          }
          if (data.text) {
            setText((prev) => (prev ? `${prev} ${data.text}` : data.text!));
            textareaRef.current?.focus();
          }
        } catch (err) {
          setErrorBanner(err instanceof Error ? err.message : "Voice transcription failed.");
        } finally {
          setTranscribing(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setErrorBanner("Microphone permission denied or unavailable.");
    }
  };

  const applySlashSelect = (cmd: string) => {
    if (cmd === "/clear" && onClearThread) {
      setText("");
      onClearThread();
      return;
    }
    setText(`${cmd} `);
    textareaRef.current?.focus();
  };

  const applyMentionSelect = (item: UiMentionItem) => {
    setMentions((prev) =>
      prev.some((m) => m.id === item.id && m.kind === item.kind) ? prev : [...prev, item]
    );
    setText((prev) => prev.replace(/(?:^|\s)@[\w.-]*$/, (full) => (full.startsWith(" ") ? " " : "")));
    setMentionResults([]);
    textareaRef.current?.focus();
  };

  const submitCurrent = async () => {
    const trimmed = text.trim();
    if (!trimmed) return;

    if (trimmed === "/clear" && onClearThread) {
      setText("");
      onClearThread();
      return;
    }

    const currentMentions = [...mentions];
    const currentAttachments = [...attachments];
    setText("");
    setMentions([]);
    setAttachments([]);
    setMentionResults([]);
    setErrorBanner(null);

    await onSend(trimmed, {
      mentions: currentMentions,
      attachments: currentAttachments,
      steerIfRunning: true,
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (slashMatches.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSlashIndex((activeSlashIndex + 1) % slashMatches.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSlashIndex((activeSlashIndex - 1 + slashMatches.length) % slashMatches.length);
        return;
      }
      if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey)) {
        e.preventDefault();
        applySlashSelect(slashMatches[activeSlashIndex].command);
        return;
      }
    }

    if (mentionResults.length > 0 && mentionQuery !== null) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setMentionIndex((i) => (i + 1) % mentionResults.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setMentionIndex((i) => (i - 1 + mentionResults.length) % mentionResults.length);
        return;
      }
      if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey)) {
        e.preventDefault();
        applyMentionSelect(mentionResults[mentionIndex]);
        return;
      }
    }

    if (e.key === "Escape") {
      setMentionResults([]);
      return;
    }

    if (e.key === "ArrowUp" && !text && lastUserPrompt) {
      e.preventDefault();
      setText(lastUserPrompt);
      return;
    }

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submitCurrent();
    }
  };

  return (
    <div
      className={`relative border-t border-[#E5E5E5] bg-white ${
        compact ? "p-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))]" : "p-3 sm:p-4"
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        const f = e.dataTransfer.files?.[0];
        if (f) void handleUploadFile(f);
      }}
    >
      {/* `/` Slash Command Popover */}
      {slashMatches.length > 0 && (
        <div className="absolute bottom-full left-3 right-3 mb-1.5 rounded-md border border-[#E5E5E5] bg-white shadow-[0_8px_24px_rgba(0,0,0,0.08)] overflow-hidden z-30 max-h-56 overflow-y-auto">
          <div className="px-2.5 py-1 bg-[#FAFAFA] border-b border-[#E5E5E5] text-[10px] font-mono uppercase tracking-wider text-[#737373]">
            Slash Commands
          </div>
          {slashMatches.map((cmd, idx) => (
            <button
              key={cmd.command}
              type="button"
              onClick={() => applySlashSelect(cmd.command)}
              className={`w-full px-3 py-1.5 text-left flex items-center justify-between gap-2 text-xs cursor-pointer ${
                idx === activeSlashIndex ? "bg-[#F5F5F5] text-[#000000]" : "hover:bg-[#FAFAFA] text-[#171717]"
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono font-semibold text-[#000000] shrink-0">
                  {cmd.command}
                </span>
                <span className="text-[#737373] truncate">{cmd.description}</span>
              </div>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-[#E5E5E5] bg-white text-[#525252] shrink-0">
                {cmd.tierLabel}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* `@` Mention Popover */}
      {mentionQuery !== null && (
        <div className="absolute bottom-full left-3 right-3 mb-1.5 rounded-md border border-[#E5E5E5] bg-white shadow-[0_8px_24px_rgba(0,0,0,0.08)] overflow-hidden z-30 max-h-56 overflow-y-auto">
          <div className="px-2.5 py-1 bg-[#FAFAFA] border-b border-[#E5E5E5] text-[10px] font-mono uppercase tracking-wider text-[#737373] flex justify-between">
            <span>Mention Record (@{mentionQuery})</span>
            <span>Enter to attach</span>
          </div>
          {mentionResults.length === 0 ? (
            <div className="px-3 py-2.5 text-xs text-[#737373]">
              No matching products, orders, categories, or customers.
            </div>
          ) : (
            mentionResults.map((item, idx) => (
              <button
                key={`${item.kind}-${item.id}`}
                type="button"
                onClick={() => applyMentionSelect(item)}
                className={`w-full px-3 py-1.5 text-left flex items-center justify-between gap-2 text-xs cursor-pointer ${
                  idx === mentionIndex ? "bg-[#F5F5F5]" : "hover:bg-[#FAFAFA]"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#F5F5F5] border border-[#E5E5E5] text-[#525252] shrink-0">
                    {item.kind}
                  </span>
                  <span className="font-medium text-[#171717] truncate">{item.label}</span>
                </div>
                {item.subtitle && (
                  <span className="text-[11px] font-mono text-[#737373] truncate shrink-0">
                    {item.subtitle}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      )}

      {errorBanner && (
        <div className="mb-2 px-2.5 py-1.5 rounded border border-[#FCA5A5] bg-[#FEF2F2] text-[11px] text-[#B91C1C] flex items-center justify-between">
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="text-[#B91C1C] cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Selected Mentions & Attachments Pills */}
      {(mentions.length > 0 || attachments.length > 0) && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {mentions.map((m) => (
            <span
              key={`${m.kind}-${m.id}`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FAFAFA] border border-[#E5E5E5] text-[11px] font-mono text-[#171717]"
            >
              <span>@{m.kind}:{m.label}</span>
              <button
                type="button"
                onClick={() =>
                  setMentions((prev) =>
                    prev.filter((x) => !(x.id === m.id && x.kind === m.kind))
                  )
                }
                className="text-[#737373] hover:text-black cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          {attachments.map((att, idx) => (
            <span
              key={att.id || idx}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F5F5F5] border border-[#E5E5E5] text-[11px] font-mono text-[#171717]"
            >
              <Paperclip className="w-2.5 h-2.5 text-[#737373]" />
              <span className="max-w-[140px] truncate">{att.name}</span>
              <button
                type="button"
                onClick={() =>
                  setAttachments((prev) => prev.filter((_, i) => i !== idx))
                }
                className="text-[#737373] hover:text-black cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div
        className={`rounded-lg border transition-colors bg-white ${
          dragActive
            ? "border-[#000000] bg-[#FAFAFA]"
            : "border-[#E5E5E5] focus-within:border-[#000000]"
        }`}
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={(e) => {
            const items = Array.from(e.clipboardData?.items || []);
            const fileItem = items.find((i) => i.kind === "file");
            if (fileItem) {
              const f = fileItem.getAsFile();
              if (f) {
                e.preventDefault();
                void handleUploadFile(f);
              }
            }
          }}
          placeholder={
            placeholder ||
            (isStreaming
              ? "Type a steering note & press Enter to redirect..."
              : roleMode === "FOUNDER_OWNER"
              ? "Ask Axes Founder Console · / commands · @ mention store or entity"
              : "Ask Axes Agent · / for commands · @ to attach product or order")
          }
          className="w-full px-3 pt-2.5 pb-1.5 text-[13.5px] bg-transparent outline-none resize-none text-[#171717] placeholder:text-[#A3A3A3]"
        />

        <div className="px-2.5 pb-2 pt-1 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 flex-wrap">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.csv,.json,.txt,.md"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleUploadFile(f);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              title="Attach image, CSV, or JSON"
              className="h-7 w-7 rounded border border-transparent hover:border-[#E5E5E5] hover:bg-[#FAFAFA] flex items-center justify-center text-[#737373] hover:text-[#000000] cursor-pointer"
            >
              {uploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Paperclip className="w-3.5 h-3.5 stroke-[1.5]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setText((prev) => (prev.endsWith("@") ? prev : `${prev}@`));
                textareaRef.current?.focus();
              }}
              title="Mention product, order, or store"
              className="h-7 w-7 rounded border border-transparent hover:border-[#E5E5E5] hover:bg-[#FAFAFA] flex items-center justify-center text-[#737373] hover:text-[#000000] cursor-pointer"
            >
              <AtSign className="w-3.5 h-3.5 stroke-[1.5]" />
            </button>

            <button
              type="button"
              onClick={toggleRecording}
              disabled={transcribing}
              title={recording ? "Stop recording" : "Voice dictation"}
              className={`h-7 px-2 rounded border flex items-center gap-1 text-[11px] font-medium cursor-pointer transition-colors ${
                recording
                  ? "border-[#EF4444] bg-[#FEF2F2] text-[#B91C1C]"
                  : "border-transparent hover:border-[#E5E5E5] hover:bg-[#FAFAFA] text-[#737373] hover:text-[#000000]"
              }`}
            >
              {transcribing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <AxesVoiceWaveIcon
                  className={`w-3.5 h-3.5 ${recording ? "animate-pulse" : ""}`}
                />
              )}
              {recording && <span className="font-mono text-[10px]">REC</span>}
            </button>

            {/* Execution Governance Selector */}
            {!compact && (
              <div className="hidden sm:flex items-center rounded border border-[#E5E5E5] bg-[#FAFAFA] p-0.5 ml-1">
                {(["default", "auto", "turbo"] as ExecutionMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onChangeExecutionMode(m)}
                    className={`px-1.5 py-0.5 rounded-xs text-[10px] font-mono capitalize cursor-pointer ${
                      executionMode === m
                        ? "bg-white border border-[#E5E5E5] text-[#000000] font-semibold"
                        : "text-[#737373] hover:text-[#000000]"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            )}

            {/* Tier Selector */}
            <button
              type="button"
              onClick={() =>
                onChangeForceTier(
                  forceTier === null ? "tier2" : forceTier === "tier2" ? "tier1" : null
                )
              }
              title="Routing tier (Auto routes fast vs frontier automatically)"
              className="h-6 px-1.5 rounded border border-[#E5E5E5] bg-[#FAFAFA] hover:bg-[#F5F5F5] text-[10px] font-mono text-[#525252] cursor-pointer"
            >
              {forceTier === "tier2" ? "Frontier" : forceTier === "tier1" ? "Fast" : modelId}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {isStreaming && (
              <button
                type="button"
                onClick={onStop}
                title="Stop generation"
                className="h-7 px-2.5 rounded bg-[#FAFAFA] border border-[#E5E5E5] hover:bg-[#F5F5F5] text-[#171717] text-xs font-medium flex items-center gap-1 cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Stop</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void submitCurrent()}
              disabled={!text.trim()}
              title={isStreaming ? "Steer agent now" : "Send message"}
              className="h-7 w-7 rounded bg-[#000000] hover:bg-[#262626] disabled:bg-[#E5E5E5] disabled:text-[#A3A3A3] text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5 stroke-[2]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
