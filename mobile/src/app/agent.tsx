import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import * as Clipboard from "expo-clipboard";
import { File } from "expo-file-system";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import {
  ArrowLeft,
  ArrowUp,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  FileText,
  History,
  Image as ImageIcon,
  Mic,
  Paperclip,
  Plus,
  RotateCcw,
  ShieldAlert,
  Square,
  Terminal,
  X,
} from "lucide-react-native";
import { mobileApi, queryClient, queryKeys } from "@/api/client";
import { useAuthStore } from "@/context/AuthStoreContext";
import { colors, radii, spacing, typography } from "@/design/tokens";
import { AlertBanner, DividerRow } from "@/design/components";

interface StagedAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: "image" | "file";
  previewUri?: string;
  dataUrl?: string;
  textPreview?: string;
}

interface AgentStep {
  id: string;
  label: string;
  detail: string;
  toolName: string;
  status: "done" | "error";
  durationMs?: number;
}

interface PendingApprovalMeta {
  approvalId: string;
  runId: string;
  riskTier: number;
  title: string;
  description: string;
  decided?: "APPROVED" | "REJECTED";
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  attachments?: StagedAttachment[];
  steps?: AgentStep[];
  pendingApproval?: PendingApprovalMeta | null;
  undoSnapshotId?: string;
  rolledBack?: boolean;
  metricsLabel?: string;
  stopped?: boolean;
  error?: boolean;
  promptForRetry?: string;
}

type AgentModeOption = "auto" | "plan" | "build" | "ask";

const MODE_LABELS: Record<AgentModeOption, string> = {
  auto: "Auto",
  plan: "Planning",
  build: "Execute",
  ask: "Ask",
};

const MODEL_OPTIONS = [
  { providerId: "google", modelId: "gemini-3-flash-preview", label: "Gemini 3 Flash" },
  { providerId: "groq", modelId: "llama-3.3-70b-versatile", label: "Llama 3.3 70B" },
] as const;

const STARTER_PROMPTS = [
  {
    title: "Daily Operations Brief",
    prompt: "Summarize today's pending orders, revenue, and any low-stock products.",
  },
  {
    title: "Catalog & Pricing",
    prompt: "Review my active products and suggest top sellers to promote.",
  },
  {
    title: "Launch Promotion",
    prompt: "Create a 10% off coupon code WELCOME10 for orders over 2000.",
  },
  {
    title: "Customer Insights",
    prompt: "Check recent customer orders and abandoned checkouts we can follow up on.",
  },
];

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function FormattedMessageBody({ text }: { text: string }) {
  const lines = useMemo(() => String(text || "").split("\n"), [text]);

  return (
    <View style={{ gap: 5 }}>
      {lines.map((rawLine, idx) => {
        const line = rawLine.trimEnd();
        if (!line.trim()) {
          return <View key={idx} style={{ height: 4 }} />;
        }
        if (line.startsWith("### ") || line.startsWith("## ") || line.startsWith("# ")) {
          const heading = line.replace(/^#{1,3}\s+/, "").replace(/\*\*/g, "");
          return (
            <Text key={idx} style={styles.mdHeading}>
              {heading}
            </Text>
          );
        }
        if (/^[-*•]\s+/.test(line.trim())) {
          const content = line.trim().replace(/^[-*•]\s+/, "");
          return (
            <View key={idx} style={styles.mdBulletRow}>
              <Text style={styles.mdBulletDot}>•</Text>
              <Text style={styles.mdBody}>{renderInlineBold(content)}</Text>
            </View>
          );
        }
        if (/^\d+\.\s+/.test(line.trim())) {
          const match = line.trim().match(/^(\d+\.)\s+(.*)$/);
          return (
            <View key={idx} style={styles.mdBulletRow}>
              <Text style={styles.mdNumber}>{match?.[1]}</Text>
              <Text style={styles.mdBody}>{renderInlineBold(match?.[2] || "")}</Text>
            </View>
          );
        }
        return (
          <Text key={idx} style={styles.mdBody}>
            {renderInlineBold(line)}
          </Text>
        );
      })}
    </View>
  );
}

function renderInlineBold(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <Text key={i} style={{ fontFamily: typography.fontSansSemiBold, color: colors.textPrimary }}>
          {part.slice(2, -2)}
        </Text>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <Text key={i} style={styles.inlineCode}>
          {part.slice(1, -1)}
        </Text>
      );
    }
    return part;
  });
}

export default function AxesAgentScreen() {
  const router = useRouter();
  const { activeStoreId, merchantData, isOffline } = useAuthStore();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const abortRef = useRef<AbortController | null>(null);
  const pulseAnim = useRef(new Animated.Value(0.35)).current;

  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<StagedAttachment[]>([]);
  const [mode, setMode] = useState<AgentModeOption>("auto");
  const [modelIdx, setModelIdx] = useState(0);

  const [isSending, setIsSending] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);

  const [expandedSteps, setExpandedSteps] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [attachSheetOpen, setAttachSheetOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const listQuery = useQuery({
    queryKey: queryKeys.agent(activeStoreId, "list"),
    queryFn: ({ signal }) => mobileApi.getAgentList(signal),
    enabled: Boolean(activeStoreId),
  });

  const convQuery = useQuery({
    queryKey: queryKeys.agent(activeStoreId, conversationId),
    queryFn: ({ signal }) => mobileApi.getAgentConversation(conversationId!, signal),
    enabled: Boolean(activeStoreId && conversationId),
  });

  useEffect(() => {
    const msgs = convQuery.data?.conversation?.messages;
    if (Array.isArray(msgs)) {
      setMessages(
        msgs.map((m: any) => ({
          id: m.id,
          role: m.role === "user" ? "user" : "assistant",
          content: String(m.content || ""),
          attachments: Array.isArray(m.attachments)
            ? m.attachments.map((a: any, idx: number) => ({
                id: a.id || `att-${idx}`,
                name: a.name || "Attachment",
                mimeType: a.mimeType || "application/octet-stream",
                size: Number(a.size || 0),
                kind: String(a.mimeType || "").startsWith("image/") ? "image" : "file",
              }))
            : undefined,
          steps: Array.isArray(m.steps)
            ? m.steps.map((s: any) => ({
                id: s.id,
                label: s.label || s.toolName || "Action",
                detail: s.detail || "",
                toolName: s.toolName || s.label || "Action",
                status: s.status === "error" ? "error" : "done",
                durationMs: s.durationMs,
              }))
            : undefined,
        }))
      );
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 80);
    }
  }, [convQuery.data?.conversation]);

  useEffect(() => {
    if (!isSending) {
      setElapsedSec(0);
      return;
    }
    const timer = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0.35, duration: 650, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => {
      clearInterval(timer);
      loop.stop();
    };
  }, [isSending, pulseAnim]);

  useEffect(() => {
    if (!isRecording) {
      setRecordSec(0);
      return;
    }
    const timer = setInterval(() => setRecordSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [isRecording]);

  const activeModel = MODEL_OPTIONS[modelIdx] || MODEL_OPTIONS[0];

  const handlePickImage = async (fromCamera: boolean) => {
    setAttachSheetOpen(false);
    try {
      const perm = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setErrorMsg(`Permission required to access ${fromCamera ? "camera" : "photo library"}.`);
        return;
      }

      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ["images"],
            quality: 0.75,
            base64: true,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            quality: 0.75,
            base64: true,
            allowsMultipleSelection: true,
            selectionLimit: 4,
          });

      if (result.canceled || !result.assets?.length) return;

      const added: StagedAttachment[] = result.assets.slice(0, 4).map((asset, i) => {
        const mime = asset.mimeType || "image/jpeg";
        const dataUrl = asset.base64 ? `data:${mime};base64,${asset.base64}` : undefined;
        return {
          id: `img-${Date.now()}-${i}`,
          name: asset.fileName || `image-${Date.now().toString().slice(-4)}.jpg`,
          mimeType: mime,
          size: asset.fileSize || (asset.base64 ? Math.round((asset.base64.length * 3) / 4) : 0),
          kind: "image",
          previewUri: asset.uri,
          dataUrl,
        };
      });
      setAttachments((prev) => [...prev, ...added].slice(0, 6));
    } catch (err: any) {
      setErrorMsg(err?.message || "Could not attach image.");
    }
  };

  const handlePickDocument = async () => {
    setAttachSheetOpen(false);
    try {
      const res = await DocumentPicker.getDocumentAsync({
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.length) return;

      const staged: StagedAttachment[] = [];
      for (const asset of res.assets.slice(0, 4)) {
        const mime = asset.mimeType || "application/octet-stream";
        const isImage = mime.startsWith("image/");
        const fileObj = new File(asset.uri);

        if (isImage) {
          const b64 = await fileObj.base64();
          staged.push({
            id: `doc-${Date.now()}-${staged.length}`,
            name: asset.name,
            mimeType: mime,
            size: asset.size || 0,
            kind: "image",
            previewUri: asset.uri,
            dataUrl: `data:${mime};base64,${b64}`,
          });
        } else {
          let textPreview: string | undefined;
          let dataUrl: string | undefined;
          const isTextLike =
            mime.startsWith("text/") ||
            /\.(txt|csv|json|md|xml|yaml|yml|tsv|log)$/i.test(asset.name);
          if (isTextLike) {
            const rawText = await fileObj.text();
            textPreview = rawText.slice(0, 8000);
          } else {
            const b64 = await fileObj.base64();
            if (b64.length < 4_000_000) {
              dataUrl = `data:${mime};base64,${b64}`;
            }
          }
          staged.push({
            id: `doc-${Date.now()}-${staged.length}`,
            name: asset.name,
            mimeType: mime,
            size: asset.size || 0,
            kind: "file",
            textPreview,
            dataUrl,
          });
        }
      }
      setAttachments((prev) => [...prev, ...staged].slice(0, 6));
    } catch (err: any) {
      setErrorMsg(err?.message || "Could not attach file.");
    }
  };

  const startVoiceRecording = async () => {
    setErrorMsg(null);
    try {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) {
        setErrorMsg("Microphone permission is required for voice commands.");
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setIsRecording(true);
    } catch (err: any) {
      setErrorMsg(err?.message || "Could not start voice recording.");
    }
  };

  const stopVoiceRecording = async (discard = false) => {
    try {
      await recorder.stop();
      setIsRecording(false);
      await setAudioModeAsync({ allowsRecording: false });
      const uri = recorder.uri;
      if (discard || !uri) return;

      setIsTranscribing(true);
      const audioFile = new File(uri);
      const b64 = await audioFile.base64();
      const { text } = await mobileApi.transcribeAgentVoice({
        audioBase64: b64,
        mimeType: "audio/m4a",
      });

      if (text?.trim()) {
        setInput((prev) => (prev.trim() ? `${prev.trim()} ${text.trim()}` : text.trim()));
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Voice transcription failed.");
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleStopGeneration = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsSending(false);
    setMessages((prev) => [
      ...prev,
      {
        id: `stopped-${Date.now()}`,
        role: "assistant",
        content: "Response stopped.",
        stopped: true,
      },
    ]);
  };

  const dispatchMessage = async (overrideText?: string, overrideAttachments?: StagedAttachment[]) => {
    const text = (overrideText !== undefined ? overrideText : input).trim();
    const usedAttachments = overrideAttachments !== undefined ? overrideAttachments : attachments;

    if ((!text && usedAttachments.length === 0) || isSending) return;

    setErrorMsg(null);
    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      role: "user",
      content: text || `Attached ${usedAttachments.length} file(s)`,
      attachments: usedAttachments.length > 0 ? usedAttachments : undefined,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (overrideText === undefined) {
      setInput("");
      setAttachments([]);
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setIsSending(true);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);

    try {
      const res = await mobileApi.sendAgentMessage(
        {
          conversationId,
          message: text,
          providerId: activeModel.providerId,
          modelId: activeModel.modelId,
          mode,
          reasoningLevel: mode === "plan" ? "high" : "medium",
          attachments: usedAttachments.map((a) => ({
            id: a.id,
            name: a.name,
            mimeType: a.mimeType,
            size: a.size,
            dataUrl: a.dataUrl,
            textPreview: a.textPreview,
          })),
        },
        controller.signal
      );

      if (controller.signal.aborted) return;

      setConversationId(res.conversationId);
      const asstId = `asst-${Date.now()}`;
      const undoCard = (res.uiCards || []).find((c) => Boolean(c.undoSnapshotId));
      const metricsLabel =
        res.metrics && typeof res.metrics.inputTokens === "number"
          ? `${res.metrics.modelId || activeModel.modelId} · ${res.metrics.inputTokens} in / ${res.metrics.outputTokens || 0} out`
          : undefined;
      setMessages((prev) => [
        ...prev,
        {
          id: asstId,
          role: "assistant",
          content: res.reply,
          pendingApproval: res.pendingApproval || null,
          undoSnapshotId: undoCard?.undoSnapshotId,
          metricsLabel,
          steps:
            res.steps && res.steps.length > 0
              ? res.steps
              : (res.toolHistory || []).map((t) => ({
                  id: t.id,
                  label: t.toolName,
                  detail: t.message,
                  toolName: t.toolName,
                  status: t.success ? ("done" as const) : ("error" as const),
                })),
          promptForRetry: text,
        },
      ]);
      queryClient.invalidateQueries({ queryKey: queryKeys.agent(activeStoreId, "list") });
    } catch (err: any) {
      if (err?.name === "AbortError" || controller.signal.aborted) {
        return;
      }
      setErrorMsg(err?.message || "Agent failed to respond.");
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: err?.message || "Could not complete this request.",
          error: true,
          promptForRetry: text,
        },
      ]);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsSending(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    await Clipboard.setStringAsync(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1500);
  };

  const cycleMode = () => {
    const order: AgentModeOption[] = ["auto", "plan", "build", "ask"];
    setMode(order[(order.indexOf(mode) + 1) % order.length]);
  };

  const canSend = Boolean(input.trim() || attachments.length > 0) && !isTranscribing;

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      {/* Antigravity Top Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.headerBtn} hitSlop={8}>
          <ArrowLeft size={18} color={colors.textPrimary} />
        </Pressable>
        <View style={styles.headerCenter}>
          <View style={styles.headerTitleRow}>
            <Terminal size={14} color={colors.textPrimary} />
            <Text style={styles.headerTitle}>Axes Agent</Text>
          </View>
          <Text style={styles.headerSub} numberOfLines={1}>
            {merchantData?.context.storeName || "Store"} · {activeModel.label}
          </Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => {
              if (isSending) handleStopGeneration();
              setConversationId(undefined);
              setMessages([]);
              setAttachments([]);
              setErrorMsg(null);
            }}
            style={styles.headerBtn}
            accessibilityLabel="New chat"
          >
            <Plus size={18} color={colors.textPrimary} />
          </Pressable>
          <Pressable
            onPress={() => setHistoryOpen(true)}
            style={styles.headerBtn}
            accessibilityLabel="Chat history"
          >
            <History size={17} color={colors.textPrimary} />
          </Pressable>
        </View>
      </View>

      {isOffline ? (
        <View style={styles.offlineBar}>
          <Text style={styles.offlineText}>Offline — reconnect to message Axes Agent</Text>
        </View>
      ) : null}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={styles.thread}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {errorMsg ? <AlertBanner tone="critical" title="Agent notice" message={errorMsg} /> : null}

          {messages.length === 0 ? (
            <View style={styles.emptyWrap}>
              <View style={styles.emptyOrb}>
                <Terminal size={22} color={colors.textOnPrimary} />
              </View>
              <Text style={styles.emptyTitle}>What would you like to work on?</Text>
              <Text style={styles.emptySub}>
                Attach product photos or CSVs, speak a voice command, or pick an action below.
              </Text>

              <View style={styles.starterGrid}>
                {STARTER_PROMPTS.map((item) => (
                  <Pressable
                    key={item.title}
                    onPress={() => dispatchMessage(item.prompt, [])}
                    style={({ pressed }) => [styles.starterCard, pressed && styles.pressed]}
                  >
                    <Text style={styles.starterTitle}>{item.title}</Text>
                    <Text style={styles.starterDesc} numberOfLines={2}>
                      {item.prompt}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : (
            messages.map((msg) => {
              if (msg.role === "user") {
                return (
                  <View key={msg.id} style={styles.userTurn}>
                    {msg.attachments && msg.attachments.length > 0 ? (
                      <View style={styles.msgAttachRow}>
                        {msg.attachments.map((att) =>
                          att.kind === "image" && att.previewUri ? (
                            <Image key={att.id} source={{ uri: att.previewUri }} style={styles.msgThumb} />
                          ) : (
                            <View key={att.id} style={styles.msgFileBadge}>
                              <FileText size={12} color={colors.textPrimary} />
                              <Text style={styles.msgFileName} numberOfLines={1}>
                                {att.name}
                              </Text>
                            </View>
                          )
                        )}
                      </View>
                    ) : null}
                    <View style={styles.userCard}>
                      <Text style={styles.userText}>{msg.content}</Text>
                    </View>
                  </View>
                );
              }

              const stepsOpen = Boolean(expandedSteps[msg.id]);
              const stepCount = msg.steps?.length || 0;

              return (
                <View key={msg.id} style={styles.asstTurn}>
                  {stepCount > 0 ? (
                    <Pressable
                      onPress={() =>
                        setExpandedSteps((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))
                      }
                      style={styles.stepsToggle}
                    >
                      <View style={styles.stepsToggleLeft}>
                        <View
                          style={[
                            styles.stepDot,
                            {
                              backgroundColor: msg.steps!.every((s) => s.status === "done")
                                ? colors.statusSuccessText
                                : colors.statusWarningText,
                            },
                          ]}
                        />
                        <Text style={styles.stepsToggleText}>
                          Thought & executed {stepCount} {stepCount === 1 ? "action" : "actions"}
                        </Text>
                      </View>
                      {stepsOpen ? (
                        <ChevronDown size={15} color={colors.textSecondary} />
                      ) : (
                        <ChevronRight size={15} color={colors.textSecondary} />
                      )}
                    </Pressable>
                  ) : null}

                  {stepsOpen && msg.steps ? (
                    <View style={styles.stepsTimeline}>
                      {msg.steps.map((step) => (
                        <View key={step.id} style={styles.stepRow}>
                          <View
                            style={[
                              styles.stepStatusIcon,
                              {
                                backgroundColor:
                                  step.status === "done"
                                    ? colors.statusSuccessBg
                                    : colors.statusCriticalBg,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.stepStatusChar,
                                {
                                  color:
                                    step.status === "done"
                                      ? colors.statusSuccessText
                                      : colors.statusCriticalText,
                                },
                              ]}
                            >
                              {step.status === "done" ? "✓" : "!"}
                            </Text>
                          </View>
                          <View style={styles.flex}>
                            <Text style={styles.stepName}>
                              {step.label}
                              {step.durationMs ? ` · ${(step.durationMs / 1000).toFixed(1)}s` : ""}
                            </Text>
                            {step.detail ? (
                              <Text style={styles.stepDetail} numberOfLines={3}>
                                {step.detail}
                              </Text>
                            ) : null}
                          </View>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  {msg.stopped ? (
                    <Text style={styles.stoppedLabel}>{msg.content}</Text>
                  ) : msg.error ? (
                    <AlertBanner tone="critical" title="Could not complete" message={msg.content} />
                  ) : (
                    <FormattedMessageBody text={msg.content} />
                  )}

                  {msg.pendingApproval ? (
                    <View style={styles.hitlCard}>
                      <View style={styles.hitlHeader}>
                        <ShieldAlert size={14} color={colors.textPrimary} />
                        <Text style={styles.hitlTitle} numberOfLines={1}>
                          Tier {msg.pendingApproval.riskTier} · {msg.pendingApproval.title}
                        </Text>
                      </View>
                      {msg.pendingApproval.description ? (
                        <Text style={styles.hitlDesc}>{msg.pendingApproval.description}</Text>
                      ) : null}
                      {!msg.pendingApproval.decided ? (
                        <View style={styles.hitlActions}>
                          <Pressable
                            onPress={async () => {
                              const app = msg.pendingApproval!;
                              try {
                                await mobileApi.rejectAgentAction({
                                  runId: app.runId,
                                  approvalId: app.approvalId,
                                });
                                setMessages((prev) =>
                                  prev.map((m) =>
                                    m.id === msg.id && m.pendingApproval
                                      ? { ...m, pendingApproval: { ...m.pendingApproval, decided: "REJECTED" } }
                                      : m
                                  )
                                );
                              } catch (e: any) {
                                setErrorMsg(e?.message || "Reject failed.");
                              }
                            }}
                            style={styles.hitlRejectBtn}
                          >
                            <Text style={styles.hitlRejectText}>Reject</Text>
                          </Pressable>
                          <Pressable
                            onPress={async () => {
                              const app = msg.pendingApproval!;
                              try {
                                const res = await mobileApi.approveAgentAction({
                                  runId: app.runId,
                                  approvalId: app.approvalId,
                                });
                                setMessages((prev) => [
                                  ...prev.map((m) =>
                                    m.id === msg.id && m.pendingApproval
                                      ? {
                                          ...m,
                                          pendingApproval: {
                                            ...m.pendingApproval,
                                            decided: "APPROVED" as const,
                                          },
                                        }
                                      : m
                                  ),
                                  {
                                    id: `res-${Date.now()}`,
                                    role: "assistant" as const,
                                    content: res.finalText || "Approved and executed.",
                                    undoSnapshotId: res.undoAuditId,
                                  },
                                ]);
                              } catch (e: any) {
                                setErrorMsg(e?.message || "Approve failed.");
                              }
                            }}
                            style={styles.hitlApproveBtn}
                          >
                            <Text style={styles.hitlApproveText}>Approve</Text>
                          </Pressable>
                        </View>
                      ) : (
                        <Text style={styles.hitlDecidedText}>Status: {msg.pendingApproval.decided}</Text>
                      )}
                    </View>
                  ) : null}

                  {msg.metricsLabel ? (
                    <Text style={styles.metricsLabel}>{msg.metricsLabel}</Text>
                  ) : null}

                  {!msg.stopped ? (
                    <View style={styles.asstActions}>
                      {msg.undoSnapshotId ? (
                        <Pressable
                          disabled={msg.rolledBack}
                          onPress={async () => {
                            try {
                              await mobileApi.undoAgentAction(msg.undoSnapshotId!);
                              setMessages((prev) =>
                                prev.map((m) =>
                                  m.id === msg.id ? { ...m, rolledBack: true } : m
                                )
                              );
                            } catch (e: any) {
                              setErrorMsg(e?.message || "Undo failed.");
                            }
                          }}
                          style={styles.asstActionBtn}
                          hitSlop={6}
                        >
                          <RotateCcw size={13} color={colors.textPrimary} />
                          <Text style={styles.asstActionText}>
                            {msg.rolledBack ? "Restored" : "Undo"}
                          </Text>
                        </Pressable>
                      ) : null}
                      <Pressable
                        onPress={() => handleCopy(msg.id, msg.content)}
                        style={styles.asstActionBtn}
                        hitSlop={6}
                      >
                        {copiedId === msg.id ? (
                          <Check size={13} color={colors.statusSuccessText} />
                        ) : (
                          <Copy size={13} color={colors.textMuted} />
                        )}
                        <Text style={styles.asstActionText}>
                          {copiedId === msg.id ? "Copied" : "Copy"}
                        </Text>
                      </Pressable>
                      {msg.promptForRetry ? (
                        <Pressable
                          onPress={() => dispatchMessage(msg.promptForRetry, [])}
                          style={styles.asstActionBtn}
                          hitSlop={6}
                        >
                          <RotateCcw size={13} color={colors.textMuted} />
                          <Text style={styles.asstActionText}>Retry</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              );
            })
          )}

          {isSending ? (
            <View style={styles.workingRow}>
              <Animated.View style={[styles.workingDot, { opacity: pulseAnim }]} />
              <Text style={styles.workingText}>
                Thinking & executing store actions… ({formatDuration(elapsedSec)})
              </Text>
            </View>
          ) : null}
        </ScrollView>

        {/* Antigravity Floating Composer Card */}
        <View style={styles.composerOuter}>
          <View style={styles.composerCard}>
            {attachments.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.stagedRow}
              >
                {attachments.map((att) => (
                  <View key={att.id} style={styles.stagedChip}>
                    {att.kind === "image" && att.previewUri ? (
                      <Image source={{ uri: att.previewUri }} style={styles.stagedThumb} />
                    ) : (
                      <FileText size={14} color={colors.textPrimary} />
                    )}
                    <View style={{ maxWidth: 110 }}>
                      <Text style={styles.stagedName} numberOfLines={1}>
                        {att.name}
                      </Text>
                      <Text style={styles.stagedSize}>{formatBytes(att.size)}</Text>
                    </View>
                    <Pressable
                      onPress={() => setAttachments((p) => p.filter((x) => x.id !== att.id))}
                      hitSlop={6}
                    >
                      <X size={14} color={colors.textSecondary} />
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            ) : null}

            {isRecording ? (
              <View style={styles.recordingBanner}>
                <View style={styles.recLeft}>
                  <View style={styles.recDot} />
                  <Text style={styles.recText}>Listening… {formatDuration(recordSec)}</Text>
                </View>
                <View style={styles.recBtns}>
                  <Pressable onPress={() => stopVoiceRecording(true)} style={styles.recCancelBtn}>
                    <Text style={styles.recCancelText}>Cancel</Text>
                  </Pressable>
                  <Pressable onPress={() => stopVoiceRecording(false)} style={styles.recDoneBtn}>
                    <Text style={styles.recDoneText}>Transcribe</Text>
                  </Pressable>
                </View>
              </View>
            ) : isTranscribing ? (
              <View style={styles.recordingBanner}>
                <ActivityIndicator size="small" color={colors.textPrimary} />
                <Text style={styles.recText}>Transcribing voice command…</Text>
              </View>
            ) : null}

            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Ask anything, attach photos/files, or use voice…"
              placeholderTextColor={colors.textMuted}
              multiline
              style={styles.composerInput}
            />

            <View style={styles.composerToolbar}>
              <View style={styles.toolbarLeft}>
                <Pressable
                  onPress={() => setAttachSheetOpen(true)}
                  style={styles.toolIconBtn}
                  accessibilityLabel="Add attachment"
                >
                  <Plus size={17} color={colors.textPrimary} />
                </Pressable>
                <Pressable onPress={cycleMode} style={styles.pillBtn}>
                  <Text style={styles.pillText}>{MODE_LABELS[mode]}</Text>
                </Pressable>
                <Pressable
                  onPress={() => setModelIdx((i) => (i + 1) % MODEL_OPTIONS.length)}
                  style={styles.pillBtn}
                >
                  <Text style={styles.pillText} numberOfLines={1}>
                    {activeModel.providerId === "google" ? "Gemini 3 Flash" : "Llama 3.3"}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.toolbarRight}>
                <Pressable
                  onPress={() =>
                    isRecording ? stopVoiceRecording(false) : startVoiceRecording()
                  }
                  disabled={isTranscribing || isSending}
                  style={[
                    styles.micBtn,
                    isRecording && styles.micBtnActive,
                    (isTranscribing || isSending) && { opacity: 0.4 },
                  ]}
                  accessibilityLabel="Voice command"
                >
                  <Mic size={16} color={isRecording ? colors.textOnPrimary : colors.textPrimary} />
                </Pressable>

                {isSending ? (
                  <Pressable
                    onPress={handleStopGeneration}
                    style={styles.stopBtn}
                    accessibilityLabel="Stop response"
                  >
                    <Square size={14} color={colors.textOnPrimary} fill={colors.textOnPrimary} />
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={() => dispatchMessage()}
                    disabled={!canSend}
                    style={[styles.sendBtn, !canSend && styles.sendBtnDisabled]}
                    accessibilityLabel="Send message"
                  >
                    <ArrowUp size={17} color={colors.textOnPrimary} />
                  </Pressable>
                )}
              </View>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Attachment Picker Sheet */}
      <Modal
        visible={attachSheetOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAttachSheetOpen(false)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setAttachSheetOpen(false)}>
          <View style={styles.sheetCard}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>Add to prompt</Text>
              <Pressable onPress={() => setAttachSheetOpen(false)} hitSlop={8}>
                <X size={18} color={colors.textSecondary} />
              </Pressable>
            </View>
            <Pressable onPress={() => handlePickImage(false)} style={styles.sheetItem}>
              <ImageIcon size={18} color={colors.textPrimary} />
              <View>
                <Text style={styles.sheetItemTitle}>Photo Library</Text>
                <Text style={styles.sheetItemSub}>Attach product images or screenshots</Text>
              </View>
            </Pressable>
            <Pressable onPress={() => handlePickImage(true)} style={styles.sheetItem}>
              <Camera size={18} color={colors.textPrimary} />
              <View>
                <Text style={styles.sheetItemTitle}>Take Photo</Text>
                <Text style={styles.sheetItemSub}>Capture an item or receipt directly</Text>
              </View>
            </Pressable>
            <Pressable onPress={handlePickDocument} style={styles.sheetItem}>
              <Paperclip size={18} color={colors.textPrimary} />
              <View>
                <Text style={styles.sheetItemTitle}>Upload File</Text>
                <Text style={styles.sheetItemSub}>CSV, JSON, TXT, PDF, or product catalog</Text>
              </View>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* Conversation History Sheet */}
      <Modal
        visible={historyOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setHistoryOpen(false)}
      >
        <View style={styles.sheetBackdrop}>
          <View style={styles.historyCard}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>Conversations</Text>
              <Pressable onPress={() => setHistoryOpen(false)} hitSlop={8}>
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            <ScrollView>
              {(listQuery.data?.conversations || []).length === 0 ? (
                <Text style={styles.emptyHist}>No past conversations yet.</Text>
              ) : (
                (listQuery.data?.conversations || []).map((c) => (
                  <DividerRow
                    key={c.id}
                    title={c.title || "Store conversation"}
                    subtitle={c.updated_at ? new Date(c.updated_at).toLocaleDateString() : undefined}
                    onPress={() => {
                      setConversationId(c.id);
                      setHistoryOpen(false);
                    }}
                  />
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: colors.bgCanvas },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.bgSurface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderDefault,
    gap: spacing.sm,
  },
  headerBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    backgroundColor: colors.bgSubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: { flex: 1 },
  headerTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  headerTitle: {
    fontFamily: typography.fontSansSemiBold,
    fontSize: 15,
    color: colors.textPrimary,
  },
  headerSub: {
    fontFamily: typography.fontSansRegular,
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 1,
  },
  headerActions: { flexDirection: "row", gap: spacing.xs },
  offlineBar: {
    backgroundColor: colors.statusWarningBg,
    paddingVertical: 5,
    paddingHorizontal: spacing.lg,
  },
  offlineText: {
    fontFamily: typography.fontSansMedium,
    fontSize: 12,
    color: colors.statusWarningText,
    textAlign: "center",
  },
  thread: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  emptyWrap: {
    paddingTop: spacing.xl,
    alignItems: "center",
    gap: spacing.md,
  },
  emptyOrb: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: colors.actionPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    fontFamily: typography.fontSansSemiBold,
    fontSize: 18,
    color: colors.textPrimary,
    textAlign: "center",
  },
  emptySub: {
    fontFamily: typography.fontSansRegular,
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 19,
    maxWidth: 300,
  },
  starterGrid: { width: "100%", gap: spacing.sm, marginTop: spacing.sm },
  starterCard: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: 3,
  },
  starterTitle: {
    fontFamily: typography.fontSansSemiBold,
    fontSize: 13,
    color: colors.textPrimary,
  },
  starterDesc: {
    fontFamily: typography.fontSansRegular,
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  pressed: { opacity: 0.7 },
  userTurn: { alignSelf: "flex-end", maxWidth: "88%", gap: 6 },
  userCard: {
    backgroundColor: colors.actionPrimary,
    borderRadius: 14,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  userText: {
    fontFamily: typography.fontSansRegular,
    fontSize: 14,
    color: colors.textOnPrimary,
    lineHeight: 20,
  },
  msgAttachRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 6 },
  msgThumb: {
    width: 64,
    height: 64,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderDefault,
  },
  msgFileBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.md,
    paddingHorizontal: 8,
    paddingVertical: 5,
    maxWidth: 180,
  },
  msgFileName: {
    fontFamily: typography.fontSansMedium,
    fontSize: 11,
    color: colors.textPrimary,
  },
  asstTurn: {
    width: "100%",
    gap: spacing.sm,
    paddingBottom: spacing.xs,
  },
  stepsToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  stepsToggleLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepDot: { width: 7, height: 7, borderRadius: 4 },
  stepsToggleText: {
    fontFamily: typography.fontSansMedium,
    fontSize: 12,
    color: colors.textSecondary,
  },
  stepsTimeline: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  stepRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  stepStatusIcon: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  stepStatusChar: { fontSize: 11, fontFamily: typography.fontSansBold },
  stepName: {
    fontFamily: typography.fontSansSemiBold,
    fontSize: 12,
    color: colors.textPrimary,
  },
  stepDetail: {
    fontFamily: typography.fontSansRegular,
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 1,
  },
  mdHeading: {
    fontFamily: typography.fontSansSemiBold,
    fontSize: 15,
    color: colors.textPrimary,
    marginTop: 4,
  },
  mdBody: {
    flex: 1,
    fontFamily: typography.fontSansRegular,
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 21,
  },
  mdBulletRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingLeft: 2 },
  mdBulletDot: {
    fontFamily: typography.fontSansBold,
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 21,
  },
  mdNumber: {
    fontFamily: typography.fontMonoMedium,
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 21,
  },
  inlineCode: {
    fontFamily: typography.fontMonoMedium,
    fontSize: 12,
    backgroundColor: colors.bgSurfaceActive,
    color: colors.textPrimary,
  },
  stoppedLabel: {
    fontFamily: typography.fontMonoRegular,
    fontSize: 12,
    color: colors.textMuted,
    fontStyle: "italic",
  },
  asstActions: { flexDirection: "row", gap: spacing.md, marginTop: 2 },
  asstActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 3,
  },
  asstActionText: {
    fontFamily: typography.fontSansMedium,
    fontSize: 11,
    color: colors.textMuted,
  },
  workingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 6,
  },
  workingDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.actionPrimary,
  },
  workingText: {
    fontFamily: typography.fontSansMedium,
    fontSize: 13,
    color: colors.textSecondary,
  },
  composerOuter: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    backgroundColor: colors.bgCanvas,
  },
  composerCard: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: 16,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    gap: spacing.xs,
  },
  stagedRow: { gap: spacing.xs, paddingBottom: 4 },
  stagedChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: colors.bgSubtle,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.md,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  stagedThumb: { width: 28, height: 28, borderRadius: 4 },
  stagedName: {
    fontFamily: typography.fontSansMedium,
    fontSize: 11,
    color: colors.textPrimary,
  },
  stagedSize: {
    fontFamily: typography.fontMonoRegular,
    fontSize: 10,
    color: colors.textMuted,
  },
  recordingBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.bgSubtle,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 7,
    gap: spacing.sm,
  },
  recLeft: { flexDirection: "row", alignItems: "center", gap: 7 },
  recDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.actionDestructive },
  recText: {
    fontFamily: typography.fontSansMedium,
    fontSize: 12,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  recBtns: { flexDirection: "row", gap: 6 },
  recCancelBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.sm,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderDefault,
  },
  recCancelText: { fontFamily: typography.fontSansMedium, fontSize: 11, color: colors.textSecondary },
  recDoneBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.sm,
    backgroundColor: colors.actionPrimary,
  },
  recDoneText: { fontFamily: typography.fontSansMedium, fontSize: 11, color: colors.textOnPrimary },
  composerInput: {
    minHeight: 40,
    maxHeight: 120,
    fontFamily: typography.fontSansRegular,
    fontSize: 14,
    color: colors.textPrimary,
    paddingVertical: 4,
  },
  composerToolbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 2,
  },
  toolbarLeft: { flexDirection: "row", alignItems: "center", gap: 6 },
  toolbarRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  toolIconBtn: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    backgroundColor: colors.bgSubtle,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    alignItems: "center",
    justifyContent: "center",
  },
  pillBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.bgSubtle,
    borderWidth: 1,
    borderColor: colors.borderDefault,
  },
  pillText: {
    fontFamily: typography.fontSansMedium,
    fontSize: 11,
    color: colors.textSecondary,
  },
  micBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    backgroundColor: colors.bgSubtle,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    alignItems: "center",
    justifyContent: "center",
  },
  micBtnActive: {
    backgroundColor: colors.actionDestructive,
    borderColor: colors.actionDestructive,
  },
  sendBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    backgroundColor: colors.actionPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: { opacity: 0.35 },
  stopBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    backgroundColor: colors.actionPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  sheetCard: {
    backgroundColor: colors.bgSurface,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingBottom: spacing.xl,
  },
  historyCard: {
    backgroundColor: colors.bgSurface,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    maxHeight: "72%",
    paddingBottom: spacing.xl,
  },
  sheetHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderDefault,
  },
  sheetTitle: { fontFamily: typography.fontSansSemiBold, fontSize: 16, color: colors.textPrimary },
  sheetItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubdued,
  },
  sheetItemTitle: {
    fontFamily: typography.fontSansSemiBold,
    fontSize: 14,
    color: colors.textPrimary,
  },
  sheetItemSub: {
    fontFamily: typography.fontSansRegular,
    fontSize: 12,
    color: colors.textSecondary,
  },
  emptyHist: { padding: spacing.lg, fontFamily: typography.fontSansRegular, color: colors.textSecondary },
  hitlCard: {
    marginTop: 8,
    padding: 12,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    backgroundColor: colors.bgSubtle,
    gap: 6,
  },
  hitlHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  hitlTitle: { fontFamily: typography.fontSansSemiBold, fontSize: 13, color: colors.textPrimary, flex: 1 },
  hitlDesc: { fontFamily: typography.fontSansRegular, fontSize: 12, color: colors.textSecondary },
  hitlActions: { flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 4 },
  hitlRejectBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    backgroundColor: colors.bgSurface,
  },
  hitlRejectText: { fontFamily: typography.fontSansMedium, fontSize: 12, color: colors.textSecondary },
  hitlApproveBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.sm,
    backgroundColor: colors.actionPrimary,
  },
  hitlApproveText: { fontFamily: typography.fontSansMedium, fontSize: 12, color: colors.textOnPrimary },
  hitlDecidedText: { fontFamily: typography.fontSansMedium, fontSize: 11, color: colors.textMuted },
  metricsLabel: { fontFamily: typography.fontSansRegular, fontSize: 11, color: colors.textMuted, marginTop: 4 },
});
