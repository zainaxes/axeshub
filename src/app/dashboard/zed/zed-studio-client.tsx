"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { 
  Zap, 
  Send, 
  CheckCircle2, 
  AlertCircle, 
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
  Sparkles,
  ChevronRight,
  Info
} from "lucide-react";
import { sendZedCommand } from "./actions";
import type { 
  ZedPipelineResponse, 
  ZedConfirmationRequest, 
  ZedClarificationRequest,
  ZedAmbiguousEntity 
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
  storeSlug,
  mode,
  providerId,
  voiceEnabled,
}: ZedStudioClientProps) {
  const [messages, setMessages] = useState<MessageItem[]>([
    {
      id: "initial",
      role: "zed",
      text: `**ZED Intelligence Studio** is active for **${storeName}**.\n\nYou can query store metrics, inspect stock levels, search customer orders, manage fulfillments, or adjust policies. Type any store command or click a quick prompt below to start.`,
      suggestions: [
        { commandId: "inventory.status", label: "Check Low Stock", example: "Check low stock" },
        { commandId: "analytics.summary", label: "Today's Revenue", example: "Today's revenue" },
        { commandId: "orders.search", label: "Unpaid Orders", example: "Show unpaid orders" },
        { commandId: "policies.list", label: "Store Policies", example: "Show policies" },
      ],
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);

  const [input, setInput] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [pendingConfirmation, setPendingConfirmation] = useState<ZedConfirmationRequest | null>(null);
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
          setSpeechError("Microphone access was denied. Please allow microphone permissions.");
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
      text: raw || (confirmed ? "Confirmed execution" : `Selected option #${choiceIndex}`),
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
          text: `⚠️ Execution error: ${err.message || "Failed to process command."}`,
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
      category: "Inventory & Stock",
      icon: Package,
      commands: [
        { label: "Check low stock", cmd: "Check low stock" },
        { label: "List out of stock items", cmd: "Show out of stock products" },
      ],
    },
    {
      category: "Orders & Fulfillment",
      icon: ShoppingCart,
      commands: [
        { label: "Show unpaid orders", cmd: "Show unpaid orders" },
        { label: "Orders pending fulfillment", cmd: "Show unfulfilled orders" },
      ],
    },
    {
      category: "Revenue & Sales",
      icon: TrendingUp,
      commands: [
        { label: "Today's revenue", cmd: "Today's revenue" },
        { label: "Weekly sales report", cmd: "Sales this week" },
      ],
    },
    {
      category: "Store Policies",
      icon: FileText,
      commands: [
        { label: "List legal policies", cmd: "Show policies" },
        { label: "View refund policy", cmd: "Show refund policy" },
      ],
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Studio Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-[#d6d6cb] shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#111111] text-white flex items-center justify-center shadow-xs">
            <Zap className="w-5 h-5 fill-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-[#111111] tracking-tight">ZED Intelligence Studio</h1>
              <span className="text-xs bg-[#e9e9e0] text-[#111111] border border-[#d6d6cb] px-2 py-0.5 rounded-full font-mono font-medium">
                {mode === "mode_b_byok" ? `BYOK (${providerId.toUpperCase()})` : "Deterministic Mode A"}
              </span>
            </div>
            <p className="text-xs text-[#55554e] mt-0.5">
              Autonomous store operation agent connected to <span className="font-semibold text-[#111111]">{storeName}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/dashboard/settings/zed"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d6d6cb] hover:bg-[#e9e9e0] text-xs font-medium text-[#111111] transition-colors"
          >
            <Settings className="w-3.5 h-3.5" />
            Agent Settings
          </Link>
          <button
            onClick={() => {
              setMessages([
                {
                  id: `rst_${Date.now()}`,
                  role: "zed",
                  text: `Session reset. Ready for new store instructions for **${storeName}**.`,
                  timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                },
              ]);
              setPendingConfirmation(null);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d6d6cb] hover:bg-[#e9e9e0] text-xs font-medium text-[#55554e] hover:text-[#111111] transition-colors"
            title="Clear timeline"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* Left Column: Quick Prompts & Knowledge */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-white p-4 rounded-xl border border-[#d6d6cb] shadow-2xs space-y-4">
            <h2 className="text-xs font-bold text-[#111111] uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#111111]" />
              Quick Operations
            </h2>

            <div className="space-y-3.5">
              {quickCategories.map((cat, idx) => {
                const IconComponent = cat.icon;
                return (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#55554e]">
                      <IconComponent className="w-3.5 h-3.5 text-[#111111]" />
                      <span>{cat.category}</span>
                    </div>
                    <div className="space-y-1 pl-5">
                      {cat.commands.map((cmd, cIdx) => (
                        <button
                          key={cIdx}
                          onClick={() => executeInput(cmd.cmd)}
                          disabled={isProcessing}
                          className="w-full text-left text-xs text-[#222222] hover:text-[#000000] hover:bg-[#e9e9e0] px-2 py-1 rounded transition-colors block truncate"
                        >
                          → {cmd.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Engine Capability Card */}
          <div className="bg-[#e9e9e0]/60 p-4 rounded-xl border border-[#d6d6cb] space-y-2 text-xs text-[#222222]">
            <div className="flex items-center gap-2 font-bold text-[#111111]">
              <Info className="w-4 h-4 text-[#111111]" />
              <span>Execution Guarantees</span>
            </div>
            <ul className="space-y-1 text-[11px] text-[#55554e] leading-relaxed">
              <li>• <strong>Deterministic</strong>: Fast slot-filler execution with zero token delay.</li>
              <li>• <strong>Safety Guardrails</strong>: Destructive mutations require explicit confirmation.</li>
              <li>• <strong>Audit Ledger</strong>: All store state modifications are logged.</li>
              <li>• <strong>Live Data</strong>: Grounded against production store records only.</li>
            </ul>
          </div>
        </div>

        {/* Right 3 Columns: Console & Multi-Turn Chat */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-[#d6d6cb] shadow-2xs flex flex-col h-[650px] overflow-hidden">
          {/* Top Console Bar */}
          <div className="px-5 py-3 border-b border-[#d6d6cb] bg-[#111111] text-white flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 font-mono">
              <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
              <span>TERMINAL: STORE AGENT SESSION</span>
            </div>
            <div className="flex items-center gap-3 text-neutral-400 font-mono text-[11px]">
              <span>ID: {storeSlug || "store"}</span>
              <span>•</span>
              <span>ZERO MOCK DATA</span>
            </div>
          </div>

          {/* Messages Timeline */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#fafaf7]">
            {messages.map((m) => (
              <div 
                key={m.id}
                className={`flex items-start gap-3 ${m.role === "user" ? "flex-row-reverse" : "flex-row"}`}
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-xs shadow-2xs ${
                  m.role === "user" 
                    ? "bg-[#222222] text-white" 
                    : "bg-[#111111] text-white"
                }`}>
                  {m.role === "user" ? <Terminal className="w-4 h-4" /> : <Zap className="w-4 h-4 fill-white" />}
                </div>

                <div className={`max-w-[80%] rounded-xl px-4 py-3 text-xs leading-relaxed ${
                  m.role === "user"
                    ? "bg-[#111111] text-white font-mono"
                    : m.status === "error"
                    ? "bg-red-50 border border-red-200 text-red-900"
                    : m.status === "permission_denied"
                    ? "bg-amber-50 border border-amber-200 text-amber-900"
                    : "bg-white border border-[#d6d6cb] text-[#111111] shadow-2xs"
                }`}>
                  {/* Markdown/Text body */}
                  <div className="space-y-1 whitespace-pre-line text-xs font-normal">
                    {m.text}
                  </div>

                  {/* Ambiguous Entity Disambiguation */}
                  {m.ambiguousEntity && (
                    <div className="mt-3 pt-2.5 border-t border-[#e9e9e0] space-y-1.5">
                      <p className="font-semibold text-[#111111]">Select item to proceed:</p>
                      <div className="space-y-1">
                        {m.ambiguousEntity.matches.map((match, idx) => (
                          <button
                            key={match.id}
                            onClick={() => executeInput("", false, idx + 1)}
                            className="w-full text-left px-3 py-2 rounded-lg bg-[#fafaf7] hover:bg-[#e9e9e0] border border-[#d6d6cb] flex items-center justify-between text-xs transition-colors"
                          >
                            <span className="font-medium text-[#111111]">
                              {idx + 1}. {match.name}
                            </span>
                            <span className="text-[11px] text-[#55554e] font-mono">
                              {match.details}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Suggestion Chips */}
                  {m.suggestions && m.suggestions.length > 0 && (
                    <div className="mt-3 pt-2 border-t border-[#e9e9e0] flex flex-wrap gap-1.5">
                      {m.suggestions.map((s, i) => (
                        <button
                          key={i}
                          onClick={() => executeInput(s.example)}
                          className="px-2.5 py-1 rounded-md bg-[#e9e9e0] hover:bg-[#d6d6cb] text-[11px] text-[#111111] font-medium transition-colors"
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="mt-1.5 flex items-center justify-end">
                    <span className="text-[10px] text-[#888880] font-mono">{m.timestamp}</span>
                  </div>
                </div>
              </div>
            ))}

            {/* Pending High-Risk Confirmation Card inside Timeline */}
            {pendingConfirmation && (
              <div className="p-4 rounded-xl border-2 border-amber-400 bg-amber-50 shadow-sm space-y-3 animate-in fade-in duration-200 max-w-lg mx-auto">
                <div className="flex items-start gap-2.5 text-amber-950">
                  <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-bold text-xs uppercase tracking-wider">High-Risk Operation Gate</h3>
                    <p className="text-xs text-amber-900 mt-1">{pendingConfirmation.prompt}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={handleConfirm}
                    disabled={isProcessing}
                    className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors flex items-center gap-1.5"
                  >
                    Confirm Execution
                  </button>
                  <button
                    onClick={handleCancelConfirmation}
                    disabled={isProcessing}
                    className="px-3.5 py-1.5 bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 rounded-lg text-xs font-medium transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {isProcessing && (
              <div className="flex items-center gap-2 text-[#55554e] text-xs italic pl-3">
                <Loader2 className="w-4 h-4 animate-spin text-[#111111]" />
                <span>Validating slot parameters & executing store tool...</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Speech Error Banner */}
          {speechError && (
            <div className="px-5 py-2 bg-amber-50 border-t border-amber-200 flex items-center justify-between text-xs text-amber-900">
              <span>{speechError}</span>
              <button onClick={() => setSpeechError(null)} className="underline font-medium">Dismiss</button>
            </div>
          )}

          {/* Listening Indicator */}
          {isListening && (
            <div className="px-5 py-2 bg-rose-50 border-t border-rose-200 flex items-center justify-between text-xs text-rose-800 animate-pulse">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping" />
                <span className="font-semibold">Microphone active — speak your instruction</span>
              </div>
              <button
                onClick={toggleListening}
                className="underline font-medium hover:text-rose-950"
              >
                Stop
              </button>
            </div>
          )}

          {/* Input Box Footer */}
          <div className="p-4 border-t border-[#d6d6cb] bg-white">
            <form 
              onSubmit={(e) => {
                e.preventDefault();
                executeInput(input);
              }}
              className="flex items-center gap-2.5"
            >
              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleListening}
                  disabled={isProcessing}
                  className={`p-2.5 rounded-xl transition-colors border ${
                    isListening
                      ? "bg-rose-100 text-rose-600 border-rose-300 animate-pulse"
                      : "bg-[#fafaf7] hover:bg-[#e9e9e0] text-[#55554e] border-[#d6d6cb]"
                  }`}
                  title={isListening ? "Stop listening" : "Speak command (Web Speech)"}
                  aria-label={isListening ? "Stop listening" : "Speak command (Web Speech)"}
                >
                  {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
              )}

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Instruct Zed (e.g. 'Check low stock', 'Show unpaid orders', 'Today's revenue')..."
                disabled={isProcessing}
                className="flex-1 px-4 py-2.5 border border-[#d6d6cb] rounded-xl text-xs text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]"
              />

              <button
                type="submit"
                disabled={!input.trim() || isProcessing}
                className="px-4 py-2.5 bg-[#111111] hover:bg-black disabled:opacity-50 text-white rounded-xl transition-colors text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
              >
                <span>Execute</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
