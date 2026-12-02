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
  ImagePlus,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react-native";
import { mobileApi } from "@/api/client";
import { useAuthStore } from "@/context/AuthStoreContext";
import { colors, radii, spacing } from "@/design/tokens";

interface ChatMessage {
  id: string;
  role: "user" | "clair";
  text: string;
  imageUri?: string;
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
      text: "Hey Zain — I'm Clair. Full access to your store, orders, products, and analytics. What are we doing today?",
    },
  ]);
  const [input, setInput] = useState("");
  const [interactionId, setInteractionId] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>("image/jpeg");
  const [imageUri, setImageUri] = useState<string | null>(null);

  const scrollRef = useRef<any>(null);
  const playerRef = useRef<ReturnType<typeof createAudioPlayer> | null>(null);

  if (!isOwner) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.deniedWrap}>
          <Text style={styles.deniedTitle}>Private Assistant</Text>
          <Text style={styles.deniedSub}>
            Clair is locked exclusively to info.zainaxes@gmail.com.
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

  async function handleSend() {
    if (loading) return;
    if (!input.trim() && !imageBase64) return;

    const userText =
      input.trim() || (imageBase64 ? "What do you think of this?" : "");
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
    setInput("");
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

      if (res.interactionId) setInteractionId(res.interactionId);
      const reply = res.reply || "(Executed silently.)";
      setMessages((prev) => [
        ...prev,
        { id: `c-${Date.now()}`, role: "clair", text: reply },
      ]);
      if (autoSpeak && reply) {
        speakText(reply);
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "clair",
          text: `Something went wrong: ${err?.message || "Failed"}`,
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
        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <ArrowLeft size={20} color="#fff" />
          </Pressable>
          <View style={styles.headerTitleWrap}>
            <View style={styles.avatar}>
              <Sparkles size={16} color="#fff" />
            </View>
            <View>
              <Text style={styles.headerTitle}>Clair</Text>
              <Text style={styles.headerSub}>Private Co-Founder • 29 tools</Text>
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
                    text: "Fresh start. What's on your mind?",
                  },
                ]);
              }}
              hitSlop={8}
            >
              <RotateCcw size={18} color="#a3a3a3" />
            </Pressable>
            <Pressable onPress={() => setAutoSpeak((v) => !v)} hitSlop={8}>
              {autoSpeak ? (
                <Volume2 size={18} color="#818cf8" />
              ) : (
                <VolumeX size={18} color="#737373" />
              )}
            </Pressable>
          </View>
        </View>

        {/* Messages */}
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
                <Text style={styles.msgText}>{m.text}</Text>
                {m.role === "clair" && m.id !== "welcome" ? (
                  <Pressable
                    onPress={() => speakText(m.text)}
                    style={styles.speakChip}
                  >
                    <Volume2 size={12} color="#a3a3a3" />
                    <Text style={styles.speakChipText}>Speak</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ))}
          {loading ? (
            <View style={[styles.msgRow, styles.msgRowClair]}>
              <View style={[styles.bubble, styles.bubbleClair, styles.loadingRow]}>
                <ActivityIndicator size="small" color="#818cf8" />
                <Text style={styles.loadingText}>Clair is working...</Text>
              </View>
            </View>
          ) : null}
        </ScrollView>

        {/* Image Preview */}
        {imageUri ? (
          <View style={styles.previewStrip}>
            <Image source={{ uri: imageUri }} style={styles.previewThumb} />
            <Text style={styles.previewLabel}>Photo attached</Text>
            <Pressable
              onPress={() => {
                setImageUri(null);
                setImageBase64(null);
              }}
            >
              <X size={18} color="#a3a3a3" />
            </Pressable>
          </View>
        ) : null}

        {/* Input */}
        <View style={styles.inputBar}>
          <Pressable onPress={pickImage} style={styles.iconBtn}>
            <ImagePlus size={20} color="#a3a3a3" />
          </Pressable>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ask Clair anything..."
            placeholderTextColor="#525252"
            style={styles.textInput}
            multiline
          />
          <Pressable
            onPress={handleSend}
            disabled={loading || (!input.trim() && !imageBase64)}
            style={[
              styles.sendBtn,
              (loading || (!input.trim() && !imageBase64)) && styles.sendDisabled,
            ]}
          >
            <Send size={18} color="#fff" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: "#0a0a0f" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#1f1f29",
    backgroundColor: "#111118",
  },
  headerTitleWrap: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#6366f1",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { color: "#fff", fontSize: 15, fontWeight: "700" },
  headerSub: { color: "#737373", fontSize: 11 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 14 },
  scrollContent: { padding: spacing.md, gap: 12, paddingBottom: 24 },
  msgRow: { flexDirection: "row" },
  msgRowUser: { justifyContent: "flex-end" },
  msgRowClair: { justifyContent: "flex-start" },
  bubble: {
    maxWidth: "84%",
    borderRadius: radii.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleUser: { backgroundColor: "#4f46e5" },
  bubbleClair: {
    backgroundColor: "#16161f",
    borderWidth: 1,
    borderColor: "#262635",
  },
  msgImage: { width: 200, height: 150, borderRadius: 10, marginBottom: 8 },
  msgText: { color: "#f5f5f5", fontSize: 14, lineHeight: 20 },
  speakChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 6,
  },
  speakChipText: { color: "#a3a3a3", fontSize: 11 },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  loadingText: { color: "#a3a3a3", fontSize: 13 },
  previewStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "#1f1f29",
    backgroundColor: "#111118",
  },
  previewThumb: { width: 40, height: 40, borderRadius: 6 },
  previewLabel: { flex: 1, color: "#a3a3a3", fontSize: 12 },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    padding: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: "#1f1f29",
    backgroundColor: "#111118",
  },
  iconBtn: { padding: 10 },
  textInput: {
    flex: 1,
    maxHeight: 100,
    backgroundColor: "#0a0a0f",
    borderWidth: 1,
    borderColor: "#262635",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: "#fff",
    fontSize: 14,
  },
  sendBtn: {
    backgroundColor: "#4f46e5",
    padding: 11,
    borderRadius: 14,
  },
  sendDisabled: { opacity: 0.35 },
  deniedWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 10,
  },
  deniedTitle: { color: "#fff", fontSize: 18, fontWeight: "700" },
  deniedSub: { color: colors.textMuted, textAlign: "center" },
  backBtn: {
    marginTop: 12,
    backgroundColor: "#4f46e5",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  backBtnText: { color: "#fff", fontWeight: "600" },
});
