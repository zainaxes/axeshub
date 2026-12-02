"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import type {
  AgentRoleMode,
  ExecutionMode,
  ModelTier,
  ProviderId,
  RunMetrics,
  TypedStreamEvent,
} from "@/lib/agent/types";
import type {
  AgentMessageItem,
  AgentSurfaceMode,
  AgentThreadSummary,
  CanvasArtifact,
  PageContextEntry,
  UiAttachmentItem,
  UiCardEnvelope,
  UiMentionItem,
  VaultCredentialItem,
} from "./client-types";

export interface AgentProviderProps {
  storeId: string;
  storeName: string;
  storeSlug: string;
  userEmail: string;
  isSuperAdmin?: boolean;
  isManagingStore?: boolean;
  children: React.ReactNode;
}

interface AgentContextValue {
  storeId: string;
  storeName: string;
  storeSlug: string;
  userEmail: string;
  roleMode: AgentRoleMode;
  serverRoleMode: AgentRoleMode;
  setRequestedRoleMode: (mode: AgentRoleMode) => void;
  currentRoute: string;
  surfaceMode: AgentSurfaceMode;
  setSurfaceMode: (m: AgentSurfaceMode) => void;
  openLauncher: () => void;
  openPanel: () => void;
  closeSurface: () => void;
  togglePanel: () => void;
  openWorkspace: () => void;
  threads: AgentThreadSummary[];
  activeThreadId: string | null;
  messages: AgentMessageItem[];
  isStreaming: boolean;
  activeRunId: string | null;
  executionMode: ExecutionMode;
  setExecutionMode: (m: ExecutionMode) => void;
  forceTier: ModelTier | null;
  setForceTier: (t: ModelTier | null) => void;
  providerId: ProviderId;
  setProviderId: (p: ProviderId) => void;
  modelId: string;
  setModelId: (m: string) => void;
  credentials: VaultCredentialItem[];
  platformFallbackAvailable: boolean;
  hasAnyKeyConfigured: boolean;
  refreshCredentials: () => Promise<void>;
  refreshThreads: () => Promise<void>;
  selectThread: (threadId: string) => Promise<void>;
  startNewThread: () => void;
  renameThread: (threadId: string, title: string) => Promise<void>;
  deleteThread: (threadId: string) => Promise<void>;
  sendMessage: (
    text: string,
    opts?: {
      mentions?: UiMentionItem[];
      attachments?: UiAttachmentItem[];
      steerIfRunning?: boolean;
    }
  ) => Promise<void>;
  stopStreaming: () => Promise<void>;
  approveAction: (params: {
    runId: string;
    approvalId: string;
    typedConfirmation?: string;
  }) => Promise<void>;
  rejectAction: (params: {
    runId: string;
    approvalId: string;
    reason?: string;
  }) => Promise<void>;
  undoAction: (auditId: string) => Promise<{ success: boolean; summary: string }>;
  exportThreadMarkdown: () => void;
  activeCanvas: CanvasArtifact | null;
  setActiveCanvas: (artifact: CanvasArtifact | null) => void;
  registerPageContext: (entry: PageContextEntry) => void;
  unregisterPageContext: (key: string) => void;
  draftRestoreText: string | null;
  clearDraftRestoreText: () => void;
}

const AgentContext = createContext<AgentContextValue | null>(null);

const PREFS_STORAGE_KEY = "axes_agent_ui_prefs_v2";
const LEGACY_BYOK_STORAGE_KEY = "axeshub_sidekick_byok_v1";

function cryptoUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `msg-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

async function consumeSseStream(
  res: Response,
  onEvent: (event: TypedStreamEvent) => void,
  signal?: AbortSignal
): Promise<{ endedCleanly: boolean; lastSeq: number }> {
  if (!res.body) {
    return { endedCleanly: false, lastSeq: 0 };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let lastSeq = 0;
  let sawTerminal = false;

  try {
    while (true) {
      if (signal?.aborted) break;
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const frames = buffer.split("\n\n");
      buffer = frames.pop() || "";

      for (const frame of frames) {
        if (!frame.trim()) continue;
        const lines = frame.split("\n");
        let dataLine = "";
        for (const line of lines) {
          if (line.startsWith("data:")) {
            dataLine += line.slice(5).trim();
          }
        }
        if (!dataLine) continue;
        try {
          const parsed = JSON.parse(dataLine) as TypedStreamEvent;
          if (typeof parsed.seq === "number" && parsed.seq > lastSeq) {
            lastSeq = parsed.seq;
          }
          if (
            parsed.type === "run.completed" ||
            parsed.type === "run.paused" ||
            parsed.type === "run.error"
          ) {
            sawTerminal = true;
          }
          onEvent(parsed);
        } catch {
          // ignore malformed frame chunk
        }
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // ignore
    }
  }

  return { endedCleanly: sawTerminal || Boolean(signal?.aborted), lastSeq };
}

export function AgentProvider({
  storeId,
  storeName,
  storeSlug,
  userEmail,
  isSuperAdmin = false,
  children,
}: AgentProviderProps) {
  const pathname = usePathname() || "/dashboard";
  const router = useRouter();

  const [surfaceMode, setSurfaceMode] = useState<AgentSurfaceMode>("closed");
  const [serverRoleMode, setServerRoleMode] = useState<AgentRoleMode>(
    isSuperAdmin ? "FOUNDER_OWNER" : "PUBLIC_MERCHANT"
  );
  const [requestedRoleMode, setRequestedRoleMode] = useState<AgentRoleMode>(
    isSuperAdmin ? "FOUNDER_OWNER" : "PUBLIC_MERCHANT"
  );
  const [threads, setThreads] = useState<AgentThreadSummary[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AgentMessageItem[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [executionMode, setExecutionMode] = useState<ExecutionMode>("auto");
  const [forceTier, setForceTier] = useState<ModelTier | null>(null);
  const [providerId, setProviderId] = useState<ProviderId>("google");
  const [modelId, setModelId] = useState<string>("gemini-3-flash-preview");
  const [credentials, setCredentials] = useState<VaultCredentialItem[]>([]);
  const [platformFallbackAvailable, setPlatformFallbackAvailable] = useState(false);
  const [activeCanvas, setActiveCanvas] = useState<CanvasArtifact | null>(null);
  const [draftRestoreText, setDraftRestoreText] = useState<string | null>(null);

  const pageContextsRef = useRef<Map<string, PageContextEntry>>(new Map());
  const abortControllerRef = useRef<AbortController | null>(null);

  const effectiveRoleMode: AgentRoleMode =
    serverRoleMode === "FOUNDER_OWNER" ? requestedRoleMode : "PUBLIC_MERCHANT";

  // Load non-secret UI prefs + scrub/migrate legacy localStorage BYOK key if any exists
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const rawPrefs = localStorage.getItem(PREFS_STORAGE_KEY);
        if (rawPrefs) {
          const parsed = JSON.parse(rawPrefs) as Partial<{
            executionMode: ExecutionMode;
            providerId: ProviderId;
            modelId: string;
          }>;
          if (parsed.executionMode) setExecutionMode(parsed.executionMode);
          if (parsed.providerId) setProviderId(parsed.providerId);
          if (parsed.modelId) setModelId(parsed.modelId);
        }

        const legacyRaw = localStorage.getItem(LEGACY_BYOK_STORAGE_KEY);
        if (legacyRaw) {
          const parsedLegacy = JSON.parse(legacyRaw) as {
            provider?: ProviderId;
            apiKey?: string;
            customBaseUrl?: string;
          };
          if (parsedLegacy?.apiKey && parsedLegacy.apiKey.trim().length >= 8) {
            void fetch("/api/agent/credentials", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                providerId: parsedLegacy.provider || "google",
                apiKey: parsedLegacy.apiKey.trim(),
                customBaseUrl: parsedLegacy.customBaseUrl || undefined,
              }),
            }).finally(() => {
              try {
                localStorage.removeItem(LEGACY_BYOK_STORAGE_KEY);
              } catch {
                // ignore
              }
            });
          } else {
            localStorage.removeItem(LEGACY_BYOK_STORAGE_KEY);
          }
        }
      } catch {
        // ignore storage errors
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({ executionMode, providerId, modelId })
      );
    } catch {
      // ignore
    }
  }, [executionMode, providerId, modelId]);

  const refreshCredentials = useCallback(async () => {
    try {
      const res = await fetch("/api/agent/credentials", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        credentials?: VaultCredentialItem[];
        platformFallbackAvailable?: boolean;
        roleMode?: AgentRoleMode;
      };
      if (Array.isArray(data.credentials)) setCredentials(data.credentials);
      if (typeof data.platformFallbackAvailable === "boolean") {
        setPlatformFallbackAvailable(data.platformFallbackAvailable);
      }
      if (data.roleMode) {
        setServerRoleMode(data.roleMode);
        if (data.roleMode !== "FOUNDER_OWNER") {
          setRequestedRoleMode(data.roleMode);
        }
      }
    } catch {
      // ignore offline
    }
  }, []);

  const refreshThreads = useCallback(async () => {
    try {
      const res = await fetch("/api/agent/threads?limit=30", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { ok?: boolean; threads?: AgentThreadSummary[] };
      if (Array.isArray(data.threads)) setThreads(data.threads);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void refreshCredentials();
      void refreshThreads();
    }, 0);
    return () => clearTimeout(timer);
  }, [refreshCredentials, refreshThreads]);

  // Global keyboard shortcuts (`Cmd/Ctrl + K` launcher, `Cmd/Ctrl + J` or `Cmd/Ctrl + .` panel)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      if (mod && key === "k") {
        e.preventDefault();
        setSurfaceMode((prev) => (prev === "launcher" ? "closed" : "launcher"));
      } else if (mod && (key === "j" || e.key === ".")) {
        e.preventDefault();
        if (pathname.startsWith("/dashboard/agent") || pathname.startsWith("/dashboard/clair")) {
          return;
        }
        setSurfaceMode((prev) => (prev === "panel" ? "closed" : "panel"));
      } else if (e.key === "Escape") {
        setSurfaceMode((prev) => (prev === "launcher" ? "closed" : prev));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pathname]);

  const registerPageContext = useCallback((entry: PageContextEntry) => {
    pageContextsRef.current.set(entry.key, entry);
  }, []);

  const unregisterPageContext = useCallback((key: string) => {
    pageContextsRef.current.delete(key);
  }, []);

  const selectThread = useCallback(async (threadId: string) => {
    try {
      const res = await fetch(`/api/agent/threads/${encodeURIComponent(threadId)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        messages?: Array<{
          id: string;
          role: "user" | "assistant" | "system";
          content: string;
          created_at: string;
          status?: AgentMessageItem["status"];
          steps?: AgentMessageItem["steps"];
          ui_cards?: UiCardEnvelope[];
          metrics?: RunMetrics;
          attachments?: UiAttachmentItem[];
        }>;
        latestRun?: { id: string; status: string } | null;
      };
      setActiveThreadId(threadId);
      setMessages(
        (data.messages || []).map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          createdAt: m.created_at,
          status: m.status || "done",
          steps: Array.isArray(m.steps) ? m.steps : [],
          cards: Array.isArray(m.ui_cards) ? m.ui_cards : [],
          metrics: m.metrics || undefined,
          attachments: Array.isArray(m.attachments) ? m.attachments : [],
          runId: data.latestRun?.id,
        }))
      );
    } catch {
      // ignore
    }
  }, []);

  const startNewThread = useCallback(() => {
    setActiveThreadId(null);
    setMessages([]);
    setActiveRunId(null);
    setActiveCanvas(null);
  }, []);

  const renameThread = useCallback(async (threadId: string, title: string) => {
    const res = await fetch(`/api/agent/threads/${encodeURIComponent(threadId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (res.ok) {
      setThreads((prev) => prev.map((t) => (t.id === threadId ? { ...t, title } : t)));
    }
  }, []);

  const deleteThread = useCallback(
    async (threadId: string) => {
      const res = await fetch(`/api/agent/threads/${encodeURIComponent(threadId)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setThreads((prev) => prev.filter((t) => t.id !== threadId));
        if (activeThreadId === threadId) {
          startNewThread();
        }
      }
    },
    [activeThreadId, startNewThread]
  );

  const applyStreamEvent = useCallback(
    (assistantMsgId: string, ev: TypedStreamEvent, resolvedRunRef: { runId: string | null }) => {
      if (ev.type === "run.started") {
        resolvedRunRef.runId = ev.runId;
        setActiveRunId(ev.runId);
        setActiveThreadId((prev) => prev || ev.threadId);
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantMsgId ? { ...m, runId: ev.runId } : m))
        );
        return;
      }

      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== assistantMsgId) return m;

          if (ev.type === "status.step") {
            const steps = [...(m.steps || [])];
            const idx = steps.findIndex((s) => s.id === ev.stepId);
            const nextStep = {
              id: ev.stepId,
              label: ev.label,
              state: ev.state,
              durationMs: ev.durationMs,
            };
            if (idx >= 0) steps[idx] = nextStep;
            else steps.push(nextStep);
            return { ...m, steps };
          }

          if (ev.type === "text.delta") {
            return { ...m, content: `${m.content}${ev.delta}` };
          }

          if (ev.type === "tool.result" && ev.uiComponentType) {
            const cards = [...(m.cards || [])];
            const idx = cards.findIndex((c) => c.callId === ev.callId);
            const nextCard: UiCardEnvelope = {
              callId: ev.callId,
              toolName: ev.toolName,
              uiComponentType: ev.uiComponentType,
              uiPayload: ev.uiPayload || {},
              undoSnapshotId: ev.undoSnapshotId,
              deepLink: ev.deepLink,
            };
            if (idx >= 0) cards[idx] = nextCard;
            else cards.push(nextCard);
            return { ...m, cards };
          }

          if (ev.type === "approval.required") {
            const cards = [...(m.cards || [])];
            cards.push({
              callId: ev.callId,
              toolName: ev.toolName,
              uiComponentType: "approval_card",
              approvalStatus: "PENDING",
              uiPayload: {
                approvalId: ev.approvalId,
                runId: ev.runId,
                riskTier: ev.riskTier,
                title: ev.title,
                description: ev.description,
                diff: ev.diff,
                expiresAt: ev.expiresAt,
              },
            });
            return { ...m, cards, status: "AWAITING_APPROVAL" };
          }

          if (ev.type === "run.metrics") {
            return { ...m, metrics: ev.metrics };
          }

          if (ev.type === "run.paused") {
            return {
              ...m,
              status: ev.reason === "AWAITING_APPROVAL" ? "AWAITING_APPROVAL" : "done",
            };
          }

          if (ev.type === "run.completed") {
            setActiveThreadId((prevId) => prevId || ev.threadId);
            return {
              ...m,
              content: m.content || ev.finalText,
              status: "done",
            };
          }

          if (ev.type === "run.error") {
            return {
              ...m,
              content: m.content
                ? `${m.content}\n\n${ev.message}`
                : ev.message,
              status: ev.code === "ABORTED" ? "cancelled" : "error",
            };
          }

          return m;
        })
      );
    },
    []
  );

  const stopStreaming = useCallback(async () => {
    const runId = activeRunId;
    abortControllerRef.current?.abort();
    setIsStreaming(false);
    if (runId) {
      await fetch(`/api/agent/runs/${encodeURIComponent(runId)}/cancel`, {
        method: "POST",
      }).catch(() => {});
    }
  }, [activeRunId]);

  const sendMessage = useCallback(
    async (
      rawText: string,
      opts?: {
        mentions?: UiMentionItem[];
        attachments?: UiAttachmentItem[];
        steerIfRunning?: boolean;
      }
    ) => {
      const text = rawText.trim();
      if (!text) return;

      if (isStreaming) {
        if (opts?.steerIfRunning) {
          await stopStreaming();
        } else {
          return;
        }
      }

      const userMsgId = cryptoUuid();
      const assistantMsgId = cryptoUuid();
      const now = new Date().toISOString();

      setMessages((prev) => [
        ...prev,
        {
          id: userMsgId,
          role: "user",
          content: text,
          createdAt: now,
          status: "done",
          attachments: opts?.attachments,
          mentions: opts?.mentions,
        },
        {
          id: assistantMsgId,
          role: "assistant",
          content: "",
          createdAt: now,
          status: "running",
          steps: [],
          cards: [],
        },
      ]);

      setIsStreaming(true);
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const runRef: { runId: string | null } = { runId: null };

      const extraPageContext: Record<string, unknown> = {};
      for (const [k, entry] of pageContextsRef.current.entries()) {
        extraPageContext[k] = { description: entry.description, value: entry.value };
      }

      try {
        const res = await fetch("/api/agent/runs", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "text/event-stream",
          },
          signal: controller.signal,
          body: JSON.stringify({
            threadId: activeThreadId || undefined,
            message: text,
            executionMode,
            providerId,
            modelId,
            forceTier: forceTier || undefined,
            currentRoute: pathname,
            requestedRoleMode: effectiveRoleMode,
            mentions: opts?.mentions?.map((m) => ({
              kind: m.kind,
              id: m.id,
              label: m.label,
            })),
            attachments: opts?.attachments?.map((a) => ({
              id: a.id,
              name: a.name,
              mimeType: a.mimeType,
              extractedText: a.extractedText,
            })),
            extraPageContext:
              Object.keys(extraPageContext).length > 0 ? extraPageContext : undefined,
            stream: true,
          }),
        });

        if (!res.ok) {
          const errJson = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errJson.error || `Request failed (${res.status})`);
        }

        const { endedCleanly, lastSeq } = await consumeSseStream(
          res,
          (ev) => applyStreamEvent(assistantMsgId, ev, runRef),
          controller.signal
        );

        // Automatic SSE reconnect replay if connection dropped prematurely
        if (!endedCleanly && runRef.runId && !controller.signal.aborted) {
          const replayRes = await fetch(
            `/api/agent/runs/${encodeURIComponent(runRef.runId)}/events?afterSeq=${lastSeq}`,
            {
              headers: {
                Accept: "text/event-stream",
                "Last-Event-ID": String(lastSeq),
              },
              signal: controller.signal,
            }
          );
          if (replayRes.ok) {
            await consumeSseStream(
              replayRes,
              (ev) => applyStreamEvent(assistantMsgId, ev, runRef),
              controller.signal
            );
          }
        }

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId && m.status === "running"
              ? { ...m, status: "done" }
              : m
          )
        );
        void refreshThreads();
      } catch (err) {
        if (controller.signal.aborted) {
          setDraftRestoreText(text);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId ? { ...m, status: "cancelled" } : m
            )
          );
        } else {
          const msg = err instanceof Error ? err.message : "Agent request failed.";
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? { ...m, content: msg, status: "error" }
                : m
            )
          );
        }
      } finally {
        setIsStreaming(false);
        setActiveRunId(null);
      }
    },
    [
      isStreaming,
      stopStreaming,
      activeThreadId,
      executionMode,
      providerId,
      modelId,
      forceTier,
      pathname,
      effectiveRoleMode,
      applyStreamEvent,
      refreshThreads,
    ]
  );

  const approveAction = useCallback(
    async (params: { runId: string; approvalId: string; typedConfirmation?: string }) => {
      const assistantMsgId = cryptoUuid();
      const now = new Date().toISOString();

      // Mark approval card optimistically as EXECUTED while streaming resume turn
      setMessages((prev) => [
        ...prev.map((m) => ({
          ...m,
          cards: (m.cards || []).map((c) =>
            c.uiComponentType === "approval_card" &&
            c.uiPayload?.approvalId === params.approvalId
              ? { ...c, approvalStatus: "APPROVED" as const }
              : c
          ),
        })),
        {
          id: assistantMsgId,
          role: "assistant",
          content: "",
          createdAt: now,
          status: "running",
          steps: [],
          cards: [],
          runId: params.runId,
        },
      ]);

      setIsStreaming(true);
      const runRef = { runId: params.runId };
      try {
        const res = await fetch(
          `/api/agent/runs/${encodeURIComponent(params.runId)}/approve`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "text/event-stream",
            },
            body: JSON.stringify({
              approvalId: params.approvalId,
              typedConfirmation: params.typedConfirmation,
              stream: true,
            }),
          }
        );

        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(err.error || "Approval failed.");
        }

        await consumeSseStream(res, (ev) => applyStreamEvent(assistantMsgId, ev, runRef));

        setMessages((prev) =>
          prev.map((m) => ({
            ...m,
            status: m.id === assistantMsgId && m.status === "running" ? "done" : m.status,
            cards: (m.cards || []).map((c) =>
              c.uiComponentType === "approval_card" &&
              c.uiPayload?.approvalId === params.approvalId
                ? { ...c, approvalStatus: "EXECUTED" as const }
                : c
            ),
          }))
        );
      } catch (err) {
        // Revert optimistic approval state so operator can retry if needed
        setMessages((prev) =>
          prev
            .filter((m) => m.id !== assistantMsgId)
            .map((m) => ({
              ...m,
              cards: (m.cards || []).map((c) =>
                c.uiComponentType === "approval_card" &&
                c.uiPayload?.approvalId === params.approvalId
                  ? { ...c, approvalStatus: "PENDING" as const }
                  : c
              ),
            }))
        );
        throw err;
      } finally {
        setIsStreaming(false);
        void refreshThreads();
      }
    },
    [applyStreamEvent, refreshThreads]
  );

  const rejectAction = useCallback(
    async (params: { runId: string; approvalId: string; reason?: string }) => {
      const res = await fetch(
        `/api/agent/runs/${encodeURIComponent(params.runId)}/reject`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            approvalId: params.approvalId,
            reason: params.reason,
          }),
        }
      );

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || "Reject failed.");
      }

      setMessages((prev) =>
        prev.map((m) => ({
          ...m,
          cards: (m.cards || []).map((c) =>
            c.uiComponentType === "approval_card" &&
            c.uiPayload?.approvalId === params.approvalId
              ? { ...c, approvalStatus: "REJECTED" as const }
              : c
          ),
        }))
      );
      void refreshThreads();
    },
    [refreshThreads]
  );

  const undoAction = useCallback(
    async (auditId: string): Promise<{ success: boolean; summary: string }> => {
      const res = await fetch(
        `/api/agent/audit/${encodeURIComponent(auditId)}/undo`,
        { method: "POST" }
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        success?: boolean;
        summary?: string;
        error?: string;
      };
      if (!res.ok || !data.success) {
        throw new Error(data.error || data.summary || "Rollback failed.");
      }

      setMessages((prev) =>
        prev.map((m) => ({
          ...m,
          cards: (m.cards || []).map((c) =>
            c.undoSnapshotId === auditId ? { ...c, rolledBack: true } : c
          ),
        }))
      );

      return { success: true, summary: data.summary || "Restored prior state." };
    },
    []
  );

  const exportThreadMarkdown = useCallback(() => {
    const lines: string[] = [
      `# Axes Agent Session — ${storeName}`,
      `Mode: ${effectiveRoleMode} · Exported: ${new Date().toISOString()}`,
      "",
    ];
    for (const msg of messages) {
      lines.push(`### ${msg.role === "user" ? "Operator" : "Axes Agent"}`);
      lines.push(msg.content || "_No text content_");
      lines.push("");
    }
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `axes-agent-${activeThreadId || "session"}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }, [messages, storeName, effectiveRoleMode, activeThreadId]);

  const openLauncher = useCallback(() => setSurfaceMode("launcher"), []);
  const openPanel = useCallback(() => setSurfaceMode("panel"), []);
  const closeSurface = useCallback(() => setSurfaceMode("closed"), []);
  const togglePanel = useCallback(
    () => setSurfaceMode((p) => (p === "panel" ? "closed" : "panel")),
    []
  );
  const openWorkspace = useCallback(() => {
    setSurfaceMode("closed");
    router.push("/dashboard/agent");
  }, [router]);

  const clearDraftRestoreText = useCallback(() => setDraftRestoreText(null), []);

  const hasAnyKeyConfigured = useMemo(
    () => credentials.some((c) => c.hasKeyConfigured) || platformFallbackAvailable,
    [credentials, platformFallbackAvailable]
  );

  const value = useMemo<AgentContextValue>(
    () => ({
      storeId,
      storeName,
      storeSlug,
      userEmail,
      roleMode: effectiveRoleMode,
      serverRoleMode,
      setRequestedRoleMode,
      currentRoute: pathname,
      surfaceMode,
      setSurfaceMode,
      openLauncher,
      openPanel,
      closeSurface,
      togglePanel,
      openWorkspace,
      threads,
      activeThreadId,
      messages,
      isStreaming,
      activeRunId,
      executionMode,
      setExecutionMode,
      forceTier,
      setForceTier,
      providerId,
      setProviderId,
      modelId,
      setModelId,
      credentials,
      platformFallbackAvailable,
      hasAnyKeyConfigured,
      refreshCredentials,
      refreshThreads,
      selectThread,
      startNewThread,
      renameThread,
      deleteThread,
      sendMessage,
      stopStreaming,
      approveAction,
      rejectAction,
      undoAction,
      exportThreadMarkdown,
      activeCanvas,
      setActiveCanvas,
      registerPageContext,
      unregisterPageContext,
      draftRestoreText,
      clearDraftRestoreText,
    }),
    [
      storeId,
      storeName,
      storeSlug,
      userEmail,
      effectiveRoleMode,
      serverRoleMode,
      pathname,
      surfaceMode,
      openLauncher,
      openPanel,
      closeSurface,
      togglePanel,
      openWorkspace,
      threads,
      activeThreadId,
      messages,
      isStreaming,
      activeRunId,
      executionMode,
      forceTier,
      providerId,
      modelId,
      credentials,
      platformFallbackAvailable,
      hasAnyKeyConfigured,
      refreshCredentials,
      refreshThreads,
      selectThread,
      startNewThread,
      renameThread,
      deleteThread,
      sendMessage,
      stopStreaming,
      approveAction,
      rejectAction,
      undoAction,
      exportThreadMarkdown,
      activeCanvas,
      registerPageContext,
      unregisterPageContext,
      draftRestoreText,
      clearDraftRestoreText,
    ]
  );

  return <AgentContext.Provider value={value}>{children}</AgentContext.Provider>;
}

export function useAgent(): AgentContextValue {
  const ctx = useContext(AgentContext);
  if (!ctx) {
    throw new Error("useAgent must be used inside <AgentProvider>");
  }
  return ctx;
}

export function useOptionalAgent(): AgentContextValue | null {
  return useContext(AgentContext);
}

/**
 * Registers live structured screen state into Axes Agent context cleanly.
 */
export function useAgentPageContext(key: string, description: string, value: unknown): void {
  const ctx = useOptionalAgent();
  const register = ctx?.registerPageContext;
  const unregister = ctx?.unregisterPageContext;
  const serialized = JSON.stringify(value ?? null);

  useEffect(() => {
    if (!register || !unregister) return;
    register({ key, description, value: JSON.parse(serialized) });
    return () => {
      unregister(key);
    };
  }, [register, unregister, key, description, serialized]);
}
