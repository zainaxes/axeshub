"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  Clock,
  Briefcase,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
  ChevronUp,
  Mic,
  MicOff,
  AudioWaveform,
  ArrowUp,
  Trash2,
  Paperclip,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldAlert,
  Maximize2,
  Minimize2,
  PanelRight,
  Folder,
  Zap,
  ShieldCheck,
  Sliders,
  MousePointerClick,
  RefreshCw,
} from "lucide-react";
import {
  DEFAULT_AXES_AGENT_SETTINGS,
  type AxesAgentAttachment,
  type AxesAgentConversation,
  type AxesAgentMessage,
  type AxesAgentMode,
  type AxesAgentSettings,
  type AxesReasoningLevel,
} from "@/lib/axes-agent/types";
import type {
  BuilderCanvasContext,
  BuilderCanvasPatch,
} from "@/lib/axes-agent/agent-engine";
import { GeminiLiveVoiceClient } from "@/lib/axes-agent/live-client";
import { AxesAgentSettingsPanel } from "./AxesAgentSettingsPanel";
import {
  AxesAgentAutomationsView,
  AxesAgentCustomizationsView,
} from "./AxesAgentSubViews";

interface AxesAgentWorkspaceProps {
  storeName: string;
  storeSlug: string;
  userName?: string;
  /** "overlay" for floating dashboard modal, "builder-sidebar" for page builder */
  variant?: "overlay" | "builder-sidebar" | "builder-expanded";
  isMinimized?: boolean;
  onMinimize?: () => void;
  onToggleExpandBuilder?: () => void;
  builderContext?: BuilderCanvasContext;
  onApplyBuilderPatch?: (patch: BuilderCanvasPatch) => void;
  onCatalogMutated?: () => void;
  onRunningStateChange?: (running: boolean) => void;
  initialConversationId?: string | null;
}

type ActiveMainView = "chat" | "automations" | "customizations" | "settings";

const SLASH_ACTIONS = [
  { cmd: "/build-3d-store ", label: "Build 3D Ecommerce Store", desc: "Create multi-page 3D WebGL store + catalog" },
  { cmd: "/create-product ", label: "Create Product", desc: "Add product with price, SKU, stock & category" },
  { cmd: "/bogo-sale ", label: "Create BOGO / Voucher Sale", desc: "Launch Buy-One-Get-One or promo code" },
  { cmd: "/check-stock ", label: "Check Inventory & Low Stock", desc: "Audit product quantities" },
  { cmd: "/customer-count ", label: "Customer Profiles Count", desc: "See registered store profiles & loyalty" },
  { cmd: "/update-selected ", label: "Edit Selected Component", desc: "Modify selected button, text, icon, or color" },
];

const MENTION_TARGETS = [
  { token: "@home ", label: "Page: Home" },
  { token: "@products ", label: "Catalog: Products" },
  { token: "@orders ", label: "Store: Orders" },
  { token: "@customers ", label: "Profiles: Customers" },
  { token: "@loyalty ", label: "Program: Loyalty Points" },
  { token: "@discounts ", label: "Promos: Discounts & BOGO" },
  { token: "@selected ", label: "Canvas: Selected Element" },
];

const MODE_META: Record<AxesAgentMode, { label: string; short: string; desc: string }> = {
  turbo: { label: "Turbo", short: "Turbo", desc: "Autonomously decides & executes full multi-step plans" },
  auto: { label: "Auto", short: "Auto", desc: "Auto-executes safe steps; asks on choices/high risk" },
  review: { label: "Review Permission", short: "Review", desc: "Requests approval before every mutating step" },
  default: { label: "Default", short: "Default", desc: "Balanced assistant with standard safety checks" },
};

function formatRelativeAge(iso: string): string {
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `${days}d`;
}

export function AxesAgentWorkspace({
  storeName,
  storeSlug: _storeSlug,
  userName,
  variant = "overlay",
  isMinimized = false,
  onMinimize,
  onToggleExpandBuilder,
  builderContext,
  onApplyBuilderPatch,
  onCatalogMutated,
  onRunningStateChange,
  initialConversationId = null,
}: AxesAgentWorkspaceProps) {
  const isBuilderSidebar = variant === "builder-sidebar";

  const [sidebarCollapsed, setSidebarCollapsed] = useState(isBuilderSidebar);
  const [activeView, setActiveView] = useState<ActiveMainView>("chat");
  const [settings, setSettings] = useState<AxesAgentSettings>(DEFAULT_AXES_AGENT_SETTINGS);

  const [conversations, setConversations] = useState<AxesAgentConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    initialConversationId
  );
  const [messages, setMessages] = useState<AxesAgentMessage[]>([]);
  const [loadingConv, setLoadingConv] = useState(false);

  const [prompt, setPrompt] = useState("");
  const [attachments, setAttachments] = useState<AxesAgentAttachment[]>([]);
  const [mode, setMode] = useState<AxesAgentMode>("auto");
  const [modelId, setModelId] = useState<string>("");
  const [reasoningLevel, setReasoningLevel] = useState<AxesReasoningLevel>("medium");
  const [refreshingModels, setRefreshingModels] = useState(false);

  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [showSlashMenu, setShowSlashMenu] = useState(false);
  const [showMentionMenu, setShowMentionMenu] = useState(false);

  const [isRunning, setIsRunning] = useState(false);
  const [expandedThinkingMsgIds, setExpandedThinkingMsgIds] = useState<Record<string, boolean>>({});
  const [expandedStepsMsgIds, setExpandedStepsMsgIds] = useState<Record<string, boolean>>({});

  // Voice Dictation & Real-Time Live Interaction
  const [isDictating, setIsDictating] = useState(false);
  const [liveStatus, setLiveStatus] = useState<
    "idle" | "connecting" | "listening" | "speaking" | "executing" | "error"
  >("idle");
  const [liveDetail, setLiveDetail] = useState<string>("");
  const [liveLogs, setLiveLogs] = useState<Array<{ role: string; text: string }>>([]);

  const liveClientRef = useRef<GeminiLiveVoiceClient | null>(null);
  const speechRecRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const isMinimizedRef = useRef(isMinimized);

  useEffect(() => {
    isMinimizedRef.current = isMinimized;
  }, [isMinimized]);

  useEffect(() => {
    onRunningStateChange?.(isRunning);
  }, [isRunning, onRunningStateChange]);

  useEffect(() => {
    if (variant === "builder-sidebar") {
      setSidebarCollapsed(true);
    } else if (variant === "builder-expanded") {
      setSidebarCollapsed(false);
    }
  }, [variant]);

  const loadSettingsAndConversations = useCallback(async () => {
    try {
      const [sRes, cRes] = await Promise.all([
        fetch("/api/axes-agent/settings"),
        fetch("/api/axes-agent/conversations"),
      ]);
      const sData = await sRes.json();
      if (sData.success && sData.settings) {
        setSettings(sData.settings);
        setMode(sData.settings.defaultMode || "auto");
        setModelId(sData.settings.modelId || "");
        setReasoningLevel(sData.settings.reasoningLevel || "medium");
      }
      const cData = await cRes.json();
      if (cData.success) {
        setConversations(cData.conversations || []);
      }
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    void loadSettingsAndConversations();
  }, [loadSettingsAndConversations]);

  // Sync settings & history cleared events across tabs/panels
  useEffect(() => {
    const onSettingsUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<AxesAgentSettings>).detail;
      if (detail) {
        setSettings(detail);
        setModelId(detail.modelId || modelId);
        setReasoningLevel(detail.reasoningLevel || reasoningLevel);
      }
    };
    const onHistoryCleared = () => {
      setConversations([]);
      setActiveConversationId(null);
      setMessages([]);
    };
    window.addEventListener("axes-agent:settings-updated", onSettingsUpdated);
    window.addEventListener("axes-agent:history-cleared", onHistoryCleared);
    return () => {
      window.removeEventListener("axes-agent:settings-updated", onSettingsUpdated);
      window.removeEventListener("axes-agent:history-cleared", onHistoryCleared);
    };
  }, [modelId, reasoningLevel]);

  const selectConversation = useCallback(async (id: string) => {
    setActiveView("chat");
    setActiveConversationId(id);
    setLoadingConv(true);
    try {
      const res = await fetch(`/api/axes-agent/conversations/${encodeURIComponent(id)}`);
      const data = await res.json();
      if (data.success && data.conversation) {
        setMessages(data.conversation.messages || []);
      }
    } finally {
      setLoadingConv(false);
    }
  }, []);

  useEffect(() => {
    if (initialConversationId) {
      void selectConversation(initialConversationId);
    }
  }, [initialConversationId, selectConversation]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isRunning]);

  const handleNewConversation = () => {
    setActiveView("chat");
    setActiveConversationId(null);
    setMessages([]);
    setPrompt("");
    setAttachments([]);
  };

  const handleDeleteConversation = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await fetch(`/api/axes-agent/conversations/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConversationId === id) {
      setActiveConversationId(null);
      setMessages([]);
    }
  };

  const handleFileAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    for (const file of files.slice(0, 4)) {
      if (file.size > 4 * 1024 * 1024) continue;
      if (file.type.startsWith("image/")) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ""));
          reader.readAsDataURL(file);
        });
        setAttachments((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            name: file.name,
            mimeType: file.type,
            size: file.size,
            dataUrl,
          },
        ]);
      } else {
        const textPreview = await file.text().catch(() => "");
        setAttachments((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            name: file.name,
            mimeType: file.type || "text/plain",
            size: file.size,
            textPreview: textPreview.slice(0, 12000),
          },
        ]);
      }
    }
    e.target.value = "";
  };

  const submitPrompt = useCallback(
    async (
      textToSend: string,
      opts?: {
        approvedToolBatch?: Array<{ toolName: string; args: Record<string, any> }>;
        rejectedApproval?: boolean;
      }
    ) => {
      const clean = textToSend.trim();
      if (!clean && !opts?.approvedToolBatch && !opts?.rejectedApproval) return;
      if (isRunning) return;

      setActiveView("chat");
      setIsRunning(true);

      const availableModels = settings.availableModels || [];
      const selectedModelObj = availableModels.find((m) => m.id === modelId);
      const optimisticUserId = `temp_${Date.now()}`;
      if (clean) {
        setMessages((prev) => [
          ...prev,
          {
            id: optimisticUserId,
            conversationId: activeConversationId || "pending",
            role: "user",
            content: clean,
            attachments: [...attachments],
            status: "done",
            createdAt: new Date().toISOString(),
          },
        ]);
      }

      const outgoingAttachments = [...attachments];
      if (!opts?.approvedToolBatch && !opts?.rejectedApproval) {
        setPrompt("");
        setAttachments([]);
      }

      try {
        const res = await fetch("/api/axes-agent/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(120000),
          body: JSON.stringify({
            conversationId: activeConversationId,
            prompt: clean,
            mode,
            modelId,
            reasoningLevel,
            providerOverride: selectedModelObj?.providerId || settings.providerId,
            attachments: outgoingAttachments,
            builderContext,
            approvedToolBatch: opts?.approvedToolBatch,
            rejectedApproval: opts?.rejectedApproval,
            notifyIfMinimized: isMinimizedRef.current,
          }),
        });

        const data = await res.json();
        if (data.conversationId) {
          setActiveConversationId(data.conversationId);
        }

        if (data.message) {
          setMessages((prev) => [...prev, data.message]);
        } else if (!data.success) {
          setMessages((prev) => [
            ...prev,
            {
              id: `err_${Date.now()}`,
              conversationId: data.conversationId || "",
              role: "assistant",
              content: data.error || "Execution failed.",
              status: "error",
              createdAt: new Date().toISOString(),
            },
          ]);
        }

        if (data.builderPatch && onApplyBuilderPatch) {
          onApplyBuilderPatch(data.builderPatch);
        }
        if (data.catalogMutated && onCatalogMutated) {
          onCatalogMutated();
        }

        // Refresh sidebar conversations list
        fetch("/api/axes-agent/conversations")
          .then((r) => r.json())
          .then((d) => {
            if (d.success) setConversations(d.conversations || []);
          })
          .catch(() => {});

        // Notify top notification bar if minimized when finished
        if (isMinimizedRef.current) {
          window.dispatchEvent(
            new CustomEvent("axes-agent:background-complete", {
              detail: {
                conversationId: data.conversationId,
                title:
                  data.status === "waiting_approval"
                    ? "Axes Agent needs your approval"
                    : "Axes Agent completed task",
                message:
                  data.message?.content?.slice(0, 140) ||
                  "Task finished in the background.",
              },
            })
          );
        }
      } catch (err) {
        let errorMsg = "Network error.";
        if (err instanceof Error) {
          if (err.name === "TimeoutError" || err.message?.includes("timed out") || err.message?.includes("signal")) {
            errorMsg = "Request took longer than expected. If your model is running a long multi-step action, you can retry or check Settings.";
          } else {
            errorMsg = err.message;
          }
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            conversationId: activeConversationId || "",
            role: "assistant",
            content: errorMsg,
            status: "error",
            createdAt: new Date().toISOString(),
          },
        ]);
      } finally {
        setIsRunning(false);
      }
    },
    [
      activeConversationId,
      attachments,
      builderContext,
      isRunning,
      mode,
      modelId,
      onApplyBuilderPatch,
      onCatalogMutated,
      reasoningLevel,
      settings.providerId,
    ]
  );

  // Voice Dictation (Mic)
  const toggleDictation = () => {
    if (isDictating) {
      speechRecRef.current?.stop();
      setIsDictating(false);
      return;
    }
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = "en-US";
    rec.onstart = () => setIsDictating(true);
    rec.onresult = (ev: any) => {
      const text = Array.from(ev.results)
        .map((r: any) => r[0].transcript)
        .join("");
      setPrompt(text);
    };
    rec.onend = () => setIsDictating(false);
    rec.onerror = () => setIsDictating(false);
    speechRecRef.current = rec;
    rec.start();
  };

  // Real-Time Live Interaction (Gemini Multimodal Live API + browser voice fallback)
  const toggleLiveInteraction = async () => {
    if (liveStatus !== "idle") {
      liveClientRef.current?.stop();
      liveClientRef.current = null;
      speechRecRef.current?.stop();
      window.speechSynthesis?.cancel();
      setLiveStatus("idle");
      setLiveDetail("");
      return;
    }

    setLiveStatus("connecting");
    setLiveDetail("Initializing real-time voice...");
    setLiveLogs([]);

    try {
      const res = await fetch("/api/axes-agent/live");
      const cfg = await res.json();

      if (cfg.success && cfg.liveSupported && cfg.ephemeralToken) {
        const client = new GeminiLiveVoiceClient({
          onStatusChange: (st, detail) => {
            if (st === "closed") {
              setLiveStatus("idle");
              setLiveDetail("");
            } else {
              setLiveStatus(st);
              setLiveDetail(detail || "");
            }
          },
          onTranscript: (role, text) => {
            setLiveLogs((prev) => [...prev.slice(-8), { role, text }]);
          },
          onToolExecuted: () => {
            onCatalogMutated?.();
          },
        });
        liveClientRef.current = client;
        await client.start({
          ephemeralToken: cfg.ephemeralToken,
          model: cfg.model,
          voiceName: cfg.voiceName,
          systemInstruction: cfg.systemInstruction,
          tools: cfg.tools,
        });
        return;
      }

      // Fallback continuous browser voice loop when non-Gemini or local mode
      const SpeechRec =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRec) {
        setLiveStatus("error");
        setLiveDetail("Add a Gemini API key in Settings or use Chrome/Edge for Live Voice.");
        return;
      }

      const startLoop = () => {
        const rec = new SpeechRec();
        rec.continuous = false;
        rec.interimResults = false;
        rec.lang = "en-US";
        rec.onstart = () => {
          setLiveStatus("listening");
          setLiveDetail("Live voice (Browser mode) — speak command");
        };
        rec.onresult = async (ev: any) => {
          const transcript = ev.results?.[0]?.[0]?.transcript || "";
          if (!transcript.trim()) return;
          setLiveLogs((prev) => [...prev.slice(-8), { role: "user", text: transcript }]);
          setLiveStatus("executing");
          setLiveDetail("Executing...");
          const chatRes = await fetch("/api/axes-agent/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              conversationId: activeConversationId,
              prompt: transcript,
              mode,
              modelId,
              reasoningLevel,
              builderContext,
            }),
          });
          const data = await chatRes.json();
          if (data.conversationId) setActiveConversationId(data.conversationId);
          const replyText = data.message?.content || "Done.";
          setLiveLogs((prev) => [...prev.slice(-8), { role: "assistant", text: replyText }]);
          if (data.builderPatch && onApplyBuilderPatch) {
            onApplyBuilderPatch(data.builderPatch);
          }
          if (data.catalogMutated && onCatalogMutated) {
            onCatalogMutated();
          }
          if ("speechSynthesis" in window) {
            setLiveStatus("speaking");
            const utter = new SpeechSynthesisUtterance(replyText.replace(/[*_`#]/g, ""));
            utter.onend = () => {
              if (speechRecRef.current) startLoop();
            };
            window.speechSynthesis.speak(utter);
          }
        };
        rec.onerror = () => {
          setLiveStatus("idle");
        };
        speechRecRef.current = rec;
        rec.start();
      };
      startLoop();
    } catch {
      setLiveStatus("error");
      setLiveDetail("Unable to start Live Interaction.");
    }
  };

  useEffect(() => {
    return () => {
      liveClientRef.current?.stop();
    };
  }, []);

  const availableModels = useMemo(() => settings.availableModels || [], [settings.availableModels]);

  const currentModelLabel = useMemo(() => {
    if (!modelId) return "Select model";
    return availableModels.find((m) => m.id === modelId)?.label || modelId;
  }, [availableModels, modelId]);

  const handleRefreshModels = async () => {
    setRefreshingModels(true);
    try {
      const res = await fetch("/api/axes-agent/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "refresh_models",
          providerId: settings.providerId,
          customBaseUrl: settings.customBaseUrl,
        }),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.models)) {
        setSettings((prev) => ({ ...prev, availableModels: data.models }));
      }
    } finally {
      setRefreshingModels(false);
    }
  };

  const greetingName = userName?.split("@")[0] || storeName || "Merchant";

  return (
    <div className="flex h-full w-full bg-[#d6d1dc] text-[#000000] overflow-hidden select-none">
      {/* LEFT COLLAPSIBLE ANTIGRAVITY SIDEBAR */}
      <aside
        className={`flex flex-col shrink-0 border-r border-[#a59cb0] bg-[#bbb4c4] transition-all duration-200 ${
          sidebarCollapsed ? "w-14" : "w-64"
        }`}
      >
        {/* Top Row: Collapse Toggle + New Conversation */}
        <div className="p-2.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="h-8 w-8 rounded-lg hover:bg-[#bbb4c4] text-[#1f1c24] inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>

          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={handleNewConversation}
              className="flex-1 h-8 px-2.5 rounded-lg border border-[#a59cb0] bg-[#d6d1dc] hover:bg-[#bbb4c4] text-xs font-medium text-[#000000] inline-flex items-center gap-2 cursor-pointer truncate shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">New Conversation</span>
            </button>
          )}
        </div>

        {sidebarCollapsed && (
          <div className="px-2.5 pb-1">
            <button
              type="button"
              onClick={handleNewConversation}
              title="New Conversation"
              className="w-9 h-9 rounded-lg border border-[#a59cb0] bg-[#d6d1dc] hover:bg-[#bbb4c4] text-[#000000] inline-flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Automations & Customizations */}
        <div className="px-2.5 space-y-0.5">
          <button
            type="button"
            onClick={() => setActiveView("automations")}
            title="Automations"
            className={`w-full h-8 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-2.5 cursor-pointer transition-colors ${
              activeView === "automations"
                ? "bg-[#d6d1dc] border border-black/15 text-[#000000]"
                : "text-[#1f1c24] hover:bg-[#c8c2cf] border border-transparent"
            } ${sidebarCollapsed ? "justify-center px-0" : ""}`}
          >
            <Clock className="w-4 h-4 shrink-0 text-[#1f1c24]" strokeWidth={1.6} />
            {!sidebarCollapsed && <span>Automations</span>}
          </button>

          <button
            type="button"
            onClick={() => setActiveView("customizations")}
            title="Customizations (Skills & MCP)"
            className={`w-full h-8 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-2.5 cursor-pointer transition-colors ${
              activeView === "customizations"
                ? "bg-[#d6d1dc] border border-black/15 text-[#000000]"
                : "text-[#1f1c24] hover:bg-[#c8c2cf] border border-transparent"
            } ${sidebarCollapsed ? "justify-center px-0" : ""}`}
          >
            <Briefcase className="w-4 h-4 shrink-0 text-[#1f1c24]" strokeWidth={1.6} />
            {!sidebarCollapsed && <span>Customizations</span>}
          </button>
        </div>

        {/* Permanent Chats History List */}
        {!sidebarCollapsed ? (
          <div className="flex-1 overflow-y-auto px-2.5 pt-4 pb-2 space-y-3">
            <div>
              <div className="px-2 pb-1.5 flex items-center justify-between text-[11px] font-medium text-[#1f1c24]">
                <span>Chats</span>
                <span className="text-[10px] font-mono">{conversations.length}</span>
              </div>

              <div className="px-2 py-1 flex items-center gap-2 text-xs font-medium text-[#1f1c24]">
                <Folder className="w-3.5 h-3.5 text-[#3d3745]" strokeWidth={1.6} />
                <span className="truncate">{storeName}</span>
              </div>

              <div className="mt-1 space-y-0.5 pl-2">
                {conversations.length === 0 ? (
                  <p className="px-2 py-2 text-[11px] text-[#3d3745]">
                    No saved chats yet.
                  </p>
                ) : (
                  conversations.map((conv) => {
                    const isActive =
                      activeView === "chat" && activeConversationId === conv.id;
                    return (
                      <div
                        key={conv.id}
                        onClick={() => selectConversation(conv.id)}
                        className={`group flex items-center justify-between gap-2 h-8 px-2 rounded-lg text-xs cursor-pointer transition-colors ${
                          isActive
                            ? "bg-[#d6d1dc] border border-black/15 text-[#000000] font-medium"
                            : "text-[#1f1c24] hover:bg-[#c8c2cf] border border-transparent"
                        }`}
                      >
                        <span className="truncate flex-1">{conv.title}</span>
                        <span className="text-[10px] text-[#3d3745] shrink-0 group-hover:hidden">
                          {formatRelativeAge(conv.updatedAt)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteConversation(conv.id, e)}
                          title="Delete chat"
                          className="hidden group-hover:inline-flex p-0.5 text-[#1f1c24] hover:text-[#7f1d1d] cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1" />
        )}

        {/* Bottom-Left Settings Button (Icon + Name when expanded; Icon ONLY when collapsed) */}
        <div className="p-2.5 border-t border-black/10">
          <button
            type="button"
            onClick={() => setActiveView("settings")}
            title="Axes Agent Settings"
            className={`w-full h-9 rounded-lg text-xs font-medium inline-flex items-center gap-2.5 cursor-pointer transition-colors ${
              activeView === "settings"
                ? "bg-[#1e3f20] text-[#e1dde7]"
                : "text-[#000000] hover:bg-[#c8c2cf]"
            } ${sidebarCollapsed ? "justify-center px-0" : "px-2.5"}`}
          >
            <Settings className="w-4 h-4 shrink-0" strokeWidth={1.6} />
            {!sidebarCollapsed && <span>Settings</span>}
          </button>
        </div>
      </aside>

      {/* MAIN RIGHT WORKSPACE */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#d6d1dc] relative">
        {/* Top Utility Strip */}
        <header className="h-11 px-4 border-b border-black/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-5 h-5 rounded-md bg-[#1e3f20] text-[#e1dde7] inline-flex items-center justify-center shrink-0">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 3L4 21h3.5l1.8-4.3h5.4L16.5 21H20L12 3zm-1.4 10.5L12 9.8l1.4 3.7h-2.8z" fill="currentColor" />
              </svg>
            </span>
            <span className="text-xs font-semibold tracking-tight text-[#000000] truncate">
              Axes Agent
            </span>
            {isRunning && (
              <span className="inline-flex items-center gap-1 text-[11px] text-[#1e3f20] bg-[#c1d3c1] border border-[#87a987] px-2 py-0.5 rounded-full">
                <Loader2 className="w-3 h-3 animate-spin" />
                Working
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {onToggleExpandBuilder && (
              <button
                type="button"
                onClick={onToggleExpandBuilder}
                title={
                  variant === "builder-expanded"
                    ? "Keep in sidebar"
                    : "Expand Axes Agent screen"
                }
                className="h-7 px-2 rounded-md border border-[#a59cb0] hover:bg-[#bbb4c4] text-[11px] font-medium text-[#1f1c24] inline-flex items-center gap-1 cursor-pointer"
              >
                {variant === "builder-expanded" ? (
                  <>
                    <PanelRight className="w-3.5 h-3.5" />
                    <span>Dock Sidebar</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Expand</span>
                  </>
                )}
              </button>
            )}

            {onMinimize && (
              <button
                type="button"
                onClick={onMinimize}
                title="Minimize (runs in background)"
                className="h-7 w-7 rounded-md hover:bg-[#bbb4c4] text-[#1f1c24] inline-flex items-center justify-center cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </header>

        {/* Sub-view Switcher */}
        {activeView === "settings" ? (
          <div className="flex-1 overflow-y-auto p-5 bg-[#bbb4c4]">
            <div className="max-w-3xl mx-auto">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-[#000000]">Axes Agent Settings</h2>
                <button
                  type="button"
                  onClick={() => setActiveView("chat")}
                  className="h-8 px-3 rounded-lg border border-black/15 bg-[#d6d1dc] text-xs font-medium text-[#000000] cursor-pointer"
                >
                  Back
                </button>
              </div>
              <AxesAgentSettingsPanel
                initialSettings={settings}
                compact
                onSaved={(s) => setSettings(s)}
                onHistoryCleared={() => {
                  setConversations([]);
                  setActiveConversationId(null);
                  setMessages([]);
                }}
              />
            </div>
          </div>
        ) : activeView === "automations" ? (
          <div className="flex-1 overflow-y-auto bg-[#bbb4c4]">
            <AxesAgentAutomationsView
              onRunPromptInChat={(p) => {
                setActiveView("chat");
                void submitPrompt(p);
              }}
            />
          </div>
        ) : activeView === "customizations" ? (
          <div className="flex-1 overflow-y-auto bg-[#bbb4c4]">
            <AxesAgentCustomizationsView />
          </div>
        ) : (
          /* CHAT CANVAS + ANTIGRAVITY PROMPT BAR */
          <div className="flex-1 flex flex-col min-h-0 relative">
            {/* Live Voice Interaction HUD */}
            {liveStatus !== "idle" && (
              <div className="mx-4 mt-3 rounded-xl border border-[#87a987] bg-[#1e3f20] text-[#e1dde7] p-3.5 flex flex-col gap-2 shrink-0 shadow-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#87a987] animate-pulse" />
                    <span className="text-xs font-semibold text-[#e1dde7]">
                      Live Interaction · {liveStatus.toUpperCase()}
                    </span>
                    <span className="text-[11px] text-[#c1d3c1]">{liveDetail}</span>
                  </div>
                  <button
                    type="button"
                    onClick={toggleLiveInteraction}
                    className="h-7 px-2.5 rounded-md bg-[#7f1d1d] hover:bg-[#641515] border border-[#b98390] text-[11px] font-medium text-[#e1dde7] cursor-pointer"
                  >
                    End Live
                  </button>
                </div>
                {liveLogs.length > 0 && (
                  <div className="text-[11px] space-y-1 max-h-24 overflow-y-auto border-t border-[#87a987]/30 pt-2">
                    {liveLogs.map((l, idx) => (
                      <div key={idx} className="text-[#e1dde7]">
                        <span className="font-mono text-[10px] uppercase text-[#87a987] mr-1.5">
                          [{l.role}]
                        </span>
                        {l.text}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Message Thread or Centered Antigravity Greeting */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6">
              {loadingConv ? (
                <div className="h-full flex items-center justify-center text-xs text-[#3d3745] gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Loading conversation...
                </div>
              ) : messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center max-w-xl mx-auto pb-8">
                  <div className="w-10 h-10 rounded-xl bg-[#bbb4c4] border border-black/10 flex items-center justify-center mb-4">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M12 3L4 21h3.5l1.8-4.3h5.4L16.5 21H20L12 3zm-1.4 10.5L12 9.8l1.4 3.7h-2.8z" fill="#101214" />
                    </svg>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-medium tracking-[-0.02em] text-[#000000]">
                    Hey {greetingName}, what should we build today?
                  </h2>
                </div>
              ) : (
                <div className="max-w-3xl mx-auto space-y-5">
                  {messages.map((msg) => {
                    const isUser = msg.role === "user";
                    const stepsOpen = Boolean(expandedStepsMsgIds[msg.id]);
                    const thinkingOpen = Boolean(expandedThinkingMsgIds[msg.id]);

                    const thinkingSteps = (msg.steps || []).filter(
                      (st) => st.toolName === "__thinking__" && st.detail
                    );
                    const actionSteps = (msg.steps || []).filter(
                      (st) => st.toolName !== "__thinking__"
                    );

                    const embeddedThoughts: string[] = [];
                    const cleanAnswer = String(msg.content || "")
                      .replace(/<(think|thought|reasoning)>([\s\S]*?)<\/\1>/gi, (_, _tag, inner) => {
                        const t = String(inner || "").trim();
                        if (t) embeddedThoughts.push(t);
                        return "";
                      })
                      .trim();

                    const thinkingText = [
                      msg.thinking,
                      ...thinkingSteps.map((s) => s.detail),
                      ...embeddedThoughts,
                    ]
                      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
                      .join("\n\n")
                      .trim();

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                      >
                        {isUser ? (
                          <div className="max-w-[85%] rounded-2xl bg-[#bbb4c4] border border-[#a59cb0] px-4 py-2.5 text-sm text-[#000000] space-y-2">
                            {msg.attachments && msg.attachments.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {msg.attachments.map((att) => (
                                  <span
                                    key={att.id}
                                    className="text-[10px] px-2 py-0.5 rounded bg-[#d6d1dc] border border-[#968da3] text-[#1f1c24]"
                                  >
                                    {att.name}
                                  </span>
                                ))}
                              </div>
                            )}
                            <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                          </div>
                        ) : (
                          <div className="w-full space-y-2.5">
                            {/* Collapsible Thinking Trace (collapsed by default) */}
                            {thinkingText && (
                              <div className="rounded-xl border border-[#a59cb0] bg-[#bbb4c4] overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedThinkingMsgIds((prev) => ({
                                      ...prev,
                                      [msg.id]: !prev[msg.id],
                                    }))
                                  }
                                  className="w-full px-3 py-1.5 flex items-center justify-between text-[11px] font-medium text-[#1f1c24] hover:bg-[#ada4b8] cursor-pointer"
                                >
                                  <span>Thought process</span>
                                  {thinkingOpen ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                {thinkingOpen && (
                                  <div className="px-3 pb-2.5 pt-2 text-xs text-[#1f1c24] whitespace-pre-wrap leading-relaxed border-t border-[#a59cb0] bg-[#d6d1dc]/60 max-h-72 overflow-y-auto">
                                    {thinkingText}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Collapsible Steps Timeline */}
                            {actionSteps.length > 0 && (
                              <div className="rounded-xl border border-[#a59cb0] bg-[#bbb4c4] overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedStepsMsgIds((prev) => ({
                                      ...prev,
                                      [msg.id]: !prev[msg.id],
                                    }))
                                  }
                                  className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-medium text-[#1f1c24] hover:bg-[#ada4b8] cursor-pointer"
                                >
                                  <span className="inline-flex items-center gap-1.5">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-[#1e3f20]" />
                                    <span>
                                      {actionSteps.length} step{actionSteps.length > 1 ? "s" : ""} executed
                                    </span>
                                  </span>
                                  {stepsOpen ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                {stepsOpen && (
                                  <div className="px-3 pb-2.5 pt-1 space-y-1.5 border-t border-[#a59cb0]">
                                    {actionSteps.map((st) => (
                                      <div
                                        key={st.id}
                                        className="flex items-start justify-between gap-2 text-[11px]"
                                      >
                                        <div className="flex items-start gap-1.5 min-w-0">
                                          {st.status === "error" ? (
                                            <AlertCircle className="w-3.5 h-3.5 text-[#7f1d1d] shrink-0 mt-0.5" />
                                          ) : (
                                            <CheckCircle2 className="w-3.5 h-3.5 text-[#1e3f20] shrink-0 mt-0.5" />
                                          )}
                                          <div className="min-w-0">
                                            <span className="font-mono text-[#000000] font-medium">
                                              {st.label}
                                            </span>
                                            {st.detail && (
                                              <p className="text-[#3d3745] truncate">{st.detail}</p>
                                            )}
                                          </div>
                                        </div>
                                        {st.durationMs !== undefined && (
                                          <span className="text-[10px] font-mono text-[#3d3745] shrink-0">
                                            {st.durationMs}ms
                                          </span>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Final Assistant Answer */}
                            {cleanAnswer && (
                              <div className="text-sm text-[#000000] leading-relaxed whitespace-pre-wrap px-1">
                                {cleanAnswer}
                              </div>
                            )}

                            {/* Interactive Review / Permission Gate Card */}
                            {msg.pendingApproval && (
                              <div className="rounded-xl border border-[#87a987] bg-[#c1d3c1] p-3.5 space-y-2.5">
                                <div className="flex items-center gap-2 text-xs font-semibold text-[#1e3f20]">
                                  <ShieldAlert className="w-4 h-4 text-[#1e3f20]" />
                                  <span>{msg.pendingApproval.actionTitle}</span>
                                </div>
                                <p className="text-xs text-[#1e3f20]">
                                  {msg.pendingApproval.summary}
                                </p>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={isRunning}
                                    onClick={() =>
                                      submitPrompt("", {
                                        approvedToolBatch: msg.pendingApproval?.payload
                                          ?.approvedToolBatch as any,
                                      })
                                    }
                                    className="h-8 px-3 rounded-lg bg-[#1e3f20] hover:bg-[#142c16] text-[#e1dde7] text-xs font-medium cursor-pointer disabled:opacity-50"
                                  >
                                    Approve &amp; Execute
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isRunning}
                                    onClick={() => submitPrompt("", { rejectedApproval: true })}
                                    className="h-8 px-3 rounded-lg border border-[#87a987] bg-[#d6d1dc] text-xs font-medium text-[#1e3f20] cursor-pointer"
                                  >
                                    Skip
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {isRunning && (
                    <div className="flex items-center gap-2 text-xs text-[#3d3745] px-1">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#000000]" />
                      <span>Axes Agent is thinking and executing...</span>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* BOTTOM ANTIGRAVITY FLOATING PROMPT COMPOSER */}
            <div className="px-4 sm:px-8 pb-4 pt-1 shrink-0">
              <div className="max-w-3xl mx-auto relative">
                {/* Slash Actions Popover */}
                {showSlashMenu && (
                  <div className="absolute bottom-full left-0 mb-2 w-80 rounded-xl border border-[#a59cb0] bg-[#d6d1dc] shadow-xl p-1.5 z-30 space-y-0.5">
                    <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#3d3745]">
                      Slash Actions
                    </div>
                    {SLASH_ACTIONS.map((item) => (
                      <button
                        key={item.cmd}
                        type="button"
                        onClick={() => {
                          setPrompt(item.cmd);
                          setShowSlashMenu(false);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#bbb4c4] cursor-pointer"
                      >
                        <div className="text-xs font-medium text-[#000000]">{item.label}</div>
                        <div className="text-[11px] text-[#3d3745]">{item.desc}</div>
                      </button>
                    ))}
                  </div>
                )}

                {/* @ Mentions Popover */}
                {showMentionMenu && (
                  <div className="absolute bottom-full left-0 mb-2 w-72 rounded-xl border border-[#a59cb0] bg-[#d6d1dc] shadow-xl p-1.5 z-30 space-y-0.5">
                    <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#3d3745]">
                      Mention Store Context
                    </div>
                    {MENTION_TARGETS.map((m) => (
                      <button
                        key={m.token}
                        type="button"
                        onClick={() => {
                          setPrompt((p) => p.replace(/@$/, "") + m.token);
                          setShowMentionMenu(false);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#bbb4c4] text-xs text-[#000000] cursor-pointer"
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="rounded-2xl border border-[#a59cb0] bg-[#c8c2cf] p-2 shadow-[0_2px_10px_rgba(0,0,0,0.05)]">
                  {/* Context & Attachments Header Strip (matches screenshot top row) */}
                  <div className="flex flex-wrap items-center gap-2 px-2 pb-1.5 text-[11px] text-[#1f1c24]">
                    <span className="inline-flex items-center gap-1 font-medium text-[#1f1c24]">
                      <Folder className="w-3.5 h-3.5 text-[#3d3745]" />
                      {storeName}
                    </span>

                    {builderContext?.inBuilder && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#d6d1dc] border border-[#a59cb0] text-[#000000]">
                        <span>/{builderContext.pageSlug || "home"}</span>
                      </span>
                    )}

                    {builderContext?.selectedElement && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#c1d3c1] border border-[#87a987] text-[#1e3f20]">
                        <MousePointerClick className="w-3 h-3" />
                        <span>&lt;{builderContext.selectedElement.tagName}&gt;</span>
                      </span>
                    )}

                    {attachments.map((att) => (
                      <span
                        key={att.id}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#d6d1dc] border border-[#968da3] text-[#000000]"
                      >
                        <Paperclip className="w-3 h-3" />
                        <span className="max-w-[120px] truncate">{att.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                          }
                          className="text-[#3d3745] hover:text-[#7f1d1d] cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>

                  {/* Prompt Input Surface */}
                  <div className="rounded-xl bg-[#e1dde7] border border-[#968da3] px-3 pt-2.5 pb-2 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                    <textarea
                      rows={isBuilderSidebar ? 2 : 2}
                      value={prompt}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPrompt(val);
                        setShowSlashMenu(val === "/" || val.endsWith(" /"));
                        setShowMentionMenu(val.endsWith("@"));
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          void submitPrompt(prompt);
                        }
                      }}
                      placeholder="Ask anything, @ to mention, / for actions"
                      className="w-full resize-none bg-transparent text-sm text-[#000000] placeholder:text-[#3d3745] focus:outline-none leading-relaxed"
                    />

                    {/* Bottom Toolbar Inside Prompt Box */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5">
                      {/* Left: Attach + Model & Reasoning Power */}
                      <div className="flex items-center gap-1.5 flex-wrap relative">
                        <input
                          ref={fileInputRef}
                          type="file"
                          multiple
                          accept="image/*,.txt,.md,.json,.csv,.html,.css"
                          onChange={handleFileAttach}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          title="Attach image or file"
                          className="h-7 w-7 rounded-lg hover:bg-[#bbb4c4] text-[#1f1c24] inline-flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>

                        {/* Model + Reasoning Selector */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => {
                              setModelMenuOpen((o) => !o);
                              setModeMenuOpen(false);
                            }}
                            className="h-7 px-2 rounded-lg hover:bg-[#bbb4c4] text-xs font-medium text-[#1f1c24] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <span className="truncate max-w-[140px]">
                              {currentModelLabel}
                            </span>
                            <span className="text-[#1f1c24] capitalize">{reasoningLevel}</span>
                            <Sliders className="w-3 h-3 text-[#1e3f20]" />
                            <ChevronDown className="w-3 h-3 text-[#1f1c24]" />
                          </button>

                          {modelMenuOpen && (
                            <div className="absolute bottom-full left-0 mb-2 w-72 rounded-xl border border-[#a59cb0] bg-[#d6d1dc] shadow-xl p-2 z-40 space-y-2">
                              <div>
                                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#3d3745]">
                                  Reasoning Power
                                </div>
                                <div className="grid grid-cols-3 gap-1">
                                  {(["low", "medium", "high"] as const).map((lvl) => (
                                    <button
                                      key={lvl}
                                      type="button"
                                      onClick={() => setReasoningLevel(lvl)}
                                      className={`h-7 rounded-md text-[11px] font-medium capitalize cursor-pointer ${
                                        reasoningLevel === lvl
                ? "bg-[#c8c2cf] text-[#000000]"
                                          : "bg-[#bbb4c4] text-[#1f1c24] hover:text-[#000000]"
                                      }`}
                                    >
                                      {lvl}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div className="border-t border-black/10 pt-1.5 max-h-56 overflow-y-auto space-y-1">
                                <div className="px-2 py-0.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#3d3745]">
                                  <span>Model</span>
                                  {settings.hasKeyConfigured && (
                                    <button
                                      type="button"
                                      onClick={handleRefreshModels}
                                      disabled={refreshingModels}
                                      className="text-[10px] text-[#1e3f20] hover:underline inline-flex items-center gap-1 cursor-pointer normal-case"
                                    >
                                      <RefreshCw className={`w-2.5 h-2.5 ${refreshingModels ? "animate-spin" : ""}`} />
                                      <span>Refresh</span>
                                    </button>
                                  )}
                                </div>
                                {availableModels.length === 0 ? (
                                  <div className="px-2 py-1.5 space-y-1.5">
                                    <input
                                      type="text"
                                      value={modelId}
                                      onChange={(e) => setModelId(e.target.value)}
                                      placeholder="Enter model ID"
                                      className="w-full h-7 rounded-md border border-black/15 px-2 text-xs font-mono text-[#000000]"
                                    />
                                  </div>
                                ) : (
                                  availableModels.map((m) => (
                                    <button
                                      key={m.id}
                                      type="button"
                                      onClick={() => {
                                        setModelId(m.id);
                                        setModelMenuOpen(false);
                                      }}
                                      className={`w-full text-left px-2 py-1.5 rounded-lg text-xs flex items-center justify-between cursor-pointer ${
                                        modelId === m.id
                                          ? "bg-[#c8c2cf]/35 font-medium text-[#000000]"
                : "text-[#1f1c24] hover:bg-[#bbb4c4]"
                                      }`}
                                    >
                                      <span className="truncate">{m.label}</span>
                                      <span className="text-[10px] uppercase text-[#3d3745] ml-2 shrink-0">
                                        {m.providerId}
                                      </span>
                                    </button>
                                  ))
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Right: Mode Selector + Voice Mic + Live Interaction / Send */}
                      <div className="flex items-center gap-1.5">
                        {/* Mode Selector */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => {
                              setModeMenuOpen((o) => !o);
                              setModelMenuOpen(false);
                            }}
                            className="h-7 px-2 rounded-lg hover:bg-[#bbb4c4] text-xs font-medium text-[#1f1c24] inline-flex items-center gap-1 cursor-pointer"
                          >
                            {mode === "turbo" ? (
                              <Zap className="w-3.5 h-3.5 text-[#1e3f20]" />
                            ) : (
                              <ShieldCheck className="w-3.5 h-3.5 text-[#1f1c24]" />
                            )}
                            <span>{MODE_META[mode].short}</span>
                            <ChevronDown className="w-3 h-3 text-[#1f1c24]" />
                          </button>

                          {modeMenuOpen && (
                            <div className="absolute bottom-full right-0 mb-2 w-64 rounded-xl border border-[#a59cb0] bg-[#d6d1dc] shadow-xl p-1.5 z-40 space-y-0.5">
                              {(Object.keys(MODE_META) as AxesAgentMode[]).map((mKey) => (
                                <button
                                  key={mKey}
                                  type="button"
                                  onClick={() => {
                                    setMode(mKey);
                                    setModeMenuOpen(false);
                                  }}
                                  className={`w-full text-left px-2.5 py-2 rounded-lg cursor-pointer ${
                                    mode === mKey
                ? "bg-[#c8c2cf] text-[#000000]"
                                      : "hover:bg-[#bbb4c4] text-[#1f1c24]"
                                  }`}
                                >
                                  <div className="text-xs font-medium">{MODE_META[mKey].label}</div>
                                  <div className="text-[10px] text-[#3d3745] mt-0.5">
                                    {MODE_META[mKey].desc}
                                  </div>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Voice Mic Dictation */}
                        {settings.voiceEnabled && (
                          <button
                            type="button"
                            onClick={toggleDictation}
                            title={isDictating ? "Stop voice dictation" : "Voice command"}
                            className={`h-8 w-8 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors ${
                              isDictating
                                ? "bg-[#dfc5cc] text-[#7f1d1d] animate-pulse"
                                : "hover:bg-[#bbb4c4] text-[#1f1c24]"
                            }`}
                          >
                            {isDictating ? (
                              <MicOff className="w-4 h-4" />
                            ) : (
                              <Mic className="w-4 h-4" />
                            )}
                          </button>
                        )}

                        {/* Send Button (when prompt has text) OR Live Interaction Waveform Button */}
                        {prompt.trim() || attachments.length > 0 ? (
                          <button
                            type="button"
                            disabled={isRunning}
                            onClick={() => submitPrompt(prompt)}
                            title="Send command"
                            className="h-8 w-8 rounded-full bg-[#1e3f20] hover:bg-[#142c16] text-[#e1dde7] inline-flex items-center justify-center cursor-pointer disabled:opacity-40"
                          >
                            {isRunning ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <ArrowUp className="w-4 h-4" />
                            )}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={toggleLiveInteraction}
                            title="Real-time Live Voice Interaction"
                            className={`h-8 w-8 rounded-full inline-flex items-center justify-center cursor-pointer transition-all ${
                              liveStatus !== "idle"
                                ? "bg-[#1e3f20] text-[#e1dde7] ring-4 ring-[#87a987]"
                                          : "bg-[#bbb4c4] text-[#1f1c24] hover:text-[#000000]"
                            }`}
                          >
                            <AudioWaveform className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
