"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  Send,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  ImagePlus,
  Sparkles,
  Loader2,
  X,
  RotateCcw,
  Copy,
  Check,
} from "lucide-react";

interface Message {
  id: string;
  role: "user" | "clair";
  text: string;
  imagePreview?: string;
  timestamp: number;
}

export function ClairChat() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "clair",
      text: "Hey Zain — I'm Clair. Your dashboard, your data, your call. What are we doing today?",
      timestamp: Date.now(),
    },
  ]);
  const [input, setInput] = useState("");
  const [interactionId, setInteractionId] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [listening, setListening] = useState(false);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>("image/jpeg");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Focus input on mount and after sending
  useEffect(() => {
    inputRef.current?.focus();
  }, [loading]);

  async function speakText(text: string) {
    try {
      const cleanText =
        text.length > 500 ? text.slice(0, 500) + "..." : text;
      const res = await fetch("/api/clair/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: cleanText }),
      });
      const json = await res.json();
      if (!res.ok || !json.audioBase64) return;

      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      const audio = new Audio(
        `data:${json.mimeType || "audio/wav"};base64,${json.audioBase64}`
      );
      audioRef.current = audio;
      await audio.play();
    } catch {
      /* silent fallback */
    }
  }

  function toggleMic() {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
      setListening(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.continuous = false;
    recognitionRef.current = recognition;
    setListening(true);

    recognition.onresult = (e: any) => {
      const transcript = e.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => {
      setListening(false);
      recognitionRef.current = null;
    };
    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;
    };
    recognition.start();
  }

  function handleImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return; // 10MB max
    setImageMimeType(file.type || "image/jpeg");
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setImagePreview(dataUrl);
      setImageBase64(dataUrl.split(",")[1] || null);
    };
    reader.readAsDataURL(file);
    // Reset so the same file can be selected again
    e.target.value = "";
  }

  function startNewConversation() {
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        role: "clair",
        text: "Fresh start. What's on your mind?",
        timestamp: Date.now(),
      },
    ]);
    setInteractionId(undefined);
    setInput("");
    setImageBase64(null);
    setImagePreview(null);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
  }

  const copyText = useCallback(async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  }, []);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    if (!input.trim() && !imageBase64) return;

    const userText =
      input.trim() || (imageBase64 ? "What do you think of this?" : "");
    if (!userText) return;

    const userMsg: Message = {
      id: `user-${Date.now()}`,
      role: "user",
      text: userText,
      imagePreview: imagePreview || undefined,
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    const currentImg = imageBase64;
    const currentMime = imageMimeType;
    setImageBase64(null);
    setImagePreview(null);
    setLoading(true);

    try {
      const res = await fetch("/api/clair/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userText,
          previousInteractionId: interactionId,
          imageBase64: currentImg || undefined,
          imageMimeType: currentImg ? currentMime : undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Clair failed to respond");

      if (json.interactionId) setInteractionId(json.interactionId);

      const clairMsg: Message = {
        id: `clair-${Date.now()}`,
        role: "clair",
        text: json.reply || "(Clair executed the action silently.)",
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, clairMsg]);

      if (autoSpeak && json.reply) {
        speakText(json.reply);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "clair",
          text:
            err instanceof Error
              ? `Something went wrong: ${err.message}`
              : "I hit a wall. Try again?",
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(e as unknown as React.FormEvent);
    }
  }

  return (
    <div className="flex h-[calc(100vh-6rem)] flex-col overflow-hidden rounded-2xl border border-neutral-800/60 bg-[#0a0a0f] text-neutral-100 shadow-[0_8px_60px_rgba(99,102,241,0.08)]">
      {/* ─── Header ─── */}
      <div className="flex items-center justify-between border-b border-neutral-800/50 bg-gradient-to-r from-neutral-900/90 to-neutral-950/90 px-5 py-3 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 shadow-lg shadow-indigo-500/20">
            <Sparkles className="h-4 w-4 text-white" />
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-neutral-900 bg-emerald-400" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-wide text-white">
              Clair
            </h1>
            <p className="text-[11px] text-neutral-500">
              Private Co-Founder • 29 tools active
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={startNewConversation}
            className="rounded-lg p-2 text-neutral-400 transition hover:bg-neutral-800 hover:text-white"
            title="New conversation"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setAutoSpeak((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              autoSpeak
                ? "bg-indigo-500/15 text-indigo-300"
                : "text-neutral-500 hover:bg-neutral-800 hover:text-neutral-300"
            }`}
          >
            {autoSpeak ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            {autoSpeak ? "Voice" : "Muted"}
          </button>
        </div>
      </div>

      {/* ─── Messages ─── */}
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-5 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-neutral-800">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex ${
              m.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            <div
              className={`group relative max-w-[82%] rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed ${
                m.role === "user"
                  ? "bg-indigo-600/90 text-white"
                  : "border border-neutral-800/60 bg-neutral-900/80 text-neutral-100"
              }`}
            >
              {m.imagePreview && (
                <img
                  src={m.imagePreview}
                  alt="Uploaded"
                  className="mb-2.5 max-h-52 rounded-xl border border-neutral-700/50 object-cover"
                />
              )}
              <p className="whitespace-pre-wrap">{m.text}</p>

              {/* Action buttons for Clair messages */}
              {m.role === "clair" && m.id !== "welcome" && (
                <div className="mt-2 flex items-center gap-2 opacity-0 transition-opacity group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => copyText(m.id, m.text)}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-neutral-500 transition hover:bg-neutral-800 hover:text-neutral-300"
                  >
                    {copiedId === m.id ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copiedId === m.id ? "Copied" : "Copy"}
                  </button>
                  <button
                    type="button"
                    onClick={() => speakText(m.text)}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-neutral-500 transition hover:bg-neutral-800 hover:text-neutral-300"
                  >
                    <Volume2 className="h-3 w-3" />
                    Speak
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="inline-flex items-center gap-2.5 rounded-2xl border border-neutral-800/60 bg-neutral-900/80 px-4 py-3 text-sm">
              <div className="flex gap-1">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-400 [animation-delay:0ms]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-400 [animation-delay:150ms]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-400 [animation-delay:300ms]" />
              </div>
              <span className="text-neutral-500">Clair is working...</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* ─── Image Preview Strip ─── */}
      {imagePreview && (
        <div className="flex items-center gap-3 border-t border-neutral-800/50 bg-neutral-900/60 px-4 py-2 backdrop-blur">
          <img
            src={imagePreview}
            alt="Preview"
            className="h-11 w-11 rounded-lg border border-neutral-700/50 object-cover"
          />
          <span className="text-xs text-neutral-400">Image attached</span>
          <button
            type="button"
            onClick={() => {
              setImagePreview(null);
              setImageBase64(null);
            }}
            className="ml-auto rounded-full bg-neutral-800 p-1 text-neutral-400 transition hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* ─── Input Bar ─── */}
      <form
        onSubmit={handleSend}
        className="flex items-center gap-2 border-t border-neutral-800/50 bg-neutral-900/60 p-3 backdrop-blur"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleImageSelect}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="rounded-xl p-2.5 text-neutral-500 transition hover:bg-neutral-800 hover:text-white"
          title="Attach product photo"
        >
          <ImagePlus className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={toggleMic}
          className={`rounded-xl p-2.5 transition ${
            listening
              ? "bg-red-500/15 text-red-400 animate-pulse"
              : "text-neutral-500 hover:bg-neutral-800 hover:text-white"
          }`}
          title={listening ? "Stop listening" : "Voice input"}
        >
          {listening ? (
            <MicOff className="h-5 w-5" />
          ) : (
            <Mic className="h-5 w-5" />
          )}
        </button>

        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask Clair anything..."
          disabled={loading}
          className="flex-1 rounded-xl border border-neutral-800/60 bg-neutral-950/80 px-4 py-2.5 text-sm text-white placeholder-neutral-600 transition focus:border-indigo-500/50 focus:outline-none focus:ring-1 focus:ring-indigo-500/20 disabled:opacity-50"
        />

        <button
          type="submit"
          disabled={loading || (!input.trim() && !imageBase64)}
          className="rounded-xl bg-indigo-600 p-2.5 text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:opacity-30 disabled:shadow-none"
        >
          {loading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Send className="h-5 w-5" />
          )}
        </button>
      </form>
    </div>
  );
}
