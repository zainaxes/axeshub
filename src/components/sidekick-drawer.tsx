"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  X,
  Send,
  ShieldAlert,
  Zap,
  Terminal,
  Loader2,
  Mic,
  MicOff,
} from "lucide-react";
import { sendZedCommand } from "@/app/dashboard/zed/actions";
import type {
  ZedPipelineResponse,
  ZedConfirmationRequest,
  ZedClarificationRequest,
  ZedAmbiguousEntity,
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
      text: `Zed is connected to ${storeName}. Enter or speak a store command below.`,
      suggestions: [
        { commandId: "inventory.status", label: "Check stock", example: "Check low stock" },
        { commandId: "analytics.summary", label: "Today's sales", example: "Today's revenue" },
        { commandId: "orders.search", label: "Unpaid orders", example: "Show unpaid orders" },
        { commandId: "policies.list", label: "Legal policies", example: "Show policies" },
      ],
      timestamp: "Now",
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

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-[#1a1917]/40 flex justify-end" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#fdfcf9] h-full shadow-[0_8px_24px_rgba(26,25,23,0.16)] flex flex-col border-l border-[#e4e2da]"
      >
        <div className="px-5 h-14 border-b border-[rgba(239,233,222,0.1)] flex items-center justify-between bg-[#161513] text-[#efe9de]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#262421] border border-[rgba(239,233,222,0.12)] flex items-center justify-center text-[#efe9de]">
              <Zap className="w-4 h-4 stroke-[1.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-medium text-[#efe9de]">Zed</h2>
                <span className="text-[11px] bg-[#262421] text-[#b0a99d] border border-[rgba(239,233,222,0.12)] px-1.5 py-0.5 rounded font-mono">
                  Deterministic Mode A
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Zed drawer"
            className="p-1.5 text-[#b0a99d] hover:text-[#efe9de] rounded-lg hover:bg-[#262421] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>

        <div className="px-4 py-2 bg-[#1c1a18] border-b border-[rgba(239,233,222,0.08)] flex items-center justify-between text-xs text-[#b0a99d] font-mono">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a]" />
            <span>{storeName}</span>
          </div>
          <span className="text-[#8e887d]">Local tool execution</span>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#f7f6f2]">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex items-start gap-2.5 ${m.role === "user" ? "flex-row-reverse" : "flex-row"}`}
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                  m.role === "user"
                    ? "bg-[#1a1917] text-[#fdfcf9]"
                    : "bg-[#efeee8] border border-[#e4e2da] text-[#1a1917]"
                }`}
              >
                {m.role === "user" ? (
                  <Terminal className="w-3.5 h-3.5 stroke-[1.5]" />
                ) : (
                  <Zap className="w-3.5 h-3.5 stroke-[1.5]" />
                )}
              </div>

              <div
                className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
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
                  <div className="mt-3 pt-2 border-t border-[#e4e2da] space-y-1.5">
                    <p className="font-medium text-[#1a1917]">Select item:</p>
                    <div className="space-y-1">
                      {m.ambiguousEntity.matches.map((match, idx) => (
                        <button
                          key={match.id}
                          onClick={() => executeInput("", false, idx + 1)}
                          className="w-full text-left px-2.5 py-1.5 rounded-md bg-[#f7f6f2] hover:bg-[#efeee8] border border-[#e4e2da] flex items-center justify-between text-xs transition-colors cursor-pointer"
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

                {m.suggestions && m.suggestions.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-[#e4e2da] flex flex-wrap gap-1.5">
                    {m.suggestions.map((s, i) => (
                      <button
                        key={i}
                        onClick={() => executeInput(s.example)}
                        className="px-2.5 py-1 rounded-md bg-[#efeee8] hover:bg-[#e8e6de] border border-[#dcd9cf] text-[11px] text-[#1a1917] font-medium transition-colors cursor-pointer"
                      >
                        {s.label}
                      </button>
                    ))}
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
            <div className="p-3.5 rounded-xl border border-[#fde68a] bg-[#fef3c7] space-y-2.5">
              <div className="flex items-start gap-2 text-[#92400e]">
                <ShieldAlert className="w-4 h-4 text-[#b45309] stroke-[1.5] shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-medium text-xs text-[#1a1917]">Confirmation required</h4>
                  <p className="text-xs text-[#5c5952] mt-0.5">{pendingConfirmation.prompt}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={handleConfirm}
                  disabled={isProcessing}
                  className="h-8 px-3 bg-[#1a1917] hover:bg-[#2e2c28] text-[#fdfcf9] rounded-lg text-xs font-medium transition-colors cursor-pointer"
                >
                  Confirm execution
                </button>
                <button
                  onClick={handleCancelConfirmation}
                  disabled={isProcessing}
                  className="h-8 px-3 bg-[#fdfcf9] border border-[#dcd9cf] hover:bg-[#efeee8] text-[#1a1917] rounded-lg text-xs font-medium transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {isProcessing && (
            <div className="flex items-center gap-2 text-[#5c5952] text-xs pl-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#1a1917] stroke-[1.5]" />
              <span>Running command</span>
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

        <div className="px-4 py-2 border-t border-[#e4e2da] bg-[#fdfcf9] flex gap-1.5 overflow-x-auto">
          {[
            { label: "Check stock", cmd: "Check low stock" },
            { label: "Today's sales", cmd: "Today's revenue" },
            { label: "Unpaid orders", cmd: "Show unpaid orders" },
          ].map((item, idx) => (
            <button
              key={idx}
              onClick={() => executeInput(item.cmd)}
              disabled={isProcessing}
              className="px-2.5 py-1 rounded-md bg-[#efeee8] hover:bg-[#e8e6de] border border-[#e4e2da] text-xs text-[#1a1917] font-medium whitespace-nowrap transition-colors cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="p-3 border-t border-[#e4e2da] bg-[#fdfcf9]">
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
              placeholder="Command"
              disabled={isProcessing}
              className="flex-1 h-9 px-3 border border-[#dcd9cf] bg-[#fdfcf9] rounded-lg text-xs text-[#1a1917] placeholder:text-[#68645b] focus:border-[#1a1917] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || isProcessing}
              className="h-9 w-9 inline-flex items-center justify-center bg-[#1a1917] hover:bg-[#2e2c28] disabled:opacity-50 text-[#fdfcf9] rounded-lg transition-colors cursor-pointer"
              title="Execute command"
              aria-label="Execute command"
            >
              <Send className="w-4 h-4 stroke-[1.5]" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
