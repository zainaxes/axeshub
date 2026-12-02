"use client";

import React, { useRef, useState } from "react";
import { ArrowUp, MessageSquare, X } from "lucide-react";
import type { TypedStreamEvent } from "@/lib/agent/types";
import type { AgentMessageItem } from "./client-types";
import { AgentMessageList } from "./AgentMessageList";
import { AxesMark } from "./icons/AxesMark";

interface StorefrontConciergeWidgetProps {
  storeSlug: string;
  storeName?: string;
  defaultOpen?: boolean;
  embedded?: boolean;
}

export function StorefrontConciergeWidget({
  storeSlug,
  storeName = "Storefront",
  defaultOpen = false,
  embedded = false,
}: StorefrontConciergeWidgetProps) {
  const [open, setOpen] = useState(defaultOpen || embedded);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AgentMessageItem[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const seqCounterRef = useRef(0);

  const sendShopperQuery = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || sending) return;

    const seq = ++seqCounterRef.current;
    const userId = `u-${seq}`;
    const assistantId = `a-${seq}`;
    const now = "";

    setInput("");
    setMessages((prev) => [
      ...prev,
      { id: userId, role: "user", content: text, createdAt: now, status: "done" },
      {
        id: assistantId,
        role: "assistant",
        content: "",
        createdAt: now,
        status: "running",
        steps: [],
        cards: [],
      },
    ]);
    setSending(true);

    try {
      const res = await fetch(`/api/agent/public/${encodeURIComponent(storeSlug)}/runs`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({
          threadId: threadId || undefined,
          message: text,
          stream: true,
        }),
      });

      if (!res.ok || !res.body) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || "Unable to reach store assistant.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const frames = buf.split("\n\n");
        buf = frames.pop() || "";

        for (const frame of frames) {
          const dataLine = frame
            .split("\n")
            .filter((l) => l.startsWith("data:"))
            .map((l) => l.slice(5).trim())
            .join("");
          if (!dataLine) continue;
          try {
            const ev = JSON.parse(dataLine) as TypedStreamEvent;
            if (ev.type === "run.started") {
              setThreadId((prev) => prev || ev.threadId);
            } else if (ev.type === "text.delta") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, content: `${m.content}${ev.delta}` } : m
                )
              );
            } else if (ev.type === "tool.result" && ev.uiComponentType) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        cards: [
                          ...(m.cards || []),
                          {
                            callId: ev.callId,
                            toolName: ev.toolName,
                            uiComponentType: ev.uiComponentType!,
                            uiPayload: ev.uiPayload || {},
                          },
                        ],
                      }
                    : m
                )
              );
            } else if (ev.type === "run.completed") {
              setThreadId((prev) => prev || ev.threadId);
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: m.content || ev.finalText, status: "done" }
                    : m
                )
              );
            } else if (ev.type === "run.error") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, content: ev.message, status: "error" } : m
                )
              );
            }
          } catch {
            // ignore partial JSON
          }
        }
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId && m.status === "running" ? { ...m, status: "done" } : m
        )
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Assistant is temporarily offline.";
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantId ? { ...m, content: msg, status: "error" } : m))
      );
    } finally {
      setSending(false);
    }
  };

  if (!open && !embedded) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 right-4 z-40 h-10 px-4 rounded-full bg-[#000000] hover:bg-[#171717] text-white shadow-[0_8px_24px_rgba(0,0,0,0.16)] flex items-center gap-2 text-xs font-medium cursor-pointer"
      >
        <MessageSquare className="w-3.5 h-3.5 stroke-[1.75]" />
        <span>Ask {storeName}</span>
      </button>
    );
  }

  return (
    <div
      className={
        embedded
          ? "w-full h-full min-h-[480px] rounded-lg border border-[#E5E5E5] bg-white flex flex-col overflow-hidden text-[#171717]"
          : "fixed bottom-4 right-4 z-50 w-[360px] max-w-[calc(100vw-2rem)] h-[520px] max-h-[82dvh] rounded-xl border border-[#E5E5E5] bg-white shadow-[0_12px_36px_rgba(0,0,0,0.16)] flex flex-col overflow-hidden text-[#171717]"
      }
    >
      <div className="px-3.5 py-2.5 border-b border-[#E5E5E5] bg-[#FAFAFA] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <AxesMark className="w-4 h-4 text-[#000000] shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#000000] truncate">
              {storeName} Concierge
            </div>
            <div className="text-[10px] font-mono text-[#737373] truncate">
              Catalog · Stock · Order Status
            </div>
          </div>
        </div>
        {!embedded && (
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close concierge"
            className="p-1 rounded hover:bg-white text-[#737373] hover:text-black cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        )}
      </div>

      {messages.length === 0 ? (
        <div className="flex-1 p-4 flex flex-col justify-center gap-3">
          <div className="text-xs text-[#525252] leading-relaxed">
            Ask about product availability, pricing, store policies, or check your order status.
          </div>
          <div className="space-y-1.5">
            {[
              "Show me best-selling items in stock",
              "What are your shipping and return policies?",
              "Help me find products under 5000",
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => void sendShopperQuery(sample)}
                className="w-full text-left px-3 py-2 rounded-md border border-[#E5E5E5] bg-[#FAFAFA] hover:bg-white hover:border-[#000000] text-xs font-medium text-[#171717] cursor-pointer transition-colors"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <AgentMessageList
          messages={messages}
          isStreaming={sending}
          compact
          onApprove={async () => {}}
          onReject={async () => {}}
          onUndo={async () => ({ success: false, summary: "Not available for shoppers" })}
          onSelectClarification={(opt) => void sendShopperQuery(opt)}
        />
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendShopperQuery(input);
        }}
        className="p-2.5 border-t border-[#E5E5E5] bg-white flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about products or orders..."
          className="flex-1 h-9 px-3 rounded-md border border-[#E5E5E5] focus:border-[#000000] outline-none text-xs text-[#171717] placeholder:text-[#A3A3A3]"
        />
        <button
          type="submit"
          disabled={!input.trim() || sending}
          aria-label="Send message"
          className="h-9 w-9 rounded-md bg-[#000000] hover:bg-[#262626] disabled:bg-[#E5E5E5] text-white flex items-center justify-center cursor-pointer"
        >
          <ArrowUp className="w-4 h-4 stroke-[1.75]" />
        </button>
      </form>
    </div>
  );
}
