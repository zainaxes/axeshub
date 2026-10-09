"use client";

import React, { useState, useRef, useEffect } from "react";
import { 
  Sparkles, 
  X, 
  Send, 
  CheckCircle2, 
  AlertCircle, 
  HelpCircle, 
  ShieldAlert, 
  RotateCcw,
  Zap,
  Terminal,
  Loader2,
  Package,
  ShoppingCart,
  TrendingUp,
  Tag,
  Mic,
  MicOff,
  Volume2
} from "lucide-react";
import { sendZedCommand } from "@/app/dashboard/zed/actions";
import type { 
  ZedPipelineResponse, 
  ZedConfirmationRequest, 
  ZedClarificationRequest,
  ZedAmbiguousEntity 
} from "@/lib/zed/types";

interface SidekickDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  storeName?: string;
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

export function SidekickDrawer({ isOpen, onClose, storeName = "My Store" }: SidekickDrawerProps) {
  const [messages, setMessages] = useState<MessageItem[]>([
    {
      id: "initial",
      role: "zed",
      text: `**Zed Store Agent** is active for **${storeName}**.\nType or speak any store command or choose an action below to begin:`,
      suggestions: [
        { commandId: "inventory.status", label: "Check Stock", example: "Check low stock" },
        { commandId: "analytics.summary", label: "Today's Sales", example: "Today's revenue" },
        { commandId: "orders.search", label: "Unpaid Orders", example: "Show unpaid orders" },
        { commandId: "policies.list", label: "Legal Policies", example: "Show policies" },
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
    if (typeof window !== "undefined") {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        setSpeechSupported(true);
      }
    }
  }, []);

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
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen]);

  if (!isOpen) return null;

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

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-2xs flex justify-end">
      <div className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-200 border-l border-[#E1E3E5]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#E1E3E5] flex items-center justify-between bg-zinc-950 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Zap className="w-4 h-4 fill-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold tracking-tight">Zed</h2>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.5 rounded font-mono font-medium">
                  Deterministic Mode A
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">Store-Operation Agent</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Console info banner */}
        <div className="px-4 py-1.5 bg-emerald-950/40 border-b border-emerald-900/40 flex items-center justify-between text-[11px] text-emerald-300 font-mono">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>Store: {storeName}</span>
          </div>
          <span className="text-zinc-400">Zero AI Key Required</span>
        </div>

        {/* Message history */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F8F9FA]">
          {messages.map((m) => (
            <div 
              key={m.id}
              className={`flex items-start gap-2.5 ${m.role === "user" ? "flex-row-reverse" : "flex-row"}`}
            >
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-xs ${
                m.role === "user" 
                  ? "bg-zinc-800 text-white" 
                  : "bg-emerald-600 text-white shadow-xs"
              }`}>
                {m.role === "user" ? <Terminal className="w-3.5 h-3.5" /> : <Zap className="w-3.5 h-3.5 fill-white" />}
              </div>

              <div className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                m.role === "user"
                  ? "bg-zinc-900 text-white font-mono"
                  : m.status === "error"
                  ? "bg-red-50 border border-red-200 text-red-900"
                  : m.status === "permission_denied"
                  ? "bg-amber-50 border border-amber-200 text-amber-900"
                  : "bg-white border border-[#E1E3E5] text-zinc-800 shadow-2xs"
              }`}>
                {/* Text body with simple markdown rendering */}
                <div className="space-y-1 whitespace-pre-line">
                  {m.text}
                </div>

                {/* Ambiguous Entity Picker */}
                {m.ambiguousEntity && (
                  <div className="mt-3 pt-2 border-t border-zinc-200 space-y-1.5">
                    <p className="font-semibold text-zinc-700">Please choose the intended item:</p>
                    <div className="space-y-1">
                      {m.ambiguousEntity.matches.map((match, idx) => (
                        <button
                          key={match.id}
                          onClick={() => executeInput("", false, idx + 1)}
                          className="w-full text-left px-2.5 py-1.5 rounded-md bg-zinc-50 hover:bg-emerald-50 hover:border-emerald-300 border border-zinc-200 flex items-center justify-between text-xs transition-colors"
                        >
                          <span className="font-medium text-zinc-900">
                            {idx + 1}. {match.name}
                          </span>
                          <span className="text-[11px] text-zinc-500 font-mono">
                            {match.details}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Suggestions chips */}
                {m.suggestions && m.suggestions.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-zinc-100 flex flex-wrap gap-1.5">
                    {m.suggestions.map((s, i) => (
                      <button
                        key={i}
                        onClick={() => executeInput(s.example)}
                        className="px-2 py-1 rounded bg-zinc-100 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 border border-zinc-200 text-[11px] text-zinc-700 font-medium transition-colors"
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="mt-1 flex items-center justify-end">
                  <span className="text-[10px] text-zinc-400 font-mono">{m.timestamp}</span>
                </div>
              </div>
            </div>
          ))}

          {/* Pending Confirmation Modal Box inside chat */}
          {pendingConfirmation && (
            <div className="p-3.5 rounded-xl border-2 border-amber-400 bg-amber-50/80 shadow-md space-y-2.5 animate-in fade-in duration-200">
              <div className="flex items-start gap-2 text-amber-900">
                <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-xs">Confirmation Required</h4>
                  <p className="text-xs text-amber-800">{pendingConfirmation.prompt}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={handleConfirm}
                  disabled={isProcessing}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors flex items-center gap-1.5"
                >
                  Confirm Execution
                </button>
                <button
                  onClick={handleCancelConfirmation}
                  disabled={isProcessing}
                  className="px-3 py-1.5 bg-white border border-zinc-300 hover:bg-zinc-100 text-zinc-700 rounded-lg text-xs font-medium transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {isProcessing && (
            <div className="flex items-center gap-2 text-zinc-400 text-xs italic pl-2">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
              <span>Zed is validating & executing store operation...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Speech Error Banner */}
        {speechError && (
          <div className="px-4 py-1.5 bg-amber-50 border-t border-amber-200 flex items-center justify-between text-xs text-amber-800">
            <span className="text-[11px]">{speechError}</span>
            <button onClick={() => setSpeechError(null)} className="text-[11px] underline font-medium">Dismiss</button>
          </div>
        )}

        {/* Listening Active Wave Banner */}
        {isListening && (
          <div className="px-4 py-1.5 bg-rose-50 border-t border-rose-200 flex items-center justify-between text-xs text-rose-700 animate-pulse">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping" />
              <span className="font-semibold text-[11px]">Listening... speak your command</span>
            </div>
            <button
              onClick={toggleListening}
              className="text-[11px] underline font-medium hover:text-rose-900"
            >
              Done
            </button>
          </div>
        )}

        {/* Quick action bar */}
        <div className="px-4 py-2 border-t border-[#E1E3E5] bg-white flex gap-2 overflow-x-auto no-scrollbar">
          {[
            { label: "Check Stock", cmd: "Check low stock" },
            { label: "Today's Sales", cmd: "Today's revenue" },
            { label: "Unpaid Orders", cmd: "Show unpaid orders" },
          ].map((item, idx) => (
            <button
              key={idx}
              onClick={() => executeInput(item.cmd)}
              disabled={isProcessing}
              className="px-2.5 py-1 rounded-full bg-zinc-100 hover:bg-emerald-50 hover:text-emerald-700 border border-zinc-200 text-[11px] text-zinc-600 font-medium whitespace-nowrap transition-colors"
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <div className="p-3 border-t border-[#E1E3E5] bg-white">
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
                className={`p-2 rounded-lg transition-colors border ${
                  isListening
                    ? "bg-rose-100 text-rose-600 border-rose-300 animate-pulse"
                    : "bg-zinc-100 hover:bg-zinc-200 text-zinc-600 border-zinc-200"
                }`}
                title={isListening ? "Stop listening" : "Speak command (Voice)"}
                aria-label={isListening ? "Stop listening" : "Speak command (Voice)"}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            )}

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type or speak command (e.g. 'Show unpaid orders', 'Check stock')..."
              disabled={isProcessing}
              className="flex-1 px-3 py-2 border border-[#D2D5D8] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <button
              type="submit"
              disabled={!input.trim() || isProcessing}
              className="p-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg transition-colors"
              title="Execute command"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
