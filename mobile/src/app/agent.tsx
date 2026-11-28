import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { History, Plus, Send, Sparkles, X } from "lucide-react-native";
import { mobileApi, queryClient, queryKeys } from "@/api/client";
import { useAuthStore } from "@/context/AuthStoreContext";
import { colors, radii, spacing, typography } from "@/design/tokens";
import {
  AlertBanner,
  DividerRow,
  ScreenShell,
  SectionCard,
  StatusBadge,
} from "@/design/components";

interface LocalChatMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
  tools?: { id: string; toolName: string; success: boolean; message: string }[];
}

export default function AxesAgentScreen() {
  const router = useRouter();
  const { activeStoreId, merchantData, isOffline } = useAuthStore();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<LocalChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
          tools: Array.isArray(m.steps)
            ? m.steps.map((s: any) => ({
                id: s.id,
                toolName: s.label || s.toolName || "Action",
                success: s.status !== "error",
                message: s.detail || "",
              }))
            : undefined,
        }))
      );
    }
  }, [convQuery.data?.conversation]);

  const sendMutation = useMutation({
    mutationFn: (text: string) =>
      mobileApi.sendAgentMessage({
        conversationId,
        message: text,
      }),
    onSuccess: (res) => {
      setErrorMsg(null);
      setConversationId(res.conversationId);
      setMessages((prev) => [
        ...prev,
        {
          id: `asst-${Date.now()}`,
          role: "assistant",
          content: res.reply,
          tools: res.toolHistory,
        },
      ]);
      queryClient.invalidateQueries({ queryKey: queryKeys.agent(activeStoreId, "list") });
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    },
    onError: (err: Error) => {
      setErrorMsg(err.message);
    },
  });

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed || sendMutation.isPending) return;
    setErrorMsg(null);
    setMessages((prev) => [
      ...prev,
      { id: `usr-${Date.now()}`, role: "user", content: trimmed },
    ]);
    setInput("");
    sendMutation.mutate(trimmed);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  };

  const hasKey = listQuery.data?.hasApiKeyConfigured;

  return (
    <ScreenShell
      title="Axes Agent"
      subtitle={`${listQuery.data?.providerId || "AI"} · ${merchantData?.context.storeName || ""}`}
      onBack={() => router.back()}
      scrollable={false}
      isOffline={isOffline}
      rightSlot={
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => {
              setConversationId(undefined);
              setMessages([]);
              setErrorMsg(null);
            }}
            style={styles.iconPill}
            accessibilityLabel="New conversation"
          >
            <Plus size={16} color={colors.textPrimary} />
          </Pressable>
          <Pressable
            onPress={() => setHistoryOpen(true)}
            style={styles.iconPill}
            accessibilityLabel="History"
          >
            <History size={16} color={colors.textPrimary} />
          </Pressable>
        </View>
      }
      footer={
        <View style={styles.composerRow}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ask Axes Agent about orders, products, or analytics..."
            placeholderTextColor={colors.textMuted}
            multiline
            style={styles.composerInput}
          />
          <Pressable
            onPress={handleSend}
            disabled={!input.trim() || sendMutation.isPending}
            style={[
              styles.sendBtn,
              (!input.trim() || sendMutation.isPending) && { opacity: 0.45 },
            ]}
          >
            {sendMutation.isPending ? (
              <ActivityIndicator size="small" color={colors.textOnPrimary} />
            ) : (
              <Send size={16} color={colors.textOnPrimary} />
            )}
          </Pressable>
        </View>
      }
    >
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.thread}
        keyboardShouldPersistTaps="handled"
      >
        {hasKey === false ? (
          <AlertBanner
            tone="warning"
            title="AI provider key not configured"
            message="Configure your Gemini, OpenAI, Anthropic, or OpenRouter BYOK key in web Axes Agent settings to run store automations."
          />
        ) : null}

        {errorMsg ? <AlertBanner tone="critical" title="Agent notice" message={errorMsg} /> : null}

        {messages.length === 0 ? (
          <SectionCard title="Store operator assistant" subtitle="Connected to your real store database.">
            <View style={styles.promptGrid}>
              {[
                "Summarize today's pending orders and low-stock products",
                "Which products generated the highest revenue recently?",
                "Draft a coupon code WELCOME10 for 10% off",
              ].map((sample) => (
                <Pressable
                  key={sample}
                  onPress={() => setInput(sample)}
                  style={styles.suggestionChip}
                >
                  <Sparkles size={13} color={colors.textSecondary} />
                  <Text style={styles.suggestionText}>{sample}</Text>
                </Pressable>
              ))}
            </View>
          </SectionCard>
        ) : (
          messages.map((msg) => (
            <View
              key={msg.id}
              style={[styles.bubble, msg.role === "user" ? styles.userBubble : styles.asstBubble]}
            >
              <Text
                style={[
                  styles.msgText,
                  msg.role === "user" && { color: colors.textOnPrimary },
                ]}
              >
                {msg.content}
              </Text>
              {msg.tools && msg.tools.length > 0 ? (
                <View style={styles.toolsList}>
                  {msg.tools.map((t) => (
                    <View key={t.id} style={styles.toolBadgeRow}>
                      <StatusBadge label={t.toolName} tone={t.success ? "success" : "critical"} />
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          ))
        )}
      </ScrollView>

      <Modal visible={historyOpen} transparent animationType="slide" onRequestClose={() => setHistoryOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Conversations</Text>
              <Pressable onPress={() => setHistoryOpen(false)} hitSlop={8}>
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            {(listQuery.data?.conversations || []).length === 0 ? (
              <Text style={styles.emptyHist}>No past conversations yet.</Text>
            ) : (
              (listQuery.data?.conversations || []).map((c) => (
                <DividerRow
                  key={c.id}
                  title={c.title || "Store conversation"}
                  onPress={() => {
                    setConversationId(c.id);
                    setHistoryOpen(false);
                  }}
                />
              ))
            )}
          </View>
        </View>
      </Modal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  headerActions: { flexDirection: "row", gap: spacing.xs },
  iconPill: {
    width: 34,
    height: 34,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    backgroundColor: colors.bgSubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  thread: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  promptGrid: { gap: spacing.sm },
  suggestionChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.bgSubtle,
    borderWidth: 1,
    borderColor: colors.borderDefault,
  },
  suggestionText: {
    flex: 1,
    fontFamily: typography.fontSansRegular,
    fontSize: 13,
    color: colors.textPrimary,
  },
  bubble: {
    maxWidth: "88%",
    padding: spacing.md,
    borderRadius: radii.lg,
    gap: 8,
  },
  userBubble: {
    alignSelf: "flex-end",
    backgroundColor: colors.actionPrimary,
  },
  asstBubble: {
    alignSelf: "flex-start",
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderDefault,
  },
  msgText: {
    fontFamily: typography.fontSansRegular,
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 20,
  },
  toolsList: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  toolBadgeRow: { alignSelf: "flex-start" },
  composerRow: { flexDirection: "row", alignItems: "flex-end", gap: spacing.sm },
  composerInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 110,
    backgroundColor: colors.bgSubtle,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontFamily: typography.fontSansRegular,
    fontSize: 14,
    color: colors.textPrimary,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: radii.md,
    backgroundColor: colors.actionPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  modalCard: {
    backgroundColor: colors.bgSurface,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    maxHeight: "70%",
    paddingBottom: spacing.xl,
  },
  modalHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderDefault,
  },
  modalTitle: { fontFamily: typography.fontSansSemiBold, fontSize: 16, color: colors.textPrimary },
  emptyHist: { padding: spacing.lg, fontFamily: typography.fontSansRegular, color: colors.textSecondary },
});
