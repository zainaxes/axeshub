"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  Zap,
  Send,
  ShieldAlert,
  Terminal,
  Loader2,
  Mic,
  MicOff,
  Settings,
  Package,
  ShoppingCart,
  TrendingUp,
  FileText,
  RotateCcw,
  ArrowRight,
} from "lucide-react";
import { sendZedCommand } from "./actions";
import type {
  ZedPipelineResponse,
  ZedConfirmationRequest,
  ZedClarificationRequest,
  ZedAmbiguousEntity,
} from "@/lib/zed/types";

interface ZedStudioClientProps {
  storeName: string;
  storeSlug: string;
  mode: string;
  providerId: string;
  voiceEnabled: boolean;
}

interface MessageItem {
  id: string;
  role: "user" | "zed";
  text: string;
  status?: ZedPipelineResponse["status"];
  confirmation?: ZedConfirmationRequest;
  clarification?: ZedClarificationRequest;
  ambiguousEntity?: ZedAmbiguousEntity;
  suggestions?: { commandId: string; label: string; example: string }[];
  timestamp: string;
}

export function ZedStudioClient({
  storeName,
  mode,
  providerId,
  voiceEnabled,
}: ZedStudioClientProps) {
  const [messages, setMessages] = useState<MessageItem[]>([
    {
      id: "initial",
      role: "zed",
      text: "Zed Studio is ready for store operations, inventory checks, and order queries.",
      timestamp: "Now",
    },
  ]);

  const [input, setInput] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [pendingConfirmation, setPendingConfirmation] = useState<ZedConfirmationRequest | null>(
    null
  );
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && voiceEnabled) {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        setSpeechSupported(true);
      }
    }
  }, [voiceEnabled]);

  const toggleListening = () => {
    if (isListening) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      setIsListening(false);
      return;
    }

    setSpeechError(null);
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSpeechError("Speech recognition is not supported in this browser.");
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onstart = () => {
        setIsListening(true);
        setSpeechError(null);
      };

      recognition.onresult = (event: any) => {
        const transcript = Array.from(event.results)
          .map((result: any) => result[0].transcript)
          .join("");
        setInput(transcript);
      };

      recognition.onerror = (event: any) => {
        setIsListening(false);
        if (event.error === "not-allowed") {
          setSpeechError("Microphone access was denied.");
        } else if (event.error !== "no-speech") {
          setSpeechError(`Voice error: ${event.error}`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      setIsListening(false);
      setSpeechError(err.message || "Could not start voice recognition.");
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const executeInput = async (textToSend: string, confirmed?: boolean, choiceIndex?: number) => {
    const raw = textToSend.trim();
    if (!raw && !confirmed && choiceIndex === undefined) return;

    const userMsg: MessageItem = {
      id: `usr_${Date.now()}`,
      role: "user",
      text: raw || (confirmed ? "Confirmed execution" : `Selected option ${choiceIndex}`),
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!confirmed && choiceIndex === undefined) {
      setInput("");
    }
    setIsProcessing(true);

    try {
      const response = await sendZedCommand({
        input: raw,
        confirmationId: pendingConfirmation?.confirmationId,
        confirmed,
        choiceIndex,
      });

      if (response.status === "needs_confirmation" && response.confirmation) {
        setPendingConfirmation(response.confirmation);
      } else {
        setPendingConfirmation(null);
      }

      const zedMsg: MessageItem = {
        id: `zed_${Date.now()}`,
        role: "zed",
        text: response.message,
        status: response.status,
        confirmation: response.confirmation,
        clarification: response.clarification,
        ambiguousEntity: response.ambiguousEntity,
        suggestions: response.suggestions,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      setMessages((prev) => [...prev, zedMsg]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: "zed",
          text: `Execution error: ${err.message || "Failed to process command."}`,
          status: "error",
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirm = () => {
    executeInput("confirm", true);
  };

  const handleCancelConfirmation = () => {
    setPendingConfirmation(null);
    setMessages((prev) => [
      ...prev,
      {
        id: `cancel_${Date.now()}`,
        role: "zed",
        text: "Operation cancelled.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ]);
  };

  const quickCategories = [
    {
      category: "Inventory",
      icon: Package,
      commands: [
        { label: "Check low stock", cmd: "Check low stock" },
        { label: "List out of stock items", cmd: "Show out of stock products" },
      ],
    },
    {
      category: "Orders",
      icon: ShoppingCart,
      commands: [
        { label: "Show unpaid orders", cmd: "Show unpaid orders" },
        { label: "Pending fulfillment", cmd: "Show unfulfilled orders" },
      ],
    },
    {
      category: "Revenue",
      icon: TrendingUp,
      commands: [
        { label: "Today's revenue", cmd: "Today's revenue" },
        { label: "Weekly sales report", cmd: "Sales this week" },
      ],
    },
    {
      category: "Policies",
      icon: FileText,
      commands: [
        { label: "List legal policies", cmd: "Show policies" },
        { label: "View refund policy", cmd: "Show refund policy" },
      ],
    },
  ];

  return (
    <div className="space-y-6 text-[#1a1917]">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#e4e2da]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#161513] text-[#efe9de] flex items-center justify-center shrink-0">
            <Zap className="w-4 h-4 stroke-[1.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-[28px] font-medium tracking-[-0.02em] leading-[1.15] text-[#1a1917]">
                Zed studio
              </h1>
              <span className="text-xs bg-[#efeee8] text-[#1a1917] border border-[#e4e2da] px-2 py-0.5 rounded-md font-mono">
                {mode === "mode_b_byok"
                  ? `BYOK (${providerId.toUpperCase()})`
                  : "Deterministic Mode A"}
              </span>
            </div>
            <p className="text-xs text-[#68645b] mt-1">
              Store command console connected to {storeName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/settings/zed"
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] hover:bg-[#efeee8] text-xs font-medium text-[#1a1917] transition-colors"
          >
            <Settings className="w-3.5 h-3.5 text-[#5c5952] stroke-[1.5]" />
            <span>Agent settings</span>
          </Link>
          <button
            onClick={() => {
              setMessages([
                {
                  id: `rst_${Date.now()}`,
                  role: "zed",
                  text: "Zed Studio is ready for store operations, inventory checks, and order queries.",
                  timestamp: new Date().toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
                },
              ]);
              setPendingConfirmation(null);
            }}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] hover:bg-[#efeee8] text-xs font-medium text-[#5c5952] hover:text-[#1a1917] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 stroke-[1.5]" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 rounded-xl border border-[#e4e2da] bg-[#f7f6f2] p-5 space-y-5">
          <h2 className="text-sm font-medium text-[#1a1917]">Quick operations</h2>

          <div className="space-y-4">
            {quickCategories.map((cat) => {
              const IconComponent = cat.icon;
              return (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#5c5952]">
                    <IconComponent className="w-3.5 h-3.5 text-[#68645b] stroke-[1.5]" />
                    <span>{cat.category}</span>
                  </div>
                  <div className="space-y-1 pl-5">
                    {cat.commands.map((cmd) => (
                      <button
                        key={cmd.cmd}
                        onClick={() => executeInput(cmd.cmd)}
                        disabled={isProcessing}
                        className="w-full text-left text-xs text-[#1a1917] hover:bg-[#efeee8] px-2.5 h-8 rounded-lg transition-colors flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="truncate">{cmd.label}</span>
                        <ArrowRight className="w-3 h-3 text-[#68645b] stroke-[1.5] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Console */}
        <div className="lg:col-span-8 bg-[#fdfcf9] rounded-xl border border-[#e4e2da] flex flex-col h-[640px] overflow-hidden">
          <div className="px-4 h-11 border-b border-[#e4e2da] bg-[#efeee8] flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#15803d]" />
              <span className="font-medium text-[#1a1917]">Console</span>
            </div>
            <span className="text-xs font-mono text-[#68645b]">{storeName}</span>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#f7f6f2]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex items-start gap-3 ${
                  m.role === "user" ? "flex-row-reverse" : "flex-row"
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    m.role === "user"
                      ? "bg-[#1a1917] text-[#fdfcf9]"
                      : "bg-[#efeee8] border border-[#e4e2da] text-[#1a1917]"
                  }`}
                >
                  {m.role === "user" ? (
                    <Terminal className="w-4 h-4 stroke-[1.5]" />
                  ) : (
                    <Zap className="w-4 h-4 stroke-[1.5]" />
                  )}
                </div>

                <div
                  className={`max-w-[80%] rounded-xl px-4 py-3 text-xs leading-relaxed ${
                    m.role === "user"
                      ? "bg-[#1a1917] text-[#fdfcf9] font-mono"
                      : m.status === "error"
                      ? "bg-[#fef2f2] border border-[#fecaca] text-[#991b1b]"
                      : m.status === "permission_denied"
                      ? "bg-[#fef3c7] border border-[#fde68a] text-[#92400e]"
                      : "bg-[#fdfcf9] border border-[#e4e2da] text-[#1a1917]"
                  }`}
                >
                  <div className="space-y-1 whitespace-pre-line">{m.text}</div>

                  {m.ambiguousEntity && (
                    <div className="mt-3 pt-2.5 border-t border-[#e4e2da] space-y-1.5">
                      <p className="font-medium text-[#1a1917]">Select item to proceed:</p>
                      <div className="space-y-1">
                        {m.ambiguousEntity.matches.map((match, idx) => (
                          <button
                            key={match.id}
                            onClick={() => executeInput("", false, idx + 1)}
                            className="w-full text-left px-3 py-2 rounded-lg bg-[#f7f6f2] hover:bg-[#efeee8] border border-[#e4e2da] flex items-center justify-between text-xs transition-colors cursor-pointer"
                          >
                            <span className="font-medium text-[#1a1917]">
                              {idx + 1}. {match.name}
                            </span>
                            <span className="text-[11px] text-[#68645b] font-mono">
                              {match.details}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="mt-1.5 flex items-center justify-end">
                    <span
                      suppressHydrationWarning
                      className={`text-[10px] font-mono tabular-nums ${
                        m.role === "user" ? "text-[#b0a99d]" : "text-[#68645b]"
                      }`}
                    >
                      {m.timestamp}
                    </span>
                  </div>
                </div>
              </div>
            ))}

            {pendingConfirmation && (
              <div className="p-4 rounded-xl border border-[#fde68a] bg-[#fef3c7] space-y-3 max-w-lg mx-auto">
                <div className="flex items-start gap-2.5 text-[#92400e]">
                  <ShieldAlert className="w-4 h-4 text-[#b45309] stroke-[1.5] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-medium text-xs text-[#1a1917]">
                      Confirmation required
                    </h3>
                    <p className="text-xs text-[#5c5952] mt-1">{pendingConfirmation.prompt}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={handleConfirm}
                    disabled={isProcessing}
                    className="h-8 px-3.5 bg-[#1a1917] hover:bg-[#2e2c28] text-[#fdfcf9] rounded-lg text-xs font-medium transition-colors cursor-pointer"
                  >
                    Confirm execution
                  </button>
                  <button
                    onClick={handleCancelConfirmation}
                    disabled={isProcessing}
                    className="h-8 px-3.5 bg-[#fdfcf9] border border-[#dcd9cf] hover:bg-[#efeee8] text-[#1a1917] rounded-lg text-xs font-medium transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {isProcessing && (
              <div className="flex items-center gap-2 text-[#5c5952] text-xs pl-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#1a1917] stroke-[1.5]" />
                <span>Executing store tool</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {speechError && (
            <div className="px-4 py-2 bg-[#fef3c7] border-t border-[#fde68a] flex items-center justify-between text-xs text-[#92400e]">
              <span>{speechError}</span>
              <button onClick={() => setSpeechError(null)} className="underline font-medium cursor-pointer">
                Dismiss
              </button>
            </div>
          )}

          {isListening && (
            <div className="px-4 py-2 bg-[#fef2f2] border-t border-[#fecaca] flex items-center justify-between text-xs text-[#991b1b]">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#b91c1c]" />
                <span className="font-medium">Microphone active</span>
              </div>
              <button onClick={toggleListening} className="underline font-medium cursor-pointer">
                Stop
              </button>
            </div>
          )}

          <div className="p-4 border-t border-[#e4e2da] bg-[#fdfcf9]">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                executeInput(input);
              }}
              className="flex items-center gap-2"
            >
              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleListening}
                  disabled={isProcessing}
                  className={`h-9 w-9 inline-flex items-center justify-center rounded-lg transition-colors border cursor-pointer ${
                    isListening
                      ? "bg-[#fef2f2] text-[#991b1b] border-[#fecaca]"
                      : "bg-[#efeee8] hover:bg-[#e8e6de] text-[#5c5952] border-[#dcd9cf]"
                  }`}
                  title={isListening ? "Stop listening" : "Speak command"}
                  aria-label={isListening ? "Stop listening" : "Speak command"}
                >
                  {isListening ? (
                    <MicOff className="w-4 h-4 stroke-[1.5]" />
                  ) : (
                    <Mic className="w-4 h-4 stroke-[1.5]" />
                  )}
                </button>
              )}

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Instruct Zed (e.g. Check low stock)"
                disabled={isProcessing}
                className="flex-1 h-9 px-3 border border-[#dcd9cf] bg-[#fdfcf9] rounded-lg text-xs text-[#1a1917] placeholder:text-[#68645b] focus:border-[#1a1917] focus:outline-none"
              />

              <button
                type="submit"
                disabled={!input.trim() || isProcessing}
                className="h-9 px-4 bg-[#1a1917] hover:bg-[#2e2c28] disabled:opacity-50 text-[#fdfcf9] rounded-lg transition-colors text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Execute</span>
                <Send className="w-3.5 h-3.5 stroke-[1.5]" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
