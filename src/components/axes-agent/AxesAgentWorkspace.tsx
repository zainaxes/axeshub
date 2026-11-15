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
  ChevronRight,
  Mic,
  AudioWaveform,
  ArrowUp,
  ArrowRight,
  Sparkles,
  GitBranch,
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
  Search,
  Archive,
  ArchiveRestore,
  Edit2,
  Check,
  Copy,
  RotateCcw,
  Play,
  Pause,
  Square,
  Volume2,
  VolumeX,
  MicOff,
  Layers,
  Activity,
  ListOrdered,
} from "lucide-react";
import {
  DEFAULT_AXES_AGENT_SETTINGS,
  type AxesAgentAttachment,
  type AxesAgentConversation,
  type AxesAgentMessage,
  type AxesAgentMode,
  type AxesAgentQueueItem,
  type AxesAgentSettings,
  type AxesAgentStep,
  type AxesAgentTaskState,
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
import { AxesAgentMarkdown } from "./AxesAgentMarkdown";
import { ControlledLottie } from "@/components/common/ControlledLottie";
import { HoverLottieIcon } from "@/components/common/HoverLottieIcon";
import type { AxesAgentRole } from "@/lib/axes-agent/types";

interface AxesAgentWorkspaceProps {
  storeName: string;
  storeSlug: string;
  userName?: string;
  /** "overlay" for floating dashboard modal, "builder-sidebar" for page builder */
  variant?: "overlay" | "builder-sidebar" | "builder-expanded";
  agentRole?: AxesAgentRole;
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

const DASHBOARD_SLASH_ACTIONS = [
  { cmd: "/create-product ", label: "Create Product", desc: "Add product with price, SKU, stock & category" },
  { cmd: "/bogo-sale ", label: "Create BOGO / Voucher Sale", desc: "Launch Buy-One-Get-One or promo code" },
  { cmd: "/check-stock ", label: "Check Inventory & Low Stock", desc: "Audit product quantities" },
  { cmd: "/customer-count ", label: "Customer Profiles Count", desc: "See registered store profiles & loyalty" },
  { cmd: "/store-overview ", label: "Store Overview Snapshot", desc: "Full counts across orders, stock & revenue" },
];

const BUILDER_SLASH_ACTIONS = [
  { cmd: "/build-3d-store ", label: "Build 3D Ecommerce Store", desc: "Create multi-page 3D WebGL store + catalog" },
  { cmd: "/update-selected ", label: "Edit Selected Component", desc: "Modify selected button, text, icon, or color" },
  { cmd: "/add-3d-hero ", label: "Insert 3D Hero Section", desc: "Add interactive WebGL 3D showcase to canvas" },
  { cmd: "/redesign-page ", label: "Redesign Storefront Page", desc: "Revamp color scheme, typography & sections" },
];

const DASHBOARD_MENTION_TARGETS = [
  { token: "@products ", label: "Catalog: Products" },
  { token: "@orders ", label: "Store: Orders" },
  { token: "@customers ", label: "Profiles: Customers" },
  { token: "@loyalty ", label: "Program: Loyalty Points" },
  { token: "@discounts ", label: "Promos: Discounts & BOGO" },
];

const BUILDER_MENTION_TARGETS = [
  { token: "@home ", label: "Page: Home" },
  { token: "@shop ", label: "Page: Shop" },
  { token: "@selected ", label: "Canvas: Selected Element" },
  { token: "@products ", label: "Catalog: Products" },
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

function formatStepTitle(step: AxesAgentStep): string {
  if (step.label) {
    if (
      step.label.startsWith("Ran ") ||
      step.label.startsWith("Checked ") ||
      step.label.startsWith("Explored") ||
      step.label.startsWith("Running ") ||
      step.label.startsWith("Failed ")
    ) {
      return step.label;
    }
  }

  const toolName = step.toolName || step.label || "task";
  if (step.status === "running") {
    return `Running ${toolName}...`;
  }
  if (step.status === "error") {
    return `Failed ${toolName}`;
  }

  if (toolName === "bash" || toolName === "run_command") {
    if (step.command) {
      if (step.command.includes("grep")) return "Ran search in codebase";
      if (step.command.includes("package.json")) return "Ran check package.json dependencies";
      if (step.command.startsWith("npm") || step.command.startsWith("pnpm")) return `Ran ${step.command.split(" ")[0]} command`;
      return `Ran ${step.command.slice(0, 36)}`;
    }
    return `Ran command`;
  }

  if (toolName === "tools_discover") {
    return "Explored";
  }

  if (toolName.startsWith("puck_")) {
    if (toolName === "puck_insert_section") {
      const comp = (step.args as any)?.componentName;
      return comp ? `Ran insert ${comp} section` : "Ran insert section into page";
    }
    if (toolName === "puck_modify_section") {
      const comp = (step.args as any)?.componentName;
      return comp ? `Ran update ${comp} section` : "Ran modify page section";
    }
    if (toolName === "puck_remove_section") {
      return "Ran remove section from page";
    }
    if (toolName === "puck_page_get") {
      return "Ran inspect Puck page structure";
    }
  }

  if (toolName.startsWith("catalog_products_")) {
    if (toolName === "catalog_products_create") {
      const name = (step.args as any)?.name;
      return name ? `Ran create product "${name}"` : "Ran create product";
    }
    if (toolName === "catalog_products_update") {
      return "Ran update product details";
    }
  }

  if (toolName.startsWith("catalog_discounts_")) {
    return "Ran configure discount promotion";
  }

  if (toolName === "read_file") {
    const p = (step.args as any)?.Path || (step.args as any)?.path;
    return p ? `Ran read file ${p.split("/").pop() || p.split("\\").pop()}` : "Ran read file";
  }

  return `Ran ${step.label || toolName}`;
}

function getStepCommandLine(step: AxesAgentStep): string {
  if (step.command) return step.command;
  if (step.toolName === "puck_insert_section") {
    return `puck insert --component "${(step.args as any)?.componentName || "Section"}"`;
  }
  if (step.toolName === "puck_modify_section") {
    return `puck modify --sectionId "${(step.args as any)?.sectionId || ""}"`;
  }
  if (step.toolName === "puck_page_get") {
    return `puck inspect --pageSlug "${(step.args as any)?.pageSlug || "home"}"`;
  }
  if (step.toolName === "catalog_products_create") {
    return `catalog create-product --name "${(step.args as any)?.name || ""}" --price ${(step.args as any)?.price || 0}`;
  }
  if (step.args && Object.keys(step.args).length > 0) {
    const argsSummary = Object.entries(step.args)
      .map(([k, v]) => `--${k} ${typeof v === "object" ? JSON.stringify(v).slice(0, 30) : String(v)}`)
      .join(" ");
    return `${step.toolName || step.label} ${argsSummary}`;
  }
  return step.toolName || step.label || "command";
}

function getStepOutput(step: AxesAgentStep): string {
  if (step.detail) return step.detail;
  if (step.status === "running") return "Executing step...";
  if (step.status === "done") return "Action completed successfully.";
  if (step.status === "error") return "Step failed to execute.";
  return "";
}

interface ParsedStepDisplay {
  type: "analyzed" | "edited" | "reading" | "ran" | "task" | "default";
  actionText: string;
  isComponent: boolean;
  targetName: string;
  lineRangeOrDiff?: string;
  isExpandable: boolean;
}

function parseStepDisplay(step: AxesAgentStep): ParsedStepDisplay {
  const lbl = step.label || step.toolName || "task";

  if (lbl.startsWith("Analyzed ")) {
    const parts = lbl.slice(9).trim().split(" ");
    const file = parts[0] || "";
    const isComp = file.endsWith(".tsx") || file.endsWith(".jsx");
    const line = parts[1] || "";
    return {
      type: "analyzed",
      actionText: "Analyzed",
      isComponent: isComp,
      targetName: file,
      lineRangeOrDiff: line,
      isExpandable: Boolean(step.detail || step.command),
    };
  }

  if (lbl.startsWith("Edited ")) {
    const parts = lbl.slice(7).trim().split(" ");
    const file = parts[0] || "";
    const isComp = file.endsWith(".tsx") || file.endsWith(".jsx");
    const diff = parts.slice(1).join(" ") || "+0 -0";
    return {
      type: "edited",
      actionText: "Edited",
      isComponent: isComp,
      targetName: file,
      lineRangeOrDiff: diff,
      isExpandable: Boolean(step.detail || step.command),
    };
  }

  if (lbl.startsWith("Reading ") || step.toolName === "read_file") {
    const p = (step.args as any)?.Path || (step.args as any)?.path || lbl.replace(/^Reading\s+/, "");
    const filename = p.split("/").pop() || p.split("\\").pop() || p;
    const isComp = filename.endsWith(".tsx") || filename.endsWith(".jsx");
    const start = (step.args as any)?.StartLine;
    const end = (step.args as any)?.EndLine;
    const lineRange = start && end ? `#L${start}-${end}` : undefined;
    return {
      type: "reading",
      actionText: "Reading",
      isComponent: isComp,
      targetName: filename,
      lineRangeOrDiff: lineRange,
      isExpandable: Boolean(step.detail || step.command),
    };
  }

  if (step.toolName === "edit_file" || step.toolName === "write_file") {
    const p = (step.args as any)?.Path || (step.args as any)?.path || "";
    const filename = p.split("/").pop() || p.split("\\").pop() || "file";
    const isComp = filename.endsWith(".tsx") || filename.endsWith(".jsx");
    return {
      type: "edited",
      actionText: "Edited",
      isComponent: isComp,
      targetName: filename,
      lineRangeOrDiff: "+0 -0",
      isExpandable: Boolean(step.detail || step.command),
    };
  }

  if (lbl.startsWith("Checked task")) {
    return {
      type: "task",
      actionText: lbl,
      isComponent: false,
      targetName: "",
      isExpandable: false,
    };
  }

  return {
    type: "default",
    actionText: formatStepTitle(step),
    isComponent: false,
    targetName: "",
    isExpandable: Boolean(step.detail || step.command),
  };
}

export function AxesAgentWorkspace({
  storeName,
  storeSlug: _storeSlug,
  userName,
  variant = "overlay",
  agentRole: explicitRole,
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
  const agentRole: AxesAgentRole =
    explicitRole || (isBuilderSidebar || variant === "builder-expanded" || builderContext?.inBuilder ? "builder" : "dashboard");

  const [sidebarCollapsed, setSidebarCollapsed] = useState(isBuilderSidebar);
  const [activeView, setActiveView] = useState<ActiveMainView>("chat");
  const [settings, setSettings] = useState<AxesAgentSettings>(DEFAULT_AXES_AGENT_SETTINGS);

  // Conversations & History
  const [conversations, setConversations] = useState<AxesAgentConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    initialConversationId
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [editingConvId, setEditingConvId] = useState<string | null>(null);
  const [editingConvTitle, setEditingConvTitle] = useState("");
  const [deletingConvId, setDeletingConvId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  // Messages & Chat state
  const [messages, setMessages] = useState<AxesAgentMessage[]>([]);
  const [loadingConv, setLoadingConv] = useState(false);

  // Composer
  const [prompt, setPrompt] = useState("");
  const [attachments, setAttachments] = useState<AxesAgentAttachment[]>([]);
  const [mode, setMode] = useState<AxesAgentMode>("auto");
  const [modelId, setModelId] = useState<string>("");
  const [reasoningLevel, setReasoningLevel] = useState<AxesReasoningLevel>("medium");
  const [refreshingModels, setRefreshingModels] = useState(false);

  // Menus & Popovers
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [showSlashMenu, setShowSlashMenu] = useState(false);
  const [showMentionMenu, setShowMentionMenu] = useState(false);

  // Message Queue
  const [queue, setQueue] = useState<AxesAgentQueueItem[]>([]);
  const [isQueuePaused, setIsQueuePaused] = useState(false);

  // Execution & Activity State
  const [taskState, setTaskState] = useState<AxesAgentTaskState>("idle");
  const [currentGoal, setCurrentGoal] = useState<string>("");
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [liveSteps, setLiveSteps] = useState<AxesAgentStep[]>([]);
  const [liveToolCalls, setLiveToolCalls] = useState<Array<{ name: string; args?: any; resultSummary?: string; ok: boolean }>>([]);
  const [livePendingApproval, setLivePendingApproval] = useState<any>(null);
  const [liveUsage, setLiveUsage] = useState<{ totalTokens: number; estimatedCostUsd: number } | undefined>(undefined);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [taskStartTime, setTaskStartTime] = useState<string | undefined>(undefined);

  // Response Clipboard
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  // Collapsible individual steps & thinking traces (Antigravity inline disclosure)
  const [expandedThinkingMsgIds, setExpandedThinkingMsgIds] = useState<Record<string, boolean>>({});
  const [expandedStepIds, setExpandedStepIds] = useState<Record<string, boolean>>({});

  const toggleStep = useCallback((stepId: string) => {
    setExpandedStepIds((prev) => ({ ...prev, [stepId]: !prev[stepId] }));
  }, []);

  // Speech-to-text dictation into composer
  const [isDictating, setIsDictating] = useState(false);
  const recognitionRef = useRef<any>(null);

  // Real-time hands-free bidirectional Live Voice session
  const [isLiveVoiceActive, setIsLiveVoiceActive] = useState(false);
  const [liveVoiceStatus, setLiveVoiceStatus] = useState<
    "connecting" | "listening" | "speaking" | "executing" | "closed" | "error"
  >("closed");
  const [liveVoiceDetail, setLiveVoiceDetail] = useState<string>("");
  const liveClientRef = useRef<GeminiLiveVoiceClient | null>(null);

  // Live Voice timer and controls (Antigravity top bar)
  const [liveVoiceSeconds, setLiveVoiceSeconds] = useState(0);
  const [isLiveMuted, setIsLiveMuted] = useState(false);
  const [isLiveSpeakerMuted, setIsLiveSpeakerMuted] = useState(false);
  const [liveVoiceMinimized, setLiveVoiceMinimized] = useState(false);

  // Queued Messages collapsed state (Antigravity queued card)
  const [queuedMessagesCollapsed, setQueuedMessagesCollapsed] = useState(false);

  useEffect(() => {
    let interval: any = null;
    if (isLiveVoiceActive) {
      interval = setInterval(() => {
        setLiveVoiceSeconds((s) => s + 1);
      }, 1000);
    } else {
      setLiveVoiceSeconds(0);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isLiveVoiceActive]);

  const formatLiveTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  // Floating scroll-to-bottom indicator (Antigravity down arrow button)
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    setShowScrollBottom(scrollHeight - scrollTop - clientHeight > 100);
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Active stream cancellation & abort controller
  const activeAbortRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const isMinimizedRef = useRef(isMinimized);

  const isWorking =
    taskState === "running" ||
    taskState === "streaming" ||
    taskState === "planning" ||
    taskState === "resuming" ||
    taskState === "pausing";

  useEffect(() => {
    isMinimizedRef.current = isMinimized;
  }, [isMinimized]);

  useEffect(() => {
    onRunningStateChange?.(isWorking);
  }, [isWorking, onRunningStateChange]);

  useEffect(() => {
    if (variant === "builder-sidebar") {
      setSidebarCollapsed(true);
    } else if (variant === "builder-expanded") {
      setSidebarCollapsed(false);
    }
  }, [variant]);

  // Load Settings and Conversations
  const loadSettingsAndConversations = useCallback(async () => {
    try {
      const [sRes, cRes] = await Promise.all([
        fetch("/api/axes-agent/settings"),
        fetch(`/api/axes-agent/conversations${showArchived ? "?includeArchived=true" : ""}`),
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
  }, [showArchived]);

  useEffect(() => {
    void loadSettingsAndConversations();
  }, [loadSettingsAndConversations]);

  // Load Queue for active conversation
  const loadQueue = useCallback(async (convId: string) => {
    if (!convId) {
      setQueue([]);
      return;
    }
    try {
      const res = await fetch(`/api/axes-agent/queue?conversationId=${encodeURIComponent(convId)}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.items)) {
        setQueue(data.items);
      }
    } catch {
      // Non-fatal
    }
  }, []);

  // Select conversation and load its messages & queue
  const selectConversation = useCallback(
    async (id: string) => {
      setActiveView("chat");
      setActiveConversationId(id);
      setLoadingConv(true);
      try {
        const [cRes] = await Promise.all([
          fetch(`/api/axes-agent/conversations/${encodeURIComponent(id)}`),
          loadQueue(id),
        ]);
        const data = await cRes.json();
        if (data.success && data.conversation) {
          setMessages(data.conversation.messages || []);
          if (data.conversation.mode) setMode(data.conversation.mode);
          if (data.conversation.modelId) setModelId(data.conversation.modelId);
          if (data.conversation.reasoningLevel) setReasoningLevel(data.conversation.reasoningLevel);
        }
      } finally {
        setLoadingConv(false);
      }
    },
    [loadQueue]
  );

  useEffect(() => {
    if (initialConversationId) {
      void selectConversation(initialConversationId);
    }
  }, [initialConversationId, selectConversation]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, taskState, liveSteps]);

  // Auto-resize composer textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  }, [prompt]);

  // New Conversation
  const handleNewConversation = () => {
    setActiveView("chat");
    setActiveConversationId(null);
    setMessages([]);
    setQueue([]);
    setPrompt("");
    setAttachments([]);
    setTaskState("idle");
    setCurrentGoal("");
    setLiveSteps([]);
    setLiveToolCalls([]);
    setLivePendingApproval(null);
    setLiveError(null);
  };

  // Rename Conversation
  const handleStartRename = (conv: AxesAgentConversation, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingConvId(conv.id);
    setEditingConvTitle(conv.title);
  };

  const handleSaveRename = async (id: string, e?: React.MouseEvent | React.FormEvent) => {
    e?.stopPropagation();
    e?.preventDefault();
    if (!editingConvTitle.trim()) {
      setEditingConvId(null);
      return;
    }
    const cleanTitle = editingConvTitle.trim().slice(0, 72);
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: cleanTitle } : c))
    );
    setEditingConvId(null);

    await fetch(`/api/axes-agent/conversations/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: cleanTitle }),
    }).catch(() => {});
  };

  // Archive / Unarchive Conversation
  const handleToggleArchive = async (conv: AxesAgentConversation, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextArchived = !conv.isArchived;
    setConversations((prev) =>
      showArchived
        ? prev.map((c) => (c.id === conv.id ? { ...c, isArchived: nextArchived } : c))
        : prev.filter((c) => c.id !== conv.id)
    );

    await fetch(`/api/axes-agent/conversations/${encodeURIComponent(conv.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isArchived: nextArchived }),
    }).catch(() => {});
  };

  // Delete Conversation
  const handleDeleteConversation = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingConvId(null);
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConversationId === id) {
      handleNewConversation();
    }
    await fetch(`/api/axes-agent/conversations/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }).catch(() => {});
  };

  // File Attachments
  const handleFileAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    for (const file of files.slice(0, 4)) {
      if (file.size > 8 * 1024 * 1024) continue;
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
            textPreview: textPreview.slice(0, 15000),
          },
        ]);
      }
    }
    e.target.value = "";
  };

  // Paste image handler for clipboard paste inside composer
  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items || []);
    for (const item of items) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          const reader = new FileReader();
          reader.onload = () => {
            setAttachments((prev) => [
              ...prev,
              {
                id: crypto.randomUUID(),
                name: `pasted-image-${Date.now()}.png`,
                mimeType: file.type,
                size: file.size,
                dataUrl: String(reader.result || ""),
              },
            ]);
          };
          reader.readAsDataURL(file);
        }
      }
    }
  };

  // Core Submit & SSE Stream Processor
  const submitPrompt = useCallback(
    async (
      textToSend: string,
      opts?: {
        approvedToolBatch?: Array<{ toolName: string; args: Record<string, any> }>;
        rejectedApproval?: boolean;
        isQueueExecution?: boolean;
        queueItemId?: string;
        customAttachments?: AxesAgentAttachment[];
      }
    ) => {
      const clean = textToSend.trim();
      if (!clean && !opts?.approvedToolBatch && !opts?.rejectedApproval) return;

      // If already working, put instruction into persistent Queue!
      if (isWorking && !opts?.approvedToolBatch && !opts?.rejectedApproval && !opts?.isQueueExecution) {
        if (!activeConversationId) {
          // Initialize conversation first if needed
          const cRes = await fetch("/api/axes-agent/conversations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: clean.slice(0, 72), mode, modelId, reasoningLevel }),
          });
          const cData = await cRes.json();
          if (cData.conversation?.id) {
            setActiveConversationId(cData.conversation.id);
            setConversations((prev) => [cData.conversation, ...prev]);
            await fetch("/api/axes-agent/queue", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "enqueue",
                conversationId: cData.conversation.id,
                prompt: clean,
                attachments,
              }),
            });
            void loadQueue(cData.conversation.id);
            setPrompt("");
            setAttachments([]);
            return;
          }
        } else {
          await fetch("/api/axes-agent/queue", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "enqueue",
              conversationId: activeConversationId,
              prompt: clean,
              attachments,
            }),
          });
          void loadQueue(activeConversationId);
          setPrompt("");
          setAttachments([]);
          return;
        }
      }

      setActiveView("chat");
      setTaskState("planning");
      setCurrentGoal(clean);
      setLiveError(null);
      setTaskStartTime(new Date().toISOString());

      const availableModels = settings.availableModels || [];
      const selectedModelObj = availableModels.find((m) => m.id === modelId);

      const optimisticUserId = `msg_${Date.now()}`;
      const outgoingAttachments = opts?.customAttachments || [...attachments];

      if (clean && !opts?.approvedToolBatch && !opts?.rejectedApproval) {
        setMessages((prev) => [
          ...prev,
          {
            id: optimisticUserId,
            conversationId: activeConversationId || "pending",
            role: "user",
            content: clean,
            attachments: outgoingAttachments,
            status: "done",
            createdAt: new Date().toISOString(),
          },
        ]);
        setPrompt("");
        setAttachments([]);
      }

      // Prepare assistant placeholder message
      const assistantMsgId = `asst_${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: assistantMsgId,
          conversationId: activeConversationId || "pending",
          role: "assistant",
          content: "",
          thinking: "",
          steps: [],
          toolCalls: [],
          status: "running",
          createdAt: new Date().toISOString(),
        },
      ]);

      const abortController = new AbortController();
      activeAbortRef.current = abortController;

      try {
        const res = await fetch("/api/axes-agent/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "text/event-stream",
          },
          signal: abortController.signal,
          body: JSON.stringify({
            conversationId: activeConversationId,
            agentRole,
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
            stream: true,
          }),
        });

        const newConvId = res.headers.get("X-Conversation-Id");
        const newRunId = res.headers.get("X-Agent-Run-Id");
        if (newConvId && newConvId !== activeConversationId) {
          setActiveConversationId(newConvId);
        }
        if (newRunId) {
          setActiveRunId(newRunId);
        }

        // If response is SSE Stream:
        const contentType = res.headers.get("content-type") || "";
        if (contentType.includes("text/event-stream") && res.body) {
          setTaskState("streaming");
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let accumulatedContent = "";
          let accumulatedThinking = "";
          let currentSteps: AxesAgentStep[] = [];
          let currentTools: any[] = [];
          let streamPendingApproval: any = null;

          let buffer = "";
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n\n");
            buffer = lines.pop() || "";

            for (const chunk of lines) {
              const eventLine = chunk.split("\n").find((l) => l.startsWith("event: "));
              const dataLine = chunk.split("\n").find((l) => l.startsWith("data: "));
              if (!dataLine) continue;

              const eventType = eventLine ? eventLine.slice(7).trim() : "message";
              let payload: any = {};
              try {
                payload = JSON.parse(dataLine.slice(6));
              } catch {
                continue;
              }

              const p = payload.payload || {};

              if (eventType === "status.phase") {
                if (p.phase === "reasoning") setTaskState("planning");
                else if (p.phase === "running_tools") setTaskState("running");
              } else if (eventType === "text.delta") {
                accumulatedContent += String(p.delta || "");
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, content: accumulatedContent, status: "running" }
                      : m
                  )
                );
              } else if (eventType === "thinking.delta") {
                accumulatedThinking += String(p.delta || "");
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, thinking: accumulatedThinking }
                      : m
                  )
                );
              } else if (eventType === "tool.start") {
                setTaskState("running");
                const step: AxesAgentStep = {
                  id: String(p.callId || crypto.randomUUID()),
                  label: String(p.fnName || "tool"),
                  status: "running",
                  toolName: String(p.fnName),
                  args: p.args,
                  command: p.args?.command || (typeof p.command === "string" ? p.command : undefined),
                };
                currentSteps = [...currentSteps, step];
                setLiveSteps(currentSteps);
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId ? { ...m, steps: currentSteps } : m
                  )
                );
              } else if (eventType === "tool.result") {
                currentSteps = currentSteps.map((s) =>
                  s.toolName === p.fnName || s.id === p.callId
                    ? {
                        ...s,
                        status: p.success ? "done" : "error",
                        detail: p.message,
                        durationMs: p.durationMs,
                        args: s.args || p.args,
                        command: s.command || p.args?.command || (typeof p.command === "string" ? p.command : undefined),
                      }
                    : s
                );
                currentTools = [
                  ...currentTools,
                  {
                    name: p.fnName,
                    args: p.args,
                    resultSummary: p.message,
                    ok: Boolean(p.success),
                  },
                ];
                setLiveSteps(currentSteps);
                setLiveToolCalls(currentTools);
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, steps: currentSteps, toolCalls: currentTools }
                      : m
                  )
                );
              } else if (eventType === "approval.required") {
                setTaskState("waiting_approval");
                streamPendingApproval = {
                  id: p.checkpoint?.approvalId,
                  actionTitle: p.checkpoint?.actionTitle || "Action approval needed",
                  summary: p.checkpoint?.summary || "",
                  riskLevel: p.checkpoint?.riskLevel || "high",
                  payload: {
                    runId: newRunId,
                    approvedToolBatch: p.checkpoint?.calls?.map((c: any) => ({
                      toolName: c.fnName,
                      args: c.args,
                    })),
                  },
                };
                setLivePendingApproval(streamPendingApproval);
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          status: "waiting_approval",
                          pendingApproval: streamPendingApproval,
                        }
                      : m
                  )
                );
              } else if (eventType === "run.paused") {
                setTaskState("paused");
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, status: "paused", content: accumulatedContent || "Task paused at safe checkpoint." }
                      : m
                  )
                );
              } else if (eventType === "run.cancelled") {
                setTaskState("cancelled");
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, status: "cancelled", content: accumulatedContent || "Task cancelled by user." }
                      : m
                  )
                );
              } else if (eventType === "run.completed") {
                setTaskState("completed");
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          content: accumulatedContent || String(p.reply || "Completed."),
                          status: "done",
                        }
                      : m
                  )
                );
              } else if (eventType === "run.error") {
                setTaskState("failed");
                setLiveError(String(p.error || "Execution failed"));
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, status: "error", content: String(p.error || "Execution error") }
                      : m
                  )
                );
              } else if (eventType === "usage.updated") {
                setLiveUsage({
                  totalTokens: Number(p.totalTokens || 0),
                  estimatedCostUsd: Number(p.estimatedCostUsd || 0),
                });
              }
            }
          }

          // Mark queue item as completed if this was a queued task
          if (opts?.queueItemId && activeConversationId) {
            await fetch("/api/axes-agent/queue", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "update_status",
                conversationId: activeConversationId,
                itemId: opts.queueItemId,
                status: "completed",
              }),
            }).catch(() => {});
            void loadQueue(activeConversationId);
          }
        } else {
          // Standard JSON response fallback
          const data = await res.json();
          if (data.conversationId) setActiveConversationId(data.conversationId);
          if (data.runId) setActiveRunId(data.runId);

          if (!res.ok || data.success === false) {
            const errText = data.error || (typeof data.message === "string" ? data.message : data.message?.content) || `Request failed (${res.status})`;
            setTaskState("failed");
            setLiveError(errText);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, content: errText, status: "error" }
                  : m
              )
            );
            return;
          }

          if (data.message) {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantMsgId ? data.message : m))
            );
          }

          if (data.status === "waiting_approval") {
            setTaskState("waiting_approval");
            setLivePendingApproval(data.pendingApproval);
          } else if (data.status === "error") {
            setTaskState("failed");
            setLiveError(data.error || "Execution failed");
          } else {
            setTaskState("completed");
          }

          if (data.builderPatch && onApplyBuilderPatch) {
            onApplyBuilderPatch(data.builderPatch);
          }
          if (data.catalogMutated && onCatalogMutated) {
            onCatalogMutated();
          }
        }

        // Refresh sidebar conversations
        void loadSettingsAndConversations();
      } catch (err: any) {
        if (err.name === "AbortError" || abortController.signal.aborted) {
          setTaskState("cancelled");
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? {
                    ...m,
                    content: m.content || "Response generation stopped.",
                    status: "done",
                  }
                : m
            )
          );
        } else {
          setTaskState("failed");
          const errorMsg = err instanceof Error ? err.message : "Request failed";
          setLiveError(errorMsg);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? { ...m, content: errorMsg, status: "error" }
                : m
            )
          );
        }
      } finally {
        activeAbortRef.current = null;
      }
    },
    [
      activeConversationId,
      attachments,
      builderContext,
      isWorking,
      loadQueue,
      loadSettingsAndConversations,
      mode,
      modelId,
      onApplyBuilderPatch,
      onCatalogMutated,
      reasoningLevel,
      settings.availableModels,
      settings.providerId,
    ]
  );

  // Automatic Queue Runner: processes next waiting item when agent is idle
  useEffect(() => {
    if (isWorking || isQueuePaused || !activeConversationId) return;

    const waitingItem = queue.find((item) => item.status === "waiting");
    if (!waitingItem) return;

    // Pick and execute next queued item
    const executeNext = async () => {
      await fetch("/api/axes-agent/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_status",
          conversationId: activeConversationId,
          itemId: waitingItem.id,
          status: "executing",
        }),
      });
      setQueue((prev) =>
        prev.map((q) => (q.id === waitingItem.id ? { ...q, status: "executing" } : q))
      );

      void submitPrompt(waitingItem.prompt, {
        isQueueExecution: true,
        queueItemId: waitingItem.id,
        customAttachments: waitingItem.attachments,
      });
    };

    const timer = setTimeout(executeNext, 400);
    return () => clearTimeout(timer);
  }, [activeConversationId, isQueuePaused, isWorking, queue, submitPrompt]);

  // Execution Controls: Stop Generating, Pause, Resume, Stop Completely
  const handleStopGenerating = useCallback(() => {
    if (activeAbortRef.current) {
      activeAbortRef.current.abort();
    }
    if (activeRunId && activeConversationId) {
      fetch(`/api/agent/runs/${encodeURIComponent(activeRunId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      }).catch(() => {});
    }
    setTaskState("cancelled");
  }, [activeRunId, activeConversationId]);

  const handlePauseTask = useCallback(async () => {
    setTaskState("pausing");
    if (activeRunId) {
      await fetch(`/api/agent/runs/${encodeURIComponent(activeRunId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "pause" }),
      }).catch(() => {});
    }
  }, [activeRunId]);

  const handleResumeTask = useCallback(async () => {
    setTaskState("resuming");
    if (activeRunId) {
      void submitPrompt("", {
        approvedToolBatch: livePendingApproval?.payload?.approvedToolBatch,
      });
    }
  }, [activeRunId, livePendingApproval, submitPrompt]);

  const handleStopTaskCompletely = useCallback(async () => {
    handleStopGenerating();
  }, [handleStopGenerating]);

  // Queue actions
  const handleEditQueueItem = async (id: string, newPrompt: string) => {
    setQueue((prev) =>
      prev.map((it) => (it.id === id ? { ...it, prompt: newPrompt } : it))
    );
    if (activeConversationId) {
      await fetch("/api/axes-agent/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "edit",
          conversationId: activeConversationId,
          itemId: id,
          prompt: newPrompt,
        }),
      }).catch(() => {});
    }
  };

  const handleDeleteQueueItem = async (id: string) => {
    setQueue((prev) => prev.filter((it) => it.id !== id));
    if (activeConversationId) {
      await fetch("/api/axes-agent/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete",
          conversationId: activeConversationId,
          itemId: id,
        }),
      }).catch(() => {});
    }
  };

  const handleReorderQueue = async (newOrderIds: string[]) => {
    const idMap = new Map<string, AxesAgentQueueItem>();
    queue.forEach((it) => idMap.set(it.id, it));
    const reordered = newOrderIds.map((id, pos) => ({ ...idMap.get(id)!, position: pos }));
    setQueue(reordered);

    if (activeConversationId) {
      await fetch("/api/axes-agent/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reorder",
          conversationId: activeConversationId,
          itemIds: newOrderIds,
        }),
      }).catch(() => {});
    }
  };

  const handleRunQueueNow = async (item: AxesAgentQueueItem) => {
    // If agent is working, stop current generation and execute this item immediately
    if (isWorking) {
      handleStopGenerating();
    }
    await handleDeleteQueueItem(item.id);
    void submitPrompt(item.prompt, { customAttachments: item.attachments });
  };

  const handleClearAllQueue = async () => {
    setQueue([]);
    if (activeConversationId) {
      await fetch("/api/axes-agent/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "clear_all",
          conversationId: activeConversationId,
        }),
      }).catch(() => {});
    }
  };

  // Spoken Commands execution
  const handleExecuteVoiceCommand = (cmd: string) => {
    if (cmd === "stop") {
      handleStopGenerating();
    } else if (cmd === "pause") {
      void handlePauseTask();
    } else if (cmd === "resume") {
      void handleResumeTask();
    } else if (cmd === "cancel") {
      void handleStopTaskCompletely();
    } else if (cmd === "clear_queue") {
      void handleClearAllQueue();
    } else if (cmd === "new_conversation") {
      handleNewConversation();
    }
  };

  // Speech-to-text dictation into composer
  const toggleDictation = useCallback(() => {
    if (isDictating) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
      setIsDictating(false);
      return;
    }

    const SpeechRec =
      typeof window !== "undefined" &&
      ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
    if (!SpeechRec) {
      alert("Speech recognition is not supported in this browser. Please use Chrome, Edge, or Safari.");
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";

      rec.onstart = () => {
        setIsDictating(true);
      };

      rec.onresult = (event: any) => {
        let interim = "";
        let final = "";
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            final += event.results[i][0].transcript;
          } else {
            interim += event.results[i][0].transcript;
          }
        }
        if (final) {
          setPrompt((prev) => (prev ? prev + " " + final : final));
        }
      };

      rec.onerror = () => {
        setIsDictating(false);
      };

      rec.onend = () => {
        setIsDictating(false);
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setIsDictating(false);
    }
  }, [isDictating]);

  // Real-time hands-free Live Voice session
  const handleStartLiveVoice = useCallback(async () => {
    try {
      setLiveVoiceStatus("connecting");
      setIsLiveVoiceActive(true);
      const res = await fetch("/api/axes-agent/live");
      const data = await res.json();
      if (!data.success || (!data.ephemeralToken && !data.connectionKey)) {
        alert(data.liveError || data.error || "Gemini Live Voice is not configured. Please add your Gemini API key in Settings.");
        setIsLiveVoiceActive(false);
        setLiveVoiceStatus("closed");
        return;
      }

      const client = new GeminiLiveVoiceClient({
        onStatusChange: (status, detail) => {
          setLiveVoiceStatus(status);
          if (detail) setLiveVoiceDetail(detail);
          if (status === "closed" || status === "error") {
            setIsLiveVoiceActive(false);
          }
        },
        onTranscript: (role, text) => {
          if (!text.trim()) return;
          if (role === "user") {
            setMessages((prev) => [
              ...prev,
              {
                id: `live_user_${Date.now()}`,
                conversationId: activeConversationId || "pending",
                role: "user",
                content: text,
                status: "done",
                createdAt: new Date().toISOString(),
              },
            ]);
          } else if (role === "assistant") {
            setMessages((prev) => {
              const last = prev[prev.length - 1];
              if (last && last.role === "assistant" && last.status === "running") {
                return prev.map((m, i) =>
                  i === prev.length - 1 ? { ...m, content: m.content + text } : m
                );
              }
              return [
                ...prev,
                {
                  id: `live_asst_${Date.now()}`,
                  conversationId: activeConversationId || "pending",
                  role: "assistant",
                  content: text,
                  status: "running",
                  createdAt: new Date().toISOString(),
                },
              ];
            });
          }
        },
        onToolExecuted: (name, resultMsg, ok) => {
          const stepId = `live_step_${Date.now()}`;
          const newStep: AxesAgentStep = {
            id: stepId,
            label: formatStepTitle({ id: stepId, label: name, toolName: name, status: ok ? "done" : "error" }),
            toolName: name,
            status: ok ? "done" : "error",
            detail: resultMsg,
          };
          setMessages((prev) => {
            const last = prev[prev.length - 1];
            if (last && last.role === "assistant") {
              return prev.map((m, i) =>
                i === prev.length - 1
                  ? { ...m, steps: [...(m.steps || []), newStep] }
                  : m
              );
            }
            return prev;
          });
        },
      });

      liveClientRef.current = client;
      await client.start({
        ephemeralToken: data.ephemeralToken,
        connectionKey: data.connectionKey,
        model: data.model,
        voiceName: data.voiceName,
        systemInstruction: data.systemInstruction,
        tools: data.tools || [],
      });
    } catch (err: any) {
      alert(err?.message || "Failed to start Live Voice session");
      setIsLiveVoiceActive(false);
      setLiveVoiceStatus("closed");
    }
  }, [activeConversationId]);

  const handleStopLiveVoice = useCallback(() => {
    liveClientRef.current?.stop();
    liveClientRef.current = null;
    setIsLiveVoiceActive(false);
    setLiveVoiceStatus("closed");
  }, []);

  const toggleLiveVoice = useCallback(() => {
    if (isLiveVoiceActive) {
      handleStopLiveVoice();
    } else {
      void handleStartLiveVoice();
    }
  }, [handleStartLiveVoice, handleStopLiveVoice, isLiveVoiceActive]);

  useEffect(() => {
    return () => {
      liveClientRef.current?.stop();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
    };
  }, []);

  // Response Actions: Copy, Regenerate, Continue, Edit and Resend
  const handleCopyMessage = async (msg: AxesAgentMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedMsgId(msg.id);
      setTimeout(() => setCopiedMsgId(null), 2000);
    } catch {
      // Fallback
    }
  };

  const handleRegenerate = (msg: AxesAgentMessage) => {
    // Find preceding user message
    const msgIdx = messages.findIndex((m) => m.id === msg.id);
    const prevUserMsg = [...messages.slice(0, msgIdx)].reverse().find((m) => m.role === "user");
    if (prevUserMsg) {
      void submitPrompt(prevUserMsg.content, { customAttachments: prevUserMsg.attachments });
    }
  };

  const handleContinue = () => {
    void submitPrompt("Please continue where you left off.");
  };

  const handleEditUserMessage = (msg: AxesAgentMessage) => {
    setPrompt(msg.content);
    if (msg.attachments) setAttachments(msg.attachments);
    textareaRef.current?.focus();
  };

  const handleSpeakMessage = (msg: AxesAgentMessage) => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const cleanText = msg.content.replace(/[*_#`~\[\]]/g, "").slice(0, 1000);
      const utter = new SpeechSynthesisUtterance(cleanText);
      window.speechSynthesis.speak(utter);
    }
  };

  // Filter conversations for search query
  const filteredConversations = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return conversations;
    return conversations.filter((c) => c.title.toLowerCase().includes(q));
  }, [conversations, searchQuery]);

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
  const pendingQueueCount = queue.filter(
    (q) => q.status === "waiting" || q.status === "executing"
  ).length;

  return (
    <div className="flex h-full w-full bg-[#d6d1dc] text-[#000000] overflow-hidden select-none font-sans">
      {/* LEFT SIDEBAR: Conversations, Search, Rename, Archive */}
      <aside
        className={`flex flex-col shrink-0 border-r border-[#a59cb0] bg-[#bbb4c4] transition-all duration-200 ${
          sidebarCollapsed ? "w-14" : "w-68 sm:w-72"
        }`}
      >
        {/* Top Controls: Collapse Toggle + New Conversation */}
        <div className="p-2.5 flex items-center gap-1.5 border-b border-black/5">
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="h-8 w-8 rounded-lg hover:bg-[#c8c2cf] text-[#1f1c24] inline-flex items-center justify-center shrink-0 cursor-pointer"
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
              className="flex-1 h-8 px-2.5 rounded-lg border border-[#a59cb0] bg-[#d6d1dc] hover:bg-[#c8c2cf] text-xs font-medium text-[#000000] inline-flex items-center gap-2 cursor-pointer truncate shadow-xs"
            >
              <Plus className="w-3.5 h-3.5 shrink-0 text-[#1e3f20]" />
              <span className="truncate">New Conversation</span>
            </button>
          )}
        </div>

        {sidebarCollapsed && (
          <div className="px-2.5 py-1.5 flex flex-col gap-1.5 items-center">
            <button
              type="button"
              onClick={handleNewConversation}
              title="New Conversation"
              className="w-9 h-9 rounded-lg border border-[#a59cb0] bg-[#d6d1dc] hover:bg-[#c8c2cf] text-[#000000] inline-flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#1e3f20]" />
            </button>
          </div>
        )}

        {/* Search Conversations Bar */}
        {!sidebarCollapsed && (
          <div className="px-2.5 pt-2 pb-1">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-[#3d3745]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search conversations..."
                className="w-full h-7.5 pl-8 pr-2 rounded-lg bg-[#d6d1dc] border border-[#a59cb0] text-xs text-[#000000] placeholder:text-[#3d3745] focus:outline-none focus:border-[#1e3f20]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2 top-2 text-[#3d3745] hover:text-[#000000]"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* View Switchers */}
        <div className="px-2.5 py-1.5 space-y-0.5">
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

        {/* Conversations List */}
        {!sidebarCollapsed ? (
          <div className="flex-1 overflow-y-auto px-2.5 pt-2 pb-2 space-y-3">
            <div>
              <div className="px-2 pb-1.5 flex items-center justify-between text-[11px] font-medium text-[#1f1c24]">
                <div className="flex items-center gap-1.5">
                  <Folder className="w-3.5 h-3.5 text-[#3d3745]" />
                  <span>Conversations</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowArchived((v) => !v)}
                    title={showArchived ? "Show active only" : "Show archived"}
                    className={`text-[10px] px-1.5 py-0.5 rounded cursor-pointer ${
                      showArchived ? "bg-[#1e3f20] text-[#e1dde7]" : "hover:bg-black/10 text-[#3d3745]"
                    }`}
                  >
                    {showArchived ? "Archived" : "Active"}
                  </button>
                  <span className="text-[10px] font-mono text-[#3d3745]">
                    ({filteredConversations.length})
                  </span>
                </div>
              </div>

              <div className="space-y-0.5">
                {filteredConversations.length === 0 ? (
                  <p className="px-2 py-3 text-[11px] text-[#3d3745]">
                    {searchQuery ? "No matching conversations." : "No saved chats yet."}
                  </p>
                ) : (
                  filteredConversations.map((conv) => {
                    const isActive = activeView === "chat" && activeConversationId === conv.id;
                    const isEditing = editingConvId === conv.id;
                    const isDeleting = deletingConvId === conv.id;

                    return (
                      <div
                        key={conv.id}
                        onClick={() => !isEditing && selectConversation(conv.id)}
                        className={`group relative flex items-center justify-between gap-1.5 h-8.5 px-2 rounded-lg text-xs cursor-pointer transition-colors ${
                          isActive
                            ? "bg-[#d6d1dc] border border-black/15 text-[#000000] font-medium shadow-2xs"
                            : "text-[#1f1c24] hover:bg-[#c8c2cf] border border-transparent"
                        }`}
                      >
                        {isEditing ? (
                          <form
                            onSubmit={(e) => handleSaveRename(conv.id, e)}
                            className="flex items-center gap-1 flex-1 min-w-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="text"
                              value={editingConvTitle}
                              onChange={(e) => setEditingConvTitle(e.target.value)}
                              autoFocus
                              className="h-6 px-1.5 rounded bg-[#e1dde7] border border-[#a59cb0] text-xs w-full text-[#000000] focus:outline-none"
                            />
                            <button
                              type="submit"
                              className="p-1 text-[#1e3f20] hover:bg-black/10 rounded cursor-pointer"
                              title="Save"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingConvId(null)}
                              className="p-1 text-[#3d3745] hover:bg-black/10 rounded cursor-pointer"
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </form>
                        ) : isDeleting ? (
                          <div
                            className="flex items-center justify-between gap-1 w-full bg-[#dfc5cc] px-1.5 py-0.5 rounded text-[10px] text-[#7f1d1d]"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <span>Delete chat?</span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => handleDeleteConversation(conv.id, e)}
                                className="font-semibold underline cursor-pointer"
                              >
                                Yes
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingConvId(null)}
                                className="cursor-pointer"
                              >
                                No
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-1.5 min-w-0 flex-1">
                              {conv.hasActiveTask ? (
                                <span
                                  title="Active task in progress"
                                  className="w-2 h-2 rounded-full bg-[#1e3f20] animate-pulse shrink-0"
                                />
                              ) : null}
                              <span className="truncate">{conv.title}</span>
                            </div>

                            <span className="text-[10px] text-[#3d3745] shrink-0 group-hover:hidden">
                              {formatRelativeAge(conv.updatedAt)}
                            </span>

                            {/* Row Hover Actions */}
                            <div className="hidden group-hover:flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => handleStartRename(conv, e)}
                                title="Rename conversation"
                                className="p-1 text-[#1f1c24] hover:text-[#000000] cursor-pointer"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleToggleArchive(conv, e)}
                                title={conv.isArchived ? "Unarchive conversation" : "Archive conversation"}
                                className="p-1 text-[#1f1c24] hover:text-[#000000] cursor-pointer"
                              >
                                {conv.isArchived ? (
                                  <ArchiveRestore className="w-3 h-3" />
                                ) : (
                                  <Archive className="w-3 h-3" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeletingConvId(conv.id);
                                }}
                                title="Delete conversation"
                                className="p-1 text-[#1f1c24] hover:text-[#7f1d1d] cursor-pointer"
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
            </div>
          </div>
        ) : (
          <div className="flex-1" />
        )}

        {/* Bottom Settings Button */}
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
        {/* Top Utility Header */}
        <header className="h-12 px-4 border-b border-black/10 flex items-center justify-between shrink-0 bg-[#d6d1dc]/80 backdrop-blur-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 rounded-lg bg-[#1e3f20] text-[#e1dde7] inline-flex items-center justify-center shrink-0 p-0.5">
              <HoverLottieIcon
                animationPath="/animations/agent-bot.json"
                size={20}
                active={isWorking}
                loopOnHover={true}
              />
            </span>
            <div className="min-w-0">
              <span className="text-xs font-semibold tracking-tight text-[#000000] truncate block flex items-center gap-1.5">
                <span>{agentRole === "builder" ? "Builder Agent" : "Dashboard Agent"}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded font-normal ${
                  agentRole === "builder"
                    ? "bg-purple-100 text-purple-800 border border-purple-200"
                    : "bg-emerald-100 text-emerald-800 border border-emerald-200"
                }`}>
                  {agentRole === "builder" ? "Storefront & 3D" : "Store Ops"}
                </span>
              </span>
            </div>

            {/* Live Task State Badge */}
            {isWorking && (
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#1e3f20] bg-[#c1d3c1] border border-[#87a987] px-2.5 py-0.5 rounded-full font-medium">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>{taskState === "streaming" ? "Streaming" : "Executing"}</span>
              </span>
            )}
            {taskState === "paused" && (
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#7f1d1d] bg-[#dfc5cc] border border-[#b98390] px-2.5 py-0.5 rounded-full font-medium">
                <Pause className="w-3 h-3" />
                <span>Paused</span>
              </span>
            )}
          </div>

          {/* Right Header Strip: Clean Settings + Minimize/Dock Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveView(activeView === "settings" ? "chat" : "settings")}
              title="Axes Agent Settings"
              className={`h-7 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeView === "settings"
                  ? "bg-[#1e3f20] text-[#e1dde7] border-[#1e3f20]"
                  : "border-[#a59cb0] bg-[#bbb4c4] hover:bg-[#c8c2cf] text-[#000000]"
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Settings</span>
            </button>

            {onToggleExpandBuilder && (
              <button
                type="button"
                onClick={onToggleExpandBuilder}
                title={variant === "builder-expanded" ? "Dock to sidebar" : "Expand window"}
                className="h-7 px-2 rounded-lg border border-[#a59cb0] hover:bg-[#bbb4c4] text-[11px] font-medium text-[#1f1c24] inline-flex items-center gap-1 cursor-pointer"
              >
                {variant === "builder-expanded" ? (
                  <>
                    <PanelRight className="w-3.5 h-3.5" />
                    <span>Dock</span>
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
                className="h-7 w-7 rounded-lg hover:bg-[#bbb4c4] text-[#1f1c24] inline-flex items-center justify-center cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </header>

        {/* Sub-view Switcher: Settings, Automations, Customizations, or Main Chat */}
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
                  Back to Chat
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
                  setQueue([]);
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
          /* MAIN CHAT CANVAS & COMPOSER */
          <div className="flex-1 flex flex-col min-h-0 relative">
            {/* Messages Thread or Greeting */}
            <div ref={chatContainerRef} onScroll={handleScroll} className="flex-1 overflow-y-auto px-4 sm:px-8 py-5 relative">
              {loadingConv ? (
                <div className="h-full flex items-center justify-center text-xs text-[#3d3745] gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#1e3f20]" />
                  Loading conversation...
                </div>
              ) : messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center max-w-xl mx-auto pb-8">
                  <div className="w-12 h-12 rounded-2xl bg-[#bbb4c4] border border-black/10 flex items-center justify-center mb-4 shadow-xs">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M12 3L4 21h3.5l1.8-4.3h5.4L16.5 21H20L12 3zm-1.4 10.5L12 9.8l1.4 3.7h-2.8z" fill="#1e3f20" />
                    </svg>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-medium tracking-tight text-[#000000]">
                    Hey {greetingName}, what should we build today?
                  </h2>
                  <p className="text-xs text-[#3d3745] mt-1.5 max-w-md">
                    Assign multi-step tasks, manage orders, update themes, review security, or speak voice commands.
                  </p>
                </div>
              ) : (
                <div className="max-w-3xl mx-auto space-y-4">
                  {messages.map((msg) => {
                    const isUser = msg.role === "user";
                    const thinkingOpen = Boolean(expandedThinkingMsgIds[msg.id]);

                    const thinkingSteps = (msg.steps || []).filter(
                      (st) => st.toolName === "__thinking__" && st.detail
                    );
                    const actionSteps = (msg.steps || []).filter(
                      (st) => st.toolName !== "__thinking__"
                    );

                    const thinkingText = [
                      msg.thinking,
                      ...thinkingSteps.map((s) => s.detail),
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
                          <div className="group relative max-w-[85%] rounded-2xl bg-white/95 border border-neutral-200/90 px-4 py-3 text-[13px] text-neutral-900 space-y-2 shadow-2xs">
                            {msg.attachments && msg.attachments.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {msg.attachments.map((att) => (
                                  <span
                                    key={att.id}
                                    className="text-[10px] px-2 py-0.5 rounded-md bg-neutral-100 border border-neutral-200 text-neutral-700"
                                  >
                                    📎 {att.name}
                                  </span>
                                ))}
                              </div>
                            )}
                            <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>

                            {/* User Message Action: Edit & Resend */}
                            <div className="hidden group-hover:flex items-center gap-1.5 pt-1 text-[11px] text-neutral-400">
                              <button
                                type="button"
                                onClick={() => handleEditUserMessage(msg)}
                                className="inline-flex items-center gap-1 hover:text-neutral-800 cursor-pointer"
                              >
                                <Edit2 className="w-3 h-3" />
                                <span>Edit instruction</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="w-full space-y-2">
                            {/* Collapsible Thinking Trace (Image 3) */}
                            {thinkingText && (
                              <div className="my-1 font-sans">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedThinkingMsgIds((prev) => ({
                                      ...prev,
                                      [msg.id]: !prev[msg.id],
                                    }))
                                  }
                                  className="inline-flex items-center gap-1.5 text-xs text-neutral-500 hover:text-neutral-800 font-normal cursor-pointer select-none py-0.5 transition-colors"
                                >
                                  <span>Thinking</span>
                                  {thinkingOpen ? (
                                    <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
                                  ) : (
                                    <ChevronRight className="w-3.5 h-3.5 text-neutral-400" />
                                  )}
                                </button>
                                {thinkingOpen && (
                                  <div className="mt-1 mb-2 px-3.5 py-2.5 text-xs text-neutral-700 whitespace-pre-wrap leading-relaxed rounded-xl border border-neutral-200 bg-white/95 max-h-72 overflow-y-auto font-sans shadow-2xs">
                                    {thinkingText}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Antigravity Inline Steps (Image 4) */}
                            {actionSteps.length > 0 && (
                              <div className="space-y-1 my-1">
                                {actionSteps.map((st, sIdx) => {
                                  const stepId = st.id || `${msg.id}_step_${sIdx}`;
                                  const isOpen = Boolean(expandedStepIds[stepId]);
                                  const parsed = parseStepDisplay(st);
                                  const commandLine = getStepCommandLine(st);
                                  const outputText = getStepOutput(st);

                                  return (
                                    <div key={stepId} className="font-sans text-xs">
                                      <div
                                        onClick={() => parsed.isExpandable && toggleStep(stepId)}
                                        className={`inline-flex items-center gap-1.5 py-0.5 text-neutral-700 hover:text-neutral-900 select-none ${
                                          parsed.isExpandable ? "cursor-pointer" : ""
                                        }`}
                                      >
                                        {st.status === "running" ? (
                                          <Loader2 className="w-3 h-3 animate-spin text-[#1e3f20]" />
                                        ) : null}

                                        <span>{parsed.actionText}</span>

                                        {parsed.isComponent && (
                                          <span className="text-[#0284c7] font-semibold text-xs inline-flex items-center" title="React Component">
                                            ⚛
                                          </span>
                                        )}

                                        {parsed.targetName && (
                                          <span className="font-normal text-neutral-800 hover:underline">
                                            {parsed.targetName}
                                          </span>
                                        )}

                                        {parsed.lineRangeOrDiff && (
                                          <span
                                            className={`font-mono text-[11px] ${
                                              parsed.lineRangeOrDiff.startsWith("+")
                                                ? "text-emerald-700 font-medium"
                                                : "text-neutral-500"
                                            }`}
                                          >
                                            {parsed.lineRangeOrDiff}
                                          </span>
                                        )}

                                        {parsed.isExpandable && (
                                          isOpen ? (
                                            <ChevronDown className="w-3 h-3 text-neutral-400" />
                                          ) : (
                                            <ChevronRight className="w-3 h-3 text-neutral-400" />
                                          )
                                        )}
                                      </div>

                                      {isOpen && (
                                        <div className="mt-1 mb-2 rounded-lg border border-neutral-200 bg-neutral-50/90 p-2.5 font-mono text-[11px] text-neutral-800 overflow-x-auto shadow-2xs">
                                          <div className="flex items-center gap-2 select-text font-medium text-neutral-700">
                                            <span className="text-neutral-400">...\axes hub $</span>
                                            <span className="text-neutral-900">{commandLine}</span>
                                          </div>
                                          {outputText && (
                                            <div className="mt-2 text-neutral-700 whitespace-pre-wrap select-text border-t border-neutral-200/60 pt-2 font-mono text-[11px] leading-relaxed max-h-56 overflow-y-auto">
                                              {outputText}
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {/* Markdown Rendered Content */}
                            {msg.content && (
                              <div className="px-0.5 py-1">
                                <AxesAgentMarkdown content={msg.content} />
                              </div>
                            )}

                            {/* Approval Gate Card */}
                            {msg.pendingApproval && (
                              <div className="rounded-xl border border-[#87a987] bg-[#c1d3c1] p-3.5 space-y-2.5 shadow-2xs my-2">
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
                                    disabled={isWorking}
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
                                    disabled={isWorking}
                                    onClick={() => submitPrompt("", { rejectedApproval: true })}
                                    className="h-8 px-3 rounded-lg border border-[#87a987] bg-[#d6d1dc] text-xs font-medium text-[#1e3f20] cursor-pointer"
                                  >
                                    Skip Step
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Task Paused Banner */}
                            {msg.status === "paused" && (
                              <div className="my-2 p-3 rounded-xl border border-[#b98390] bg-[#dfc5cc] flex items-center justify-between text-xs text-[#7f1d1d] shadow-2xs">
                                <div className="flex items-center gap-2">
                                  <Pause className="w-4 h-4 shrink-0" />
                                  <span className="font-medium">Task paused at safe checkpoint.</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={handleResumeTask}
                                    className="px-3 py-1 rounded-lg bg-[#1e3f20] hover:bg-[#142c16] text-[#e1dde7] font-medium cursor-pointer shadow-xs"
                                  >
                                    Resume
                                  </button>
                                  <button
                                    type="button"
                                    onClick={handleStopGenerating}
                                    className="px-2.5 py-1 rounded-lg border border-[#b98390] bg-[#d6d1dc] text-[#7f1d1d] font-medium cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Assistant Response Actions Toolbar */}
                            {msg.content && msg.status !== "running" && (
                              <div className="flex items-center gap-3 pt-1 text-[11px] text-[#3d3745]">
                                <button
                                  type="button"
                                  onClick={() => handleCopyMessage(msg)}
                                  className="inline-flex items-center gap-1 hover:text-[#000000] cursor-pointer"
                                >
                                  {copiedMsgId === msg.id ? (
                                    <>
                                      <Check className="w-3 h-3 text-[#1e3f20]" />
                                      <span className="text-[#1e3f20]">Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" />
                                      <span>Copy</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRegenerate(msg)}
                                  className="inline-flex items-center gap-1 hover:text-[#000000] cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Regenerate</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={handleContinue}
                                  className="inline-flex items-center gap-1 hover:text-[#000000] cursor-pointer"
                                >
                                  <ArrowUp className="w-3 h-3 rotate-45" />
                                  <span>Continue</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSpeakMessage(msg)}
                                  title="Speak aloud"
                                  className="inline-flex items-center gap-1 hover:text-[#000000] cursor-pointer"
                                >
                                  <Volume2 className="w-3 h-3" />
                                  <span>Speak</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Live Streaming / Thinking Indicator */}
                  {isWorking && (
                    <div className="flex items-center gap-3 text-xs text-neutral-600 px-2 py-2 font-sans bg-black/[0.03] rounded-xl border border-black/5 max-w-fit">
                      <div className="h-6 w-12 flex items-center justify-center shrink-0 overflow-hidden">
                        <ControlledLottie
                          animationPath="/animations/loading-dots.json"
                          isPlaying={true}
                          loop={true}
                          className="w-full h-full"
                        />
                      </div>
                      <span className="font-medium text-[#1f1c24]">Axes Agent is executing task...</span>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Antigravity Circular Floating Scroll-to-Bottom Button */}
            {showScrollBottom && (
              <button
                type="button"
                onClick={scrollToBottom}
                title="Scroll to latest"
                className="absolute bottom-28 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-[#d6d1dc] hover:bg-[#c8c2cf] text-[#1f1c24] border border-[#a59cb0] shadow-md flex items-center justify-center cursor-pointer transition-all z-20"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            )}

            {/* BOTTOM FLOATING AGENT COMPOSER */}
            <div className="px-4 sm:px-8 pb-4 pt-1 shrink-0">
              <div className="max-w-3xl mx-auto relative">
                {/* Slash Actions Popover */}
                {showSlashMenu && (
                  <div className="absolute bottom-full left-0 mb-2 w-80 rounded-xl border border-[#a59cb0] bg-[#d6d1dc] shadow-xl p-1.5 z-30 space-y-0.5">
                    <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#3d3745]">
                      Slash Actions
                    </div>
                    {(agentRole === "builder" ? BUILDER_SLASH_ACTIONS : DASHBOARD_SLASH_ACTIONS).map((item) => (
                      <button
                        key={item.cmd}
                        type="button"
                        onClick={() => {
                          setPrompt(item.cmd);
                          setShowSlashMenu(false);
                          textareaRef.current?.focus();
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
                    {(agentRole === "builder" ? BUILDER_MENTION_TARGETS : DASHBOARD_MENTION_TARGETS).map((m) => (
                      <button
                        key={m.token}
                        type="button"
                        onClick={() => {
                          setPrompt((p) => p.replace(/@$/, "") + m.token);
                          setShowMentionMenu(false);
                          textareaRef.current?.focus();
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#bbb4c4] text-xs text-[#000000] cursor-pointer"
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Antigravity Queued Messages Card (Image 5) */}
                {queue.filter((q) => q.status === "waiting").length > 0 && (
                  <div className="mb-2 rounded-2xl border border-neutral-200/90 bg-white/95 backdrop-blur-md shadow-xs overflow-hidden transition-all">
                    {/* Header */}
                    <div className="flex items-center justify-between px-3.5 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-neutral-900">Queued Messages</span>
                        <span className="w-4 h-4 rounded-full bg-neutral-100 border border-neutral-200 flex items-center justify-center text-[10px] font-mono font-medium text-neutral-600">
                          {queue.filter((q) => q.status === "waiting").length}
                        </span>
                        <span className="text-xs text-neutral-400">Sends after agent finishes working</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setIsQueuePaused((p) => !p)}
                          className="text-[11px] font-medium text-neutral-500 hover:text-neutral-900 cursor-pointer"
                        >
                          {isQueuePaused ? "Resume" : "Pause"}
                        </button>
                        <span className="text-neutral-200">·</span>
                        <button
                          type="button"
                          onClick={handleClearAllQueue}
                          className="text-[11px] text-red-600 hover:underline cursor-pointer"
                        >
                          Clear
                        </button>
                        <span className="text-neutral-200">·</span>
                        <button
                          type="button"
                          onClick={() => setQueuedMessagesCollapsed((c) => !c)}
                          className="p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                        >
                          {queuedMessagesCollapsed ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Queued Message Rows */}
                    {!queuedMessagesCollapsed && (
                      <div className="divide-y divide-neutral-100 border-t border-neutral-100 px-3 py-1 text-xs">
                        {queue
                          .filter((q) => q.status === "waiting")
                          .map((qItem) => (
                            <div
                              key={qItem.id}
                              className="flex items-center justify-between gap-3 py-2 text-neutral-800"
                            >
                              {/* Left: Thumbnail Previews + Text */}
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                {qItem.attachments && qItem.attachments.length > 0 && (
                                  <div className="flex items-center gap-1 shrink-0">
                                    {qItem.attachments.slice(0, 2).map((att) => (
                                      <div
                                        key={att.id}
                                        className="w-7 h-7 rounded border border-neutral-200 bg-neutral-50 overflow-hidden flex items-center justify-center text-[10px]"
                                      >
                                        {(att.url || att.dataUrl) && att.mimeType.startsWith("image/") ? (
                                          <img
                                            src={att.url || att.dataUrl}
                                            alt={att.name}
                                            className="w-full h-full object-cover"
                                          />
                                        ) : (
                                          <span className="text-neutral-400">📄</span>
                                        )}
                                      </div>
                                    ))}
                                    {qItem.attachments.length > 2 && (
                                      <span className="px-1 py-0.5 rounded border border-neutral-200 text-[10px] font-mono text-neutral-500 bg-neutral-50">
                                        +{qItem.attachments.length - 2}
                                      </span>
                                    )}
                                  </div>
                                )}
                                <span className="truncate text-xs text-neutral-800">{qItem.prompt}</span>
                              </div>

                              {/* Right Actions: Run Now (ArrowRight), Edit (Edit2), Delete (Trash2) */}
                              <div className="flex items-center gap-2 text-neutral-400 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleRunQueueNow(qItem)}
                                  title="Run now immediately"
                                  className="hover:text-neutral-900 cursor-pointer p-1 rounded"
                                >
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPrompt(qItem.prompt);
                                    void handleDeleteQueueItem(qItem.id);
                                    textareaRef.current?.focus();
                                  }}
                                  title="Edit message"
                                  className="hover:text-neutral-900 cursor-pointer p-1 rounded"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteQueueItem(qItem.id)}
                                  title="Delete from queue"
                                  className="hover:text-red-600 cursor-pointer p-1 rounded"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Antigravity Real-Time Live Voice Card (Image 1) */}
                {isLiveVoiceActive && (
                  <div className="mb-2 rounded-2xl border border-neutral-200/90 bg-white/95 backdrop-blur-md shadow-xs overflow-hidden transition-all">
                    {/* Top Header Bar */}
                    <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-100">
                      <div className="flex items-center gap-2">
                        {/* Animated Three Blue Dots */}
                        <div className="flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse"></span>
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" style={{ animationDelay: "150ms" }}></span>
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" style={{ animationDelay: "300ms" }}></span>
                        </div>
                        <span className="text-xs font-medium text-neutral-900">Axes Agent</span>
                        <span className="font-mono text-xs text-neutral-500">
                          {formatLiveTimer(liveVoiceSeconds)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {/* Mic Toggle Button */}
                        <button
                          type="button"
                          onClick={() => setIsLiveMuted((m) => !m)}
                          title={isLiveMuted ? "Unmute microphone" : "Mute microphone"}
                          className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                            isLiveMuted ? "bg-red-50 text-red-600 border border-red-200" : "bg-neutral-100 hover:bg-neutral-200 text-neutral-700"
                          }`}
                        >
                          {isLiveMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                        </button>

                        {/* Speaker Toggle Button */}
                        <button
                          type="button"
                          onClick={() => setIsLiveSpeakerMuted((m) => !m)}
                          title={isLiveSpeakerMuted ? "Unmute speaker" : "Mute speaker"}
                          className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                            isLiveSpeakerMuted ? "bg-red-50 text-red-600 border border-red-200" : "bg-neutral-100 hover:bg-neutral-200 text-neutral-700"
                          }`}
                        >
                          {isLiveSpeakerMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                        </button>

                        {/* Sparkles Model Pill / Dropdown */}
                        <div className="h-7 px-2 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center gap-1 text-[11px] text-neutral-600 cursor-pointer select-none">
                          <Sparkles className="w-3 h-3 text-neutral-500" />
                          <ChevronDown className="w-3 h-3 text-neutral-400" />
                        </div>

                        {/* Collapse / Expand Chevron */}
                        <button
                          type="button"
                          onClick={() => setLiveVoiceMinimized((v) => !v)}
                          title={liveVoiceMinimized ? "Expand live voice panel" : "Collapse live voice panel"}
                          className="w-7 h-7 rounded-full hover:bg-neutral-100 flex items-center justify-center text-neutral-400 hover:text-neutral-700 cursor-pointer"
                        >
                          {liveVoiceMinimized ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>

                        {/* Red End Button */}
                        <button
                          type="button"
                          onClick={handleStopLiveVoice}
                          title="End live voice conversation"
                          className="h-7 px-3 rounded-full bg-[#b3261e] hover:bg-[#9a2019] text-white text-xs font-medium flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>End</span>
                        </button>
                      </div>
                    </div>

                    {/* Live Voice Card Body */}
                    {!liveVoiceMinimized && (
                      <div className="px-5 py-5 min-h-[140px] flex flex-col justify-start text-sm text-neutral-600 select-text">
                        {/* Voice Wave Animation - strictly animates only when live chat is listening properly */}
                        <div className="w-full flex items-center justify-center py-2 mb-2">
                          <div className="w-full max-w-[280px] h-12 flex items-center justify-center">
                            <ControlledLottie
                              animationPath="/animations/voice-wave.json"
                              isPlaying={liveVoiceStatus === "listening" && !isLiveMuted}
                              loop={true}
                              className="w-full h-full"
                            />
                          </div>
                        </div>

                        {liveVoiceDetail ? (
                          <p className="whitespace-pre-wrap leading-relaxed text-center">{liveVoiceDetail}</p>
                        ) : liveVoiceStatus === "connecting" ? (
                          <p className="text-neutral-400 text-center">Connecting to real-time voice channel...</p>
                        ) : liveVoiceStatus === "speaking" ? (
                          <p className="text-neutral-800 font-medium text-center">Axes Agent is speaking...</p>
                        ) : liveVoiceStatus === "executing" ? (
                          <p className="text-neutral-800 text-center">Executing store action...</p>
                        ) : (
                          <p className="text-neutral-600 text-center">Listening. Ask anything.</p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Top Context Breadcrumb (Image 2) */}
                <div className="flex items-center gap-2 text-xs text-neutral-600 mb-1.5 px-1 select-none">
                  <div className="inline-flex items-center gap-1 text-neutral-600 hover:text-neutral-900 cursor-pointer">
                    <Folder className="w-3.5 h-3.5 text-neutral-500" />
                    <span className="font-normal">{storeName}</span>
                    <ChevronDown className="w-3 h-3 text-neutral-400" />
                  </div>
                  <div className="inline-flex items-center gap-1 text-neutral-600 hover:text-neutral-900 cursor-pointer">
                    <GitBranch className="w-3.5 h-3.5 text-neutral-500" />
                    <span className="font-normal">{builderContext?.pageSlug ? builderContext.pageSlug : "main"}</span>
                    <ChevronDown className="w-3 h-3 text-neutral-400" />
                  </div>
                  {builderContext?.selectedElement && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-neutral-100 text-[10px] text-neutral-600">
                      <MousePointerClick className="w-3 h-3" />
                      <span>&lt;{builderContext.selectedElement.tagName}&gt;</span>
                    </span>
                  )}
                </div>

                {/* Antigravity Composer Card (Image 2 & Image 5) */}
                <div className="rounded-2xl border border-neutral-200/90 bg-white/95 p-3 shadow-xs focus-within:border-neutral-300 focus-within:shadow-md transition-all">
                  {/* Attachments if any */}
                  {attachments.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pb-2">
                      {attachments.map((att) => (
                        <span
                          key={att.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-neutral-100 border border-neutral-200 text-xs text-neutral-700"
                        >
                          <Paperclip className="w-3 h-3 text-neutral-500" />
                          <span className="max-w-[120px] truncate">{att.name}</span>
                          <button
                            type="button"
                            onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                            className="text-neutral-400 hover:text-red-600 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Textarea */}
                  <textarea
                    ref={textareaRef}
                    rows={isBuilderSidebar ? 2 : 2}
                    value={prompt}
                    onPaste={handlePaste}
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
                    placeholder={
                      agentRole === "builder"
                        ? "Ask Builder Agent to customize 3D sections, layouts, buttons, or pages..."
                        : "Ask Dashboard Agent to manage orders, catalog, stock, coupons, or customers..."
                    }
                    className="w-full resize-none bg-transparent text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none leading-relaxed min-h-[44px]"
                  />

                  {/* Bottom Toolbar inside Composer (Image 2 & Image 5) */}
                  <div className="flex items-center justify-between pt-2 border-t border-neutral-100/60">
                    {/* Left: Plus button + Model/Reasoning Selector */}
                    <div className="flex items-center gap-2">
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
                        title="Add attachment"
                        className="w-6 h-6 rounded-md hover:bg-neutral-100 text-neutral-600 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                      </button>

                      {/* Model & Reasoning selector */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => {
                            setModelMenuOpen((o) => !o);
                            setModeMenuOpen(false);
                          }}
                          className="inline-flex items-center gap-1 text-xs text-neutral-600 hover:text-neutral-900 cursor-pointer select-none py-0.5"
                        >
                          <span>{currentModelLabel}</span>
                          <span className="capitalize">{reasoningLevel}</span>
                          <ChevronUp className="w-3 h-3 text-neutral-400" />
                        </button>

                        {/* Model Popover */}
                        {modelMenuOpen && (
                          <div className="absolute bottom-full left-0 mb-2 w-72 rounded-xl border border-neutral-200 bg-white shadow-xl p-2 z-40 space-y-2">
                            <div>
                              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                                Reasoning Power
                              </div>
                              <div className="grid grid-cols-3 gap-1">
                                {(["low", "medium", "high"] as const).map((lvl) => (
                                  <button
                                    key={lvl}
                                    type="button"
                                    onClick={() => setReasoningLevel(lvl)}
                                    className={`h-7 rounded-md text-[11px] font-medium capitalize cursor-pointer transition-colors ${
                                      reasoningLevel === lvl
                                        ? "bg-neutral-900 text-white"
                                        : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                                    }`}
                                  >
                                    {lvl}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="border-t border-neutral-100 pt-1.5 max-h-56 overflow-y-auto space-y-1">
                              <div className="px-2 py-0.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                                <span>Model</span>
                                {settings.hasKeyConfigured && (
                                  <button
                                    type="button"
                                    onClick={handleRefreshModels}
                                    disabled={refreshingModels}
                                    className="text-[10px] text-neutral-600 hover:underline inline-flex items-center gap-1 cursor-pointer normal-case"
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
                                    className="w-full h-7 rounded-md border border-neutral-200 px-2 text-xs font-mono text-neutral-900"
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
                                        ? "bg-neutral-100 font-medium text-neutral-900"
                                        : "text-neutral-700 hover:bg-neutral-50"
                                    }`}
                                  >
                                    <span className="truncate">{m.label}</span>
                                    <span className="text-[10px] uppercase text-neutral-400 ml-2 shrink-0">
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

                    {/* Right Toolbar: Turbo pill + Dictation mic + Black Live Voice button + (if isWorking) Red Stop Button */}
                    <div className="flex items-center gap-2">
                      {/* Turbo Mode Pill Button */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => {
                            setModeMenuOpen((o) => !o);
                            setModelMenuOpen(false);
                          }}
                          className="h-7 px-2.5 rounded-full border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-xs text-neutral-700 inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-neutral-600" />
                          <span className="font-normal">{MODE_META[mode].short}</span>
                          <ChevronUp className="w-3 h-3 text-neutral-400" />
                        </button>

                        {modeMenuOpen && (
                          <div className="absolute bottom-full right-0 mb-2 w-64 rounded-xl border border-neutral-200 bg-white shadow-xl p-1.5 z-40 space-y-0.5">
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
                                    ? "bg-neutral-100 text-neutral-900 font-medium"
                                    : "hover:bg-neutral-50 text-neutral-700"
                                }`}
                              >
                                <div className="text-xs">{MODE_META[mKey].label}</div>
                                <div className="text-[10px] text-neutral-400 mt-0.5">{MODE_META[mKey].desc}</div>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Dictation Mic Button (speech-to-text) */}
                      <button
                        type="button"
                        onClick={toggleDictation}
                        title={isDictating ? "Stop recording speech-to-text" : "Voice dictation into composer"}
                        className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                          isDictating
                            ? "bg-red-600 text-white animate-pulse"
                            : "hover:bg-neutral-100 text-neutral-600"
                        }`}
                      >
                        <Mic className="w-4 h-4" />
                      </button>

                      {/* Antigravity Black Circle Real-Time Live Voice Button (Image 2 & Image 5) */}
                      <button
                        type="button"
                        onClick={toggleLiveVoice}
                        title={isLiveVoiceActive ? "End live voice session" : "Start Real-Time hands-free Live Voice"}
                        className={`w-8 h-8 rounded-full bg-black hover:bg-neutral-800 text-white flex items-center justify-center cursor-pointer transition-transform hover:scale-105 shadow-xs ${
                          isLiveVoiceActive ? "ring-2 ring-blue-500 ring-offset-2" : ""
                        }`}
                      >
                        {/* Antigravity Soundwave + Sparkle icon */}
                        <div className="flex items-center gap-0.5 text-white">
                          <span className="w-0.5 h-2 bg-white rounded-full"></span>
                          <span className="w-0.5 h-3.5 bg-white rounded-full"></span>
                          <span className="w-0.5 h-2 bg-white rounded-full"></span>
                          <Sparkles className="w-2.5 h-2.5 ml-0.5 fill-current" />
                        </div>
                      </button>

                      {/* If Agent is Working: Red Stop Button (Image 5) */}
                      {isWorking && (
                        <button
                          type="button"
                          onClick={handleStopGenerating}
                          title="Stop task execution"
                          className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 border border-neutral-200 flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <span className="w-3.5 h-3.5 rounded-xs bg-[#b3261e]"></span>
                        </button>
                      )}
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
