"use client";

import React, { useState, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  X,
  Send,
  Sparkles,
  Bot,
  Layers,
  Box,
  Key,
  ShieldCheck,
  ChevronRight,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { ExecutionPlanCard, type ExecutionPlan } from "./ExecutionPlanCard";
import type { BYOKProviderType, BYOKConfig } from "@/lib/agent/byok-resolver";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  plan?: ExecutionPlan;
  timestamp: string;
}

export interface SidekickDrawerProps {
  storeName?: string;
  storeSlug?: string;
  initialMode?: "dashboard" | "builder";
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onApplyAstPatch?: (patches: any[]) => void;
  onInsert3DBlock?: (blockType: string, props: Record<string, any>) => void;
}

export function SidekickDrawer({
  storeName = "Axes Store",
  storeSlug = "axes-store",
  initialMode,
  isOpen: controlledIsOpen,
  onOpenChange,
  onApplyAstPatch,
  onInsert3DBlock,
}: SidekickDrawerProps) {
  const pathname = usePathname();
  const router = useRouter();

  // Mode Auto-Detection: Builder studio vs Dashboard Command OS
  const isBuilderRoute = pathname?.includes("/builder") || pathname?.includes("/theme");
  const [mode, setMode] = useState<"dashboard" | "builder">(
    initialMode || (isBuilderRoute ? "builder" : "dashboard")
  );

  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalIsOpen;

  const setIsOpen = (nextOpen: boolean) => {
    if (onOpenChange) {
      onOpenChange(nextOpen);
    } else {
      setInternalIsOpen(nextOpen);
    }
  };

  const [isExpanded, setIsExpanded] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // BYOK Provider Configuration
  const [selectedProvider, setSelectedProvider] = useState<BYOKProviderType>("openrouter");
  const [customApiKey, setCustomApiKey] = useState("");
  const [showConfig, setShowConfig] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Keep mode aligned with route changes unless manually overridden
  useEffect(() => {
    if (initialMode) {
      setMode(initialMode);
    } else if (isBuilderRoute) {
      setMode("builder");
    } else {
      setMode("dashboard");
    }
  }, [pathname, isBuilderRoute, initialMode]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const prompt = inputValue.trim();
    if (!prompt || isLoading) return;

    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}`,
      role: "user",
      content: prompt,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue("");
    setIsLoading(true);

    try {
      const providerConfig: BYOKConfig = {
        provider: selectedProvider,
        apiKey: customApiKey.trim() || undefined,
      };

      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...messages, userMsg].map((m) => ({
            role: m.role,
            content: m.content,
          })),
          mode,
          workspaceContext: {
            screenId: pathname || "dashboard",
            pageSlug: isBuilderRoute ? "home" : undefined,
          },
          providerConfig,
        }),
      });

      if (!res.ok) {
        throw new Error(`Agent API returned status ${res.status}`);
      }

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let assistantReply = "";
      let capturedPlan: ExecutionPlan | undefined;

      const assistantMsgId = `asst_${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: assistantMsgId,
          role: "assistant",
          content: "",
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          
          const lines = chunk.split("\n").filter(Boolean);
          for (const line of lines) {
            if (line.startsWith("0:")) {
              try {
                const text = JSON.parse(line.substring(2));
                assistantReply += text;
                setMessages((prev) =>
                  prev.map((m) => (m.id === assistantMsgId ? { ...m, content: assistantReply } : m))
                );
              } catch (_) {}
            } else if (line.startsWith("9:")) {
              try {
                const toolOutput = JSON.parse(line.substring(2));
                if (toolOutput?.result?.requiresApproval && toolOutput.result?.plan) {
                  capturedPlan = toolOutput.result.plan;
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === assistantMsgId ? { ...m, plan: capturedPlan } : m
                    )
                  );
                }
                if (toolOutput?.result?.action === "ast_json_patch" && toolOutput.result?.patches) {
                  onApplyAstPatch?.(toolOutput.result.patches);
                }
                if (toolOutput?.result?.action === "insert_3d_block") {
                  onInsert3DBlock?.(toolOutput.result.blockType, toolOutput.result.props);
                }
                if (toolOutput?.result?.action === "client_navigation" && toolOutput.result?.targetPath) {
                  router.push(toolOutput.result.targetPath);
                }
              } catch (_) {}
            }
          }
        }
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: "assistant",
          content: `Error: ${err.message || "Something went wrong while contacting Axes Agent."}`,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Floating Launcher Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-full bg-black text-white font-semibold shadow-2xl hover:bg-neutral-800 active:scale-95 transition-all border border-neutral-700 cursor-pointer"
        >
          <Sparkles className="w-5 h-5 text-emerald-400" />
          <span className="text-sm font-semibold tracking-tight">Axes Agent</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 tracking-wider">
            {mode === "builder" ? "3D Studio" : "Ops"}
          </span>
        </button>
      )}

      {/* Drawer Overlay Panel */}
      {isOpen && (
        <aside
          className={`fixed top-0 right-0 h-full z-50 flex flex-col bg-neutral-950 text-white border-l border-neutral-800 shadow-2xl transition-all duration-300 ${
            isExpanded ? "w-full md:w-[680px]" : "w-full md:w-[440px]"
          }`}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-800 bg-neutral-900/60">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-black border border-neutral-700 flex items-center justify-center text-white">
                <Bot className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-sm text-white">Axes Agent</h3>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      mode === "builder"
                        ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                        : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                    }`}
                  >
                    {mode === "builder" ? "3D Builder" : "Command OS"}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-400 truncate max-w-[200px]">{storeName}</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Mode Toggle Button */}
              <button
                type="button"
                onClick={() => setMode((m) => (m === "dashboard" ? "builder" : "dashboard"))}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer"
                title={`Switch to ${mode === "dashboard" ? "3D Builder" : "Dashboard"} Mode`}
              >
                {mode === "dashboard" ? <Box className="w-4 h-4" /> : <Layers className="w-4 h-4" />}
              </button>

              {/* BYOK Settings Toggle */}
              <button
                type="button"
                onClick={() => setShowConfig(!showConfig)}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  showConfig ? "bg-neutral-800 text-emerald-400" : "text-neutral-400 hover:text-white"
                }`}
                title="Configure BYOK Provider"
              >
                <Key className="w-4 h-4" />
              </button>

              {/* Expand / Collapse Width */}
              <button
                type="button"
                onClick={() => setIsExpanded(!isExpanded)}
                className="hidden md:block p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>

              {/* Close Drawer */}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* BYOK Configuration Drawer Drawerlet */}
          {showConfig && (
            <div className="p-4 bg-neutral-900 border-b border-neutral-800 text-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-neutral-300">BYOK Model Engine</span>
                <span className="text-[10px] text-emerald-400 font-mono">Zero-Cost Free Tier Ready</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(["openrouter", "groq", "ollama", "gemini", "openai", "anthropic"] as const).map(
                  (p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setSelectedProvider(p)}
                      className={`py-1.5 px-2 rounded-lg capitalize border font-medium text-center transition-colors cursor-pointer ${
                        selectedProvider === p
                          ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/50"
                          : "bg-neutral-800/60 text-neutral-400 border-neutral-700/60 hover:text-white"
                      }`}
                    >
                      {p}
                    </button>
                  )
                )}
              </div>
              <input
                type="password"
                placeholder={
                  selectedProvider === "ollama"
                    ? "Ollama Base URL (e.g. http://localhost:11434)"
                    : `Enter ${selectedProvider.toUpperCase()} API Key (Optional BYOK)`
                }
                value={customApiKey}
                onChange={(e) => setCustomApiKey(e.target.value)}
                className="w-full px-3 py-2 bg-neutral-950 border border-neutral-700 rounded-xl text-neutral-200 placeholder:text-neutral-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          )}

          {/* Message History */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-neutral-400">
                <div className="w-12 h-12 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-emerald-400 mb-3 shadow-lg">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h4 className="font-semibold text-white text-sm mb-1">
                  {mode === "builder" ? "3D WebGL Storefront Architect" : "Command OS Assistant"}
                </h4>
                <p className="text-xs text-neutral-400 max-w-[280px]">
                  {mode === "builder"
                    ? "Ask me to customize 3D lighting, change pedestals, insert PBR turntables, or bind products."
                    : "Ask me to restock products, assess COD fraud risks, dispatch consignments, or summarize sales."}
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl p-3.5 text-xs sm:text-sm leading-relaxed ${
                      msg.role === "user"
                        ? "bg-white text-black font-medium"
                        : "bg-neutral-900 border border-neutral-800 text-neutral-200"
                    }`}
                  >
                    {msg.content}
                  </div>

                  {/* Render Execution Plan Card if HITL approval required */}
                  {msg.plan && (
                    <ExecutionPlanCard
                      plan={msg.plan}
                      onApprove={(selectedIds) => {
                        setInputValue(
                          `Plan Approved: Proceed with steps [${selectedIds.join(", ")}]`
                        );
                      }}
                      onCancel={() => {
                        setInputValue("Plan Cancelled: Do not execute.");
                      }}
                    />
                  )}

                  <span className="text-[10px] text-neutral-500 mt-1 px-1">{msg.timestamp}</span>
                </div>
              ))
            )}

            {isLoading && (
              <div className="flex items-center gap-2 text-xs text-neutral-400 py-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Axes Agent is thinking & executing...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Prompt Input Form */}
          <form
            onSubmit={handleSendMessage}
            className="p-4 border-t border-neutral-800 bg-neutral-900/60 flex items-center gap-2"
          >
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={
                mode === "builder"
                  ? "e.g., 'Make turntable lighting cyber-studio and accent emerald'..."
                  : "e.g., 'Inspect pending COD orders and flag high risk'..."
              }
              className="flex-1 px-4 py-2.5 rounded-xl bg-neutral-950 border border-neutral-800 text-xs sm:text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-emerald-500 transition-colors"
            />
            <button
              type="submit"
              disabled={isLoading || !inputValue.trim()}
              className="p-2.5 rounded-xl bg-white text-black hover:bg-neutral-200 active:scale-95 transition-all disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
