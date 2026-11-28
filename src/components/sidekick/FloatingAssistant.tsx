"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useCopilotChatInternal } from "@copilotkit/react-core";
import { CopilotChat, type InputProps } from "@copilotkit/react-ui";
import "@copilotkit/react-ui/styles.css";
import {
  ArrowUp,
  Brain,
  Check,
  ChevronDown,
  Cpu,
  FileText,
  History,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Minus,
  Paperclip,
  Pencil,
  Plus,
  Shield,
  Sliders,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { useSidekick } from "./SidekickProvider";
import {
  EXECUTION_MODE_META,
  MODEL_CATALOG,
  THINKING_LABELS,
  getModelSpec,
  resolveThinkingEffortForModel,
  type ExecutionMode,
  type SidekickProviderId,
  type ThinkingEffort,
} from "@/lib/sidekick/models";
import { SIDEKICK_PROVIDERS } from "@/lib/sidekick/byok";

interface UploadedAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: "image" | "document";
  previewUrl?: string;
  extractedText: string;
}

interface ConversationSummary {
  id: string;
  title: string;
  mode: ExecutionMode;
  model_id: string;
  reasoning_level: string;
  updated_at: string;
}

type PopoverKind = "model" | "thinking" | "mode" | null;

interface ComposerContextValue {
  draftText: string;
  setDraftText: React.Dispatch<React.SetStateAction<string>>;
  attachments: UploadedAttachment[];
  setAttachments: React.Dispatch<React.SetStateAction<UploadedAttachment[]>>;
  uploading: boolean;
  isRecording: boolean;
  isTranscribing: boolean;
  recordingSeconds: number;
  openPopover: PopoverKind;
  setOpenPopover: React.Dispatch<React.SetStateAction<PopoverKind>>;
  byokConfig: ReturnType<typeof useSidekick>["byokConfig"];
  activeModelSpec: ReturnType<typeof getModelSpec>;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  uploadFiles: (files: FileList | File[]) => Promise<void>;
  toggleRecording: () => Promise<void>;
  handleModelSelect: (provider: SidekickProviderId, modelId: string) => void;
  handleModeSelect: (mode: ExecutionMode) => void;
  handleThinkingSelect: (effort: ThinkingEffort) => void;
  ensureConversationBackground: (firstText: string) => void;
  setErrorBanner: React.Dispatch<React.SetStateAction<string | null>>;
}

const ComposerContext = React.createContext<ComposerContextValue | null>(null);

function FloatingComposer({ inProgress, onSend, onStop }: InputProps) {
  const ctx = React.useContext(ComposerContext);
  if (!ctx) return null;

  const {
    draftText,
    setDraftText,
    attachments,
    setAttachments,
    uploading,
    isRecording,
    isTranscribing,
    recordingSeconds,
    openPopover,
    setOpenPopover,
    byokConfig,
    activeModelSpec,
    fileInputRef,
    uploadFiles,
    toggleRecording,
    handleModelSelect,
    handleModeSelect,
    handleThinkingSelect,
    ensureConversationBackground,
    setErrorBanner,
  } = ctx;

  const submitCurrent = async () => {
    const text = draftText.trim();
    if ((!text && attachments.length === 0) || inProgress) return;
    setOpenPopover(null);
    setErrorBanner(null);

    let finalContent = text;
    if (attachments.length > 0) {
      const attachmentContext = attachments
        .map(
          (a) =>
            `\n\n--- Attached File: ${a.name} (${a.mimeType}, ${Math.round(a.size / 1024)} KB) ---\n${a.extractedText}`
        )
        .join("");
      finalContent = `${text || "Please analyze the attached file(s)."}${attachmentContext}`;
      setAttachments([]);
    }

    setDraftText("");
    ensureConversationBackground(text || "File analysis");
    await onSend(finalContent);
  };

  return (
    <div className="p-3 border-t border-[#E5E5E5] bg-white shrink-0 relative">
      {openPopover === "model" && (
        <div className="absolute bottom-full left-3 right-3 mb-2 bg-white border border-[#E5E5E5] rounded-lg shadow-xl p-2.5 max-h-72 overflow-y-auto z-20 space-y-2">
          <div className="text-[11px] font-semibold text-black px-1">
            Select Provider & Model
          </div>
          {(Object.keys(MODEL_CATALOG) as SidekickProviderId[]).map((pid) => (
            <div key={pid} className="space-y-1">
              <div className="text-[10px] font-mono uppercase text-[#737373] px-1">
                {SIDEKICK_PROVIDERS[pid].label}
              </div>
              {MODEL_CATALOG[pid].map((m) => {
                const selected =
                  byokConfig.provider === pid && byokConfig.model === m.id;
                return (
                  <button
                    key={`${pid}:${m.id}`}
                    type="button"
                    onClick={() => handleModelSelect(pid, m.id)}
                    className={`w-full text-left px-2.5 py-1.5 rounded text-xs flex items-center justify-between gap-2 cursor-pointer ${
                      selected
                        ? "bg-black text-white"
                        : "hover:bg-[#F5F5F5] text-black"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">{m.label}</div>
                      <div
                        className={`text-[10px] truncate ${
                          selected ? "text-neutral-300" : "text-[#737373]"
                        }`}
                      >
                        {m.contextWindow} ctx · {m.description}
                      </div>
                    </div>
                    {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {openPopover === "thinking" && (
        <div className="absolute bottom-full left-3 mb-2 w-60 bg-white border border-[#E5E5E5] rounded-lg shadow-xl p-2 z-20 space-y-1">
          <div className="text-[11px] font-semibold text-black px-1.5 py-0.5">
            Thinking Effort
          </div>
          {activeModelSpec.thinkingLevels.length === 0 ? (
            <div className="text-[11px] text-[#737373] px-1.5 py-1">
              {activeModelSpec.label} does not expose configurable thinking levels.
            </div>
          ) : (
            activeModelSpec.thinkingLevels.map((lvl) => {
              const active = byokConfig.thinkingEffort === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => handleThinkingSelect(lvl)}
                  className={`w-full text-left px-2.5 py-1.5 rounded text-xs flex items-center justify-between cursor-pointer ${
                    active ? "bg-black text-white" : "hover:bg-[#F5F5F5] text-black"
                  }`}
                >
                  <span>{THINKING_LABELS[lvl]}</span>
                  {active && <Check className="w-3.5 h-3.5" />}
                </button>
              );
            })
          )}
        </div>
      )}

      {openPopover === "mode" && (
        <div className="absolute bottom-full left-3 mb-2 w-72 bg-white border border-[#E5E5E5] rounded-lg shadow-xl p-2 z-20 space-y-1">
          <div className="text-[11px] font-semibold text-black px-1.5 py-0.5">
            Execution Mode
          </div>
          {(["default", "auto", "turbo"] as ExecutionMode[]).map((m) => {
            const meta = EXECUTION_MODE_META[m];
            const active = byokConfig.mode === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => handleModeSelect(m)}
                className={`w-full text-left px-2.5 py-2 rounded text-xs cursor-pointer ${
                  active ? "bg-black text-white" : "hover:bg-[#F5F5F5] text-black"
                }`}
              >
                <div className="flex items-center justify-between font-medium">
                  <span>{meta.label}</span>
                  {active && <Check className="w-3.5 h-3.5" />}
                </div>
                <div
                  className={`text-[10px] mt-0.5 ${
                    active ? "text-neutral-300" : "text-[#737373]"
                  }`}
                >
                  {meta.policyDesc}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="inline-flex items-center gap-1.5 px-2 py-1 bg-[#FAFAFA] border border-[#E5E5E5] rounded text-[11px] text-black max-w-[200px]"
            >
              {att.kind === "image" ? (
                <ImageIcon className="w-3 h-3 text-[#525252] shrink-0" />
              ) : (
                <FileText className="w-3 h-3 text-[#525252] shrink-0" />
              )}
              <span className="truncate">{att.name}</span>
              <button
                type="button"
                onClick={() =>
                  setAttachments((prev) => prev.filter((x) => x.id !== att.id))
                }
                className="text-[#737373] hover:text-black cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="border border-[#E5E5E5] focus-within:border-black rounded-lg bg-[#FAFAFA] transition-colors">
        <textarea
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submitCurrent();
            }
          }}
          onPaste={(e) => {
            const files = e.clipboardData?.files;
            if (files && files.length > 0) {
              e.preventDefault();
              uploadFiles(files);
            }
          }}
          rows={2}
          placeholder={
            isRecording
              ? `Recording voice (${recordingSeconds}s)...`
              : isTranscribing
              ? "Transcribing speech..."
              : "Ask anything or delegate a store task..."
          }
          className="w-full resize-none bg-transparent px-3 pt-2.5 pb-1 text-xs text-black placeholder:text-[#737373] focus:outline-none"
        />

        <div className="px-2 pb-2 pt-1 flex items-center justify-between gap-1">
          <div className="flex items-center gap-1 flex-wrap">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) uploadFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              title="Attach files"
              className="h-7 w-7 flex items-center justify-center text-[#525252] hover:text-black hover:bg-white rounded transition-colors cursor-pointer disabled:opacity-50"
            >
              {uploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Paperclip className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                setOpenPopover((p) => (p === "mode" ? null : "mode"))
              }
              className="h-7 px-2 inline-flex items-center gap-1 text-[11px] font-medium text-black bg-white border border-[#E5E5E5] hover:border-black rounded transition-colors cursor-pointer"
              title="Execution mode"
            >
              {byokConfig.mode === "turbo" ? (
                <Zap className="w-3 h-3" />
              ) : (
                <Shield className="w-3 h-3" />
              )}
              <span>{EXECUTION_MODE_META[byokConfig.mode].label}</span>
              <ChevronDown className="w-3 h-3 text-[#737373]" />
            </button>

            <button
              type="button"
              onClick={() =>
                setOpenPopover((p) => (p === "model" ? null : "model"))
              }
              className="h-7 px-2 inline-flex items-center gap-1 text-[11px] font-medium text-black bg-white border border-[#E5E5E5] hover:border-black rounded transition-colors cursor-pointer max-w-[130px]"
              title="Select model"
            >
              <Cpu className="w-3 h-3 shrink-0" />
              <span className="truncate">{activeModelSpec.label}</span>
              <ChevronDown className="w-3 h-3 text-[#737373] shrink-0" />
            </button>

            {activeModelSpec.thinkingLevels.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setOpenPopover((p) => (p === "thinking" ? null : "thinking"))
                }
                className="h-7 px-2 inline-flex items-center gap-1 text-[11px] font-medium text-black bg-white border border-[#E5E5E5] hover:border-black rounded transition-colors cursor-pointer"
                title="Thinking effort"
              >
                <Brain className="w-3 h-3" />
                <span>
                  {byokConfig.thinkingEffort
                    ? THINKING_LABELS[byokConfig.thinkingEffort]
                    : "Default"}
                </span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={toggleRecording}
              disabled={isTranscribing}
              title={isRecording ? "Stop recording" : "Voice input"}
              className={`h-7 w-7 flex items-center justify-center rounded transition-colors cursor-pointer ${
                isRecording
                  ? "bg-red-600 text-white animate-pulse"
                  : "text-[#525252] hover:text-black hover:bg-white"
              }`}
            >
              {isTranscribing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : isRecording ? (
                <MicOff className="w-3.5 h-3.5" />
              ) : (
                <Mic className="w-3.5 h-3.5" />
              )}
            </button>

            {inProgress ? (
              <button
                type="button"
                onClick={() => onStop?.()}
                title="Stop generation"
                className="h-7 w-7 flex items-center justify-center bg-black hover:bg-neutral-800 text-white rounded transition-colors cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                disabled={!draftText.trim() && attachments.length === 0}
                onClick={submitCurrent}
                title="Send message"
                className="h-7 w-7 flex items-center justify-center bg-black hover:bg-neutral-800 text-white rounded transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function FloatingAssistant({ storeName }: { storeName: string }) {
  const { byokConfig, updateByokConfig } = useSidekick();
  const {
    messages,
    setMessages,
    reset,
    isLoading,
  } = useCopilotChatInternal();

  const [windowState, setWindowState] = useState<"closed" | "open" | "minimized">("closed");
  const [expanded, setExpanded] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [openPopover, setOpenPopover] = useState<PopoverKind>(null);

  const [attachments, setAttachments] = useState<UploadedAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Voice recording & TTS
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [draftText, setDraftText] = useState("");
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const lastSpokenIdRef = useRef<string | null>(null);

  // Conversations
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [editingConvId, setEditingConvId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const persistedCountRef = useRef(0);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeModelSpec = useMemo(
    () => getModelSpec(byokConfig.provider, byokConfig.model),
    [byokConfig.provider, byokConfig.model]
  );

  // Recording timer
  useEffect(() => {
    if (!isRecording) {
      setRecordingSeconds(0);
      return;
    }
    const t = setInterval(() => setRecordingSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [isRecording]);

  // Optional TTS for completed assistant messages
  useEffect(() => {
    if (
      !ttsEnabled ||
      isLoading ||
      typeof window === "undefined" ||
      !("speechSynthesis" in window)
    ) {
      return;
    }
    const last = [...messages]
      .reverse()
      .find(
        (m) =>
          m.role === "assistant" &&
          typeof m.content === "string" &&
          m.content.trim()
      );
    if (last && last.id !== lastSpokenIdRef.current) {
      lastSpokenIdRef.current = last.id;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(String(last.content).slice(0, 1200));
      window.speechSynthesis.speak(utter);
    }
  }, [messages, isLoading, ttsEnabled]);

  const loadConversations = async () => {
    try {
      const res = await fetch("/api/sidekick/conversations");
      const data = await res.json();
      if (data.success) {
        setConversations(data.conversations || []);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (windowState === "open" && showHistory) {
      loadConversations();
    }
  }, [windowState, showHistory]);

  // Persist completed messages to active conversation
  useEffect(() => {
    if (!activeConversationId || isLoading) return;
    const persistable = messages.filter(
      (m) =>
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim()
    );
    if (persistable.length <= persistedCountRef.current) return;

    const newOnes = persistable.slice(persistedCountRef.current);
    persistedCountRef.current = persistable.length;

    for (const msg of newOnes) {
      fetch(`/api/sidekick/conversations/${activeConversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: msg.role,
          content: String(msg.content),
          toolCalls: (msg as { toolCalls?: unknown[] }).toolCalls || [],
          status: "done",
        }),
      }).catch(() => {});
    }
  }, [messages, isLoading, activeConversationId]);

  const ensureConversationBackground = (firstMessageText: string) => {
    if (activeConversationId) return;
    fetch("/api/sidekick/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: firstMessageText.slice(0, 60) || "New conversation",
        mode: byokConfig.mode,
        modelId: byokConfig.model,
        reasoningLevel:
          byokConfig.thinkingEffort === "low" ||
          byokConfig.thinkingEffort === "high"
            ? byokConfig.thinkingEffort
            : "medium",
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.success && data.conversation?.id) {
          setActiveConversationId(data.conversation.id);
        }
      })
      .catch(() => {});
  };

  const handleNewConversation = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    reset();
    setActiveConversationId(null);
    persistedCountRef.current = 0;
    setAttachments([]);
    setErrorBanner(null);
    setShowHistory(false);
  };

  const handleSelectConversation = async (conv: ConversationSummary) => {
    try {
      const res = await fetch(`/api/sidekick/conversations/${conv.id}`);
      const data = await res.json();
      if (!data.success) return;

      const loaded = (data.messages || []).map(
        (m: { id: string; role: string; content: string }) => ({
          id: m.id,
          role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
          content: m.content,
        })
      );
      setMessages(loaded);
      persistedCountRef.current = loaded.length;
      setActiveConversationId(conv.id);
      updateByokConfig({
        ...byokConfig,
        mode: conv.mode || byokConfig.mode,
        model: conv.model_id || byokConfig.model,
      });
      setShowHistory(false);
    } catch {
      setErrorBanner("Failed to load conversation.");
    }
  };

  const handleRenameConversation = async (id: string) => {
    if (!editingTitle.trim()) {
      setEditingConvId(null);
      return;
    }
    await fetch(`/api/sidekick/conversations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: editingTitle.trim() }),
    });
    setEditingConvId(null);
    loadConversations();
  };

  const handleDeleteConversation = async (id: string) => {
    await fetch(`/api/sidekick/conversations/${id}`, { method: "DELETE" });
    if (activeConversationId === id) {
      handleNewConversation();
    }
    loadConversations();
  };

  const uploadFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    setUploading(true);
    setErrorBanner(null);

    try {
      for (const file of list) {
        const form = new FormData();
        form.append("file", file);
        const res = await fetch("/api/sidekick/upload", {
          method: "POST",
          body: form,
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setErrorBanner(data.error || `Failed to upload ${file.name}`);
          continue;
        }
        setAttachments((prev) => [...prev, data.attachment]);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const toggleRecording = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    setErrorBanner(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setErrorBanner("Microphone access is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        if (blob.size === 0) return;

        setIsTranscribing(true);
        try {
          const form = new FormData();
          form.append("audio", blob, "voice.webm");
          const headers: Record<string, string> = {
            "x-ai-provider": byokConfig.provider,
          };
          if (byokConfig.apiKey.trim()) headers["x-ai-key"] = byokConfig.apiKey.trim();

          const res = await fetch("/api/sidekick/transcribe", {
            method: "POST",
            headers,
            body: form,
          });
          const data = await res.json();
          if (!res.ok || !data.success) {
            setErrorBanner(data.error || "Transcription failed");
          } else if (data.text) {
            setDraftText((prev) => (prev ? `${prev} ${data.text}` : data.text));
          }
        } catch (err) {
          setErrorBanner(err instanceof Error ? err.message : "Transcription failed");
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setErrorBanner("Microphone permission denied. Please allow microphone access.");
    }
  };

  const handleModelSelect = (provider: SidekickProviderId, modelId: string) => {
    const nextThinking = resolveThinkingEffortForModel(
      provider,
      modelId,
      byokConfig.thinkingEffort
    );
    updateByokConfig({
      ...byokConfig,
      provider,
      model: modelId,
      thinkingEffort: nextThinking,
    });
    setOpenPopover(null);
  };

  const handleModeSelect = (mode: ExecutionMode) => {
    updateByokConfig({ ...byokConfig, mode });
    if (activeConversationId) {
      fetch(`/api/sidekick/conversations/${activeConversationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      }).catch(() => {});
    }
    setOpenPopover(null);
  };

  const handleThinkingSelect = (effort: ThinkingEffort) => {
    updateByokConfig({ ...byokConfig, thinkingEffort: effort });
    setOpenPopover(null);
  };

  return (
    <ComposerContext.Provider
      value={{
        draftText,
        setDraftText,
        attachments,
        setAttachments,
        uploading,
        isRecording,
        isTranscribing,
        recordingSeconds,
        openPopover,
        setOpenPopover,
        byokConfig,
        activeModelSpec,
        fileInputRef,
        uploadFiles,
        toggleRecording,
        handleModelSelect,
        handleModeSelect,
        handleThinkingSelect,
        ensureConversationBackground,
        setErrorBanner,
      }}
    >
      {windowState !== "open" && (
        <button
          type="button"
          onClick={() => setWindowState("open")}
          aria-label="Open Axes Assistant"
          className="fixed bottom-5 right-5 z-40 h-10 px-3.5 bg-black hover:bg-neutral-800 text-white text-xs font-medium inline-flex items-center gap-2.5 border border-[#262626] shadow-lg transition-all cursor-pointer rounded-full"
        >
          <img
            src="/axes-hub-logo.png"
            alt="Axes Hub"
            width={18}
            height={18}
            className="w-4.5 h-4.5 object-contain rounded-xs"
          />
          <span>
            {windowState === "minimized" && isLoading
              ? "Axes Assistant · Working..."
              : windowState === "minimized"
              ? "Axes Assistant (Active)"
              : "Axes Assistant"}
          </span>
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isLoading ? "bg-amber-400 animate-pulse" : "bg-emerald-400"
            }`}
          />
        </button>
      )}

      <div
        className={`${
          windowState === "open" ? "flex" : "hidden"
        } fixed z-50 bg-white border border-[#E5E5E5] shadow-2xl flex-col overflow-hidden transition-all duration-150 ${
          expanded
            ? "inset-0 sm:inset-auto sm:bottom-5 sm:right-5 sm:w-[640px] sm:h-[680px] sm:max-h-[calc(100vh-40px)] sm:rounded-xl"
            : "inset-0 sm:inset-auto sm:bottom-5 sm:right-5 sm:w-[440px] sm:h-[600px] sm:max-h-[calc(100vh-40px)] sm:rounded-xl"
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files?.length) {
            uploadFiles(e.dataTransfer.files);
          }
        }}
      >
        {isDragging && (
          <div className="absolute inset-0 z-30 bg-white/95 border-2 border-dashed border-black flex flex-col items-center justify-center p-6 text-center">
            <Paperclip className="w-6 h-6 text-black mb-2" />
            <p className="text-xs font-semibold text-black">Drop files to attach</p>
            <p className="text-[11px] text-[#737373] mt-1">
              Images, CSV, JSON, Markdown, or code files up to 10 MB
            </p>
          </div>
        )}

        <header className="h-12 px-3.5 border-b border-[#E5E5E5] bg-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 bg-black border border-black flex items-center justify-center shrink-0 rounded-md overflow-hidden p-1">
              <img
                src="/axes-hub-logo.png"
                alt="Axes Assistant"
                width={20}
                height={20}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-black tracking-tight truncate">
                  Axes Assistant
                </span>
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    isLoading ? "bg-amber-500 animate-pulse" : "bg-emerald-500"
                  }`}
                />
              </div>
              <div className="text-[10px] font-mono text-[#737373] truncate">
                {EXECUTION_MODE_META[byokConfig.mode].label} · {activeModelSpec.label}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={handleNewConversation}
              title="New conversation"
              className="w-7 h-7 flex items-center justify-center text-[#525252] hover:text-black hover:bg-[#F5F5F5] rounded transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              title="Conversation history"
              className={`w-7 h-7 flex items-center justify-center rounded transition-colors cursor-pointer ${
                showHistory
                  ? "bg-black text-white"
                  : "text-[#525252] hover:text-black hover:bg-[#F5F5F5]"
              }`}
            >
              <History className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (
                  ttsEnabled &&
                  typeof window !== "undefined" &&
                  "speechSynthesis" in window
                ) {
                  window.speechSynthesis.cancel();
                }
                setTtsEnabled((v) => !v);
              }}
              title={ttsEnabled ? "Disable spoken responses" : "Enable spoken responses"}
              className={`w-7 h-7 flex items-center justify-center rounded transition-colors cursor-pointer ${
                ttsEnabled
                  ? "bg-[#F5F5F5] text-black"
                  : "text-[#525252] hover:text-black hover:bg-[#F5F5F5]"
              }`}
            >
              {ttsEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
            </button>
            <Link
              href="/dashboard/settings/ai"
              title="Provider & API key settings"
              className="w-7 h-7 flex items-center justify-center text-[#525252] hover:text-black hover:bg-[#F5F5F5] rounded transition-colors"
            >
              <Sliders className="w-3.5 h-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              title={expanded ? "Restore size" : "Expand window"}
              className="hidden sm:flex w-7 h-7 items-center justify-center text-[#525252] hover:text-black hover:bg-[#F5F5F5] rounded transition-colors cursor-pointer"
            >
              {expanded ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setWindowState("minimized")}
              title="Minimize"
              className="w-7 h-7 flex items-center justify-center text-[#525252] hover:text-black hover:bg-[#F5F5F5] rounded transition-colors cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setWindowState("closed")}
              title="Close"
              className="w-7 h-7 flex items-center justify-center text-[#525252] hover:text-black hover:bg-[#F5F5F5] rounded transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {errorBanner && (
          <div className="px-3.5 py-2 bg-red-50 border-b border-red-200 text-[11px] text-red-700 flex items-center justify-between gap-2 shrink-0">
            <span className="truncate">{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="text-red-700 hover:text-red-900 shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {showHistory ? (
          <div className="flex-1 overflow-y-auto p-3.5 space-y-2 bg-[#FAFAFA]">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E5E5]">
              <span className="text-xs font-semibold text-black">Conversations</span>
              <button
                type="button"
                onClick={handleNewConversation}
                className="text-[11px] font-medium text-black hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>New</span>
              </button>
            </div>
            {conversations.length === 0 ? (
              <p className="text-xs text-[#737373] py-8 text-center">
                No saved conversations yet.
              </p>
            ) : (
              conversations.map((conv) => (
                <div
                  key={conv.id}
                  className={`p-2.5 border rounded-md bg-white flex items-center justify-between gap-2 ${
                    conv.id === activeConversationId ? "border-black" : "border-[#E5E5E5]"
                  }`}
                >
                  {editingConvId === conv.id ? (
                    <input
                      type="text"
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleRenameConversation(conv.id);
                        if (e.key === "Escape") setEditingConvId(null);
                      }}
                      onBlur={() => handleRenameConversation(conv.id)}
                      autoFocus
                      className="flex-1 text-xs px-2 py-1 border border-black rounded focus:outline-none"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSelectConversation(conv)}
                      className="flex-1 text-left min-w-0 cursor-pointer"
                    >
                      <div className="text-xs font-medium text-black truncate">
                        {conv.title}
                      </div>
                      <div className="text-[10px] font-mono text-[#737373] mt-0.5">
                        {conv.mode} · {conv.model_id}
                      </div>
                    </button>
                  )}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingConvId(conv.id);
                        setEditingTitle(conv.title);
                      }}
                      title="Rename"
                      className="p-1 text-[#737373] hover:text-black cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteConversation(conv.id)}
                      title="Delete"
                      className="p-1 text-[#737373] hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col axes-chat-shell">
            <CopilotChat
              className="h-full flex-1 flex flex-col"
              Input={FloatingComposer}
              labels={{
                title: "Axes Assistant",
                initial: `Hi! I'm Axes Assistant for ${storeName}. Ask me about your products, orders, customers, discounts, or analytics—or tell me what to update.`,
                placeholder: "Ask anything or delegate a store task...",
              }}
            />
          </div>
        )}
      </div>
    </ComposerContext.Provider>
  );
}
