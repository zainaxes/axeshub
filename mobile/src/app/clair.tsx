import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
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
import * as ImagePicker from "expo-image-picker";
import { File, Paths } from "expo-file-system";
import { createAudioPlayer } from "expo-audio";
import {
  ArrowLeft,
  ArrowUp,
  ImagePlus,
  RotateCcw,
  Terminal,
  Volume2,
  VolumeX,
  X,
} from "lucide-react-native";
import { mobileApi } from "@/api/client";
import { useAuthStore } from "@/context/AuthStoreContext";
import { colors, radii, spacing, typography } from "@/design/tokens";

interface ChatMessage {
  id: string;
  role: "user" | "clair";
  text: string;
  imageUri?: string;
  runId?: string;
  approvalId?: string;
  decided?: "APPROVED" | "REJECTED";
}

export default function ClairMobileScreen() {
  const router = useRouter();
  const { session } = useAuthStore();
  const isOwner =
    session?.user?.email?.toLowerCase() === "info.zainaxes@gmail.com";

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "clair",
      text: "Axes Founder Executive Console active. Run /briefing, /cod-sweep, /store-audit, or ask any cross-store operation.",
    },
  ]);
  const [input, setInput] = useState("");
  const [interactionId, setInteractionId] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>("image/jpeg");
  const [imageUri, setImageUri] = useState<string | null>(null);

  const scrollRef = useRef<any>(null);
  const playerRef = useRef<ReturnType<typeof createAudioPlayer> | null>(null);

  if (!isOwner) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.deniedWrap}>
          <Text style={styles.deniedTitle}>Founder Console</Text>
          <Text style={styles.deniedSub}>
            Executive access is locked exclusively to verified Founder accounts.
          </Text>
          <Pressable style={styles.backBtn} onPress={() => router.back()}>
            <Text style={styles.backBtnText}>Go Back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  async function speakText(text: string) {
    try {
      const clean = text.length > 500 ? text.slice(0, 500) + "..." : text;
      const res = await mobileApi.clairTts(clean);
      if (!res.audioBase64) return;

      const file = new File(Paths.cache, `clair-tts-${Date.now()}.wav`);
      file.create({ overwrite: true });
      file.write(res.audioBase64, { encoding: "base64" });

      if (playerRef.current) {
        try {
          playerRef.current.remove();
        } catch {}
      }
      const player = createAudioPlayer(file.uri);
      playerRef.current = player;
      player.play();
    } catch {
      // Silent fallback if audio playback fails
    }
  }

  async function pickImage() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      base64: true,
      quality: 0.75,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    setImageUri(asset.uri);
    setImageMimeType(asset.mimeType || "image/jpeg");
    setImageBase64(asset.base64 || null);
  }

  async function handleSend(overrideText?: string) {
    if (loading) return;
    const raw = overrideText ?? input;
    if (!raw.trim() && !imageBase64) return;

    const userText =
      raw.trim() || (imageBase64 ? "Analyze this uploaded visual." : "");
    setMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        role: "user",
        text: userText,
        imageUri: imageUri || undefined,
      },
    ]);

    const imgB64 = imageBase64;
    const imgMime = imageMimeType;
    if (overrideText === undefined) setInput("");
    setImageBase64(null);
    setImageUri(null);
    setLoading(true);

    try {
      const res = await mobileApi.clairChat({
        message: userText,
        previousInteractionId: interactionId,
        imageBase64: imgB64 || undefined,
        imageMimeType: imgB64 ? imgMime : undefined,
      });

      if (res.interactionId || res.runId) {
        setInteractionId(res.runId || res.interactionId);
      }
      const reply = res.reply || "(Executed silently.)";
      setMessages((prev) => [
        ...prev,
        {
          id: `c-${Date.now()}`,
          role: "clair",
          text: reply,
          runId: res.runId || res.interactionId,
          approvalId: res.approvalId,
        },
      ]);
      if (autoSpeak && reply) {
        void speakText(reply);
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "clair",
          text: `Error: ${err?.message || "Execution failed"}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <ArrowLeft size={20} color={colors.textPrimary} />
          </Pressable>
          <View style={styles.headerTitleWrap}>
            <View style={styles.avatar}>
              <Terminal size={16} color={colors.textOnPrimary} />
            </View>
            <View>
              <Text style={styles.headerTitle}>Founder Console</Text>
              <Text style={styles.headerSub}>Executive Twin · Sovereign Vault</Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => {
                setInteractionId(undefined);
                setMessages([
                  {
                    id: `w-${Date.now()}`,
                    role: "clair",
                    text: "New executive session ready.",
                  },
                ]);
              }}
              hitSlop={8}
            >
              <RotateCcw size={18} color={colors.textSecondary} />
            </Pressable>
            <Pressable onPress={() => setAutoSpeak((v) => !v)} hitSlop={8}>
              {autoSpeak ? (
                <Volume2 size={18} color={colors.textPrimary} />
              ) : (
                <VolumeX size={18} color={colors.textMuted} />
              )}
            </Pressable>
          </View>
        </View>

        <View style={styles.quickStrip}>
          {["/briefing", "/cod-sweep", "/errors"].map((cmd) => (
            <Pressable
              key={cmd}
              onPress={() => void handleSend(cmd)}
              style={styles.quickChip}
            >
              <Text style={styles.quickChipText}>{cmd}</Text>
            </Pressable>
          ))}
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          onContentSizeChange={() =>
            scrollRef.current?.scrollToEnd({ animated: true })
          }
        >
          {messages.map((m) => (
            <View
              key={m.id}
              style={[
                styles.msgRow,
                m.role === "user" ? styles.msgRowUser : styles.msgRowClair,
              ]}
            >
              <View
                style={[
                  styles.bubble,
                  m.role === "user" ? styles.bubbleUser : styles.bubbleClair,
                ]}
              >
                {m.imageUri ? (
                  <Image
                    source={{ uri: m.imageUri }}
                    style={styles.msgImage}
                    resizeMode="cover"
                  />
                ) : null}
                <Text
                  style={[
                    styles.msgText,
                    m.role === "user" ? styles.msgTextUser : styles.msgTextClair,
                  ]}
                >
                  {m.text}
                </Text>

                {m.approvalId && m.runId && !m.decided ? (
                  <View style={styles.approvalBar}>
                    <Pressable
                      onPress={async () => {
                        await mobileApi.rejectAgentAction({
                          runId: m.runId!,
                          approvalId: m.approvalId!,
                        });
                        setMessages((prev) =>
                          prev.map((x) =>
                            x.id === m.id ? { ...x, decided: "REJECTED" } : x
                          )
                        );
                      }}
                      style={styles.rejectChip}
                    >
                      <Text style={styles.rejectChipText}>Reject</Text>
                    </Pressable>
                    <Pressable
                      onPress={async () => {
                        const res = await mobileApi.approveAgentAction({
                          runId: m.runId!,
                          approvalId: m.approvalId!,
                        });
                        setMessages((prev) => [
                          ...prev.map((x) =>
                            x.id === m.id ? { ...x, decided: "APPROVED" as const } : x
                          ),
                          {
                            id: `ap-${Date.now()}`,
                            role: "clair" as const,
                            text: res.finalText || "Executed approved action.",
                          },
                        ]);
                      }}
                      style={styles.approveChip}
                    >
                      <Text style={styles.approveChipText}>Approve</Text>
                    </Pressable>
                  </View>
                ) : null}

                {m.role === "clair" && m.id !== "welcome" ? (
                  <Pressable
                    onPress={() => void speakText(m.text)}
                    style={styles.speakChip}
                  >
                    <Volume2 size={12} color={colors.textSecondary} />
                    <Text style={styles.speakChipText}>Speak</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ))}
          {loading ? (
            <View style={[styles.msgRow, styles.msgRowClair]}>
              <View style={[styles.bubble, styles.bubbleClair, styles.loadingRow]}>
                <ActivityIndicator size="small" color={colors.textPrimary} />
                <Text style={styles.loadingText}>Executing...</Text>
              </View>
            </View>
          ) : null}
        </ScrollView>

        {imageUri ? (
          <View style={styles.previewStrip}>
            <Image source={{ uri: imageUri }} style={styles.previewThumb} />
            <Text style={styles.previewLabel}>Image attached</Text>
            <Pressable
              onPress={() => {
                setImageUri(null);
                setImageBase64(null);
              }}
            >
              <X size={18} color={colors.textSecondary} />
            </Pressable>
          </View>
        ) : null}

        <View style={styles.inputBar}>
          <Pressable onPress={pickImage} style={styles.iconBtn}>
            <ImagePlus size={20} color={colors.textSecondary} />
          </Pressable>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Command Founder Console or type /..."
            placeholderTextColor={colors.textMuted}
            style={styles.textInput}
            multiline
          />
          <Pressable
            onPress={() => void handleSend()}
            disabled={loading || (!input.trim() && !imageBase64)}
            style={[
              styles.sendBtn,
              (loading || (!input.trim() && !imageBase64)) && styles.sendDisabled,
            ]}
          >
            <ArrowUp size={18} color={colors.textOnPrimary} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: colors.bgSurface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderDefault,
    backgroundColor: colors.bgSubtle,
  },
  headerTitleWrap: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: colors.actionPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontFamily: typography.fontSansSemiBold,
    color: colors.textPrimary,
    fontSize: 15,
  },
  headerSub: {
    fontFamily: typography.fontSansRegular,
    color: colors.textSecondary,
    fontSize: 11,
  },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 14 },
  quickStrip: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubdued,
    backgroundColor: colors.bgSurface,
  },
  quickChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    backgroundColor: colors.bgSubtle,
  },
  quickChipText: {
    fontFamily: typography.fontSansMedium,
    fontSize: 11,
    color: colors.textPrimary,
  },
  scrollContent: { padding: spacing.md, gap: 12, paddingBottom: 24 },
  msgRow: { flexDirection: "row" },
  msgRowUser: { justifyContent: "flex-end" },
  msgRowClair: { justifyContent: "flex-start" },
  bubble: {
    maxWidth: "85%",
    borderRadius: radii.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleUser: { backgroundColor: colors.actionPrimary },
  bubbleClair: {
    backgroundColor: colors.bgSubtle,
    borderWidth: 1,
    borderColor: colors.borderDefault,
  },
  msgImage: { width: 200, height: 150, borderRadius: 8, marginBottom: 8 },
  msgText: { fontFamily: typography.fontSansRegular, fontSize: 14, lineHeight: 20 },
  msgTextUser: { color: colors.textOnPrimary },
  msgTextClair: { color: colors.textPrimary },
  approvalBar: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
    marginTop: 8,
  },
  rejectChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    backgroundColor: colors.bgSurface,
  },
  rejectChipText: { fontSize: 12, color: colors.textSecondary },
  approveChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.sm,
    backgroundColor: colors.actionPrimary,
  },
  approveChipText: { fontSize: 12, color: colors.textOnPrimary, fontWeight: "600" },
  speakChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 6,
  },
  speakChipText: { color: colors.textSecondary, fontSize: 11 },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  loadingText: { color: colors.textSecondary, fontSize: 13 },
  previewStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: colors.borderDefault,
    backgroundColor: colors.bgSubtle,
  },
  previewThumb: { width: 40, height: 40, borderRadius: 6 },
  previewLabel: { flex: 1, color: colors.textSecondary, fontSize: 12 },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    padding: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderDefault,
    backgroundColor: colors.bgSurface,
  },
  iconBtn: { padding: 10 },
  textInput: {
    flex: 1,
    maxHeight: 100,
    backgroundColor: colors.bgSubtle,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: colors.textPrimary,
    fontSize: 14,
  },
  sendBtn: {
    backgroundColor: colors.actionPrimary,
    width: 38,
    height: 38,
    borderRadius: radii.md,
    alignItems: "center",
    justifyContent: "center",
  },
  sendDisabled: { opacity: 0.35 },
  deniedWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 10,
  },
  deniedTitle: { color: colors.textPrimary, fontSize: 18, fontWeight: "700" },
  deniedSub: { color: colors.textSecondary, textAlign: "center" },
  backBtn: {
    marginTop: 12,
    backgroundColor: colors.actionPrimary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: radii.md,
  },
  backBtnText: { color: colors.textOnPrimary, fontWeight: "600" },
});
