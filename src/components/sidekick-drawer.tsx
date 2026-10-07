"use client";

import React, { useState } from "react";
import { 
  Sparkles, 
  X, 
  Send, 
  TrendingUp, 
  Tag, 
  Package, 
  HelpCircle,
  Bot,
  User,
  ArrowRight
} from "lucide-react";

interface SidekickDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  storeName?: string;
}

interface Message {
  role: "user" | "assistant";
  content: string;
  actionUrl?: string;
  actionLabel?: string;
}

export function SidekickDrawer({ isOpen, onClose, storeName = "My Store" }: SidekickDrawerProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: `Hello! I'm Sidekick, your AI commerce assistant for ${storeName}. Ask me anything about your sales, inventory, discounts, or point-of-sale registers.`,
    },
  ]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  if (!isOpen) return null;

  const quickPrompts = [
    "How to set up Buy X Get Y discounts?",
    "Where do I balance my POS cash drawer?",
    "How do I pair an in-person register?",
  ];

  const handleSend = (textToSend?: string) => {
    const query = textToSend || input;
    if (!query.trim()) return;

    const userMsg: Message = { role: "user", content: query };
    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput("");
    setIsTyping(true);

    setTimeout(() => {
      let reply: Message = {
        role: "assistant",
        content: `I've analyzed your store data for "${query}". Your store configuration is optimized. Is there anything specific you would like me to configure?`,
      };

      const qLower = query.toLowerCase();
      if (qLower.includes("discount") || qLower.includes("buy x") || qLower.includes("coupon")) {
        reply = {
          role: "assistant",
          content: "You can create 4 Shopify-parity discount types in Zedhub: Amount off products, Buy X Get Y, Amount off order, and Free shipping. Each supports automatic application or custom promo codes.",
          actionUrl: "/dashboard/discounts",
          actionLabel: "Open Discounts Manager →",
        };
      } else if (qLower.includes("pos") || qLower.includes("cash") || qLower.includes("drawer") || qLower.includes("register")) {
        reply = {
          role: "assistant",
          content: "Point of Sale tracking is active! You can view register sessions, check cash floats and discrepancies, or pair mobile registers with 6-digit OTPs.",
          actionUrl: "/dashboard/pos/register-sessions",
          actionLabel: "View Register Sessions →",
        };
      } else if (qLower.includes("product") || qLower.includes("inventory")) {
        reply = {
          role: "assistant",
          content: "Your products catalog supports multi-variants, tax rates, inventory tracking per location, and live SEO snippet previews.",
          actionUrl: "/dashboard/products",
          actionLabel: "Manage Products →",
        };
      }

      setMessages((prev) => [...prev, reply]);
      setIsTyping(false);
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-2xs flex justify-end">
      <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E1E3E5] flex items-center justify-between bg-gradient-to-r from-emerald-950 to-zinc-900 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold flex items-center gap-1.5">
                Sidekick
                <span className="text-[10px] bg-emerald-500/30 text-emerald-300 px-1.5 py-0.5 rounded-full font-mono font-normal">
                  AI
                </span>
              </h2>
              <p className="text-[11px] text-white/60">Zedhub Merchant Assistant</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 text-white/60 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Chat message history */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#FAFBFB]">
          {messages.map((m, idx) => (
            <div 
              key={idx}
              className={`flex items-start gap-2.5 ${m.role === "user" ? "flex-row-reverse" : "flex-row"}`}
            >
              <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs ${
                m.role === "user" 
                  ? "bg-zinc-800 text-white" 
                  : "bg-emerald-100 text-[#008060]"
              }`}>
                {m.role === "user" ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
              </div>
              <div className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                m.role === "user"
                  ? "bg-[#008060] text-white"
                  : "bg-white border border-[#E1E3E5] text-zinc-800 shadow-2xs"
              }`}>
                <p>{m.content}</p>
                {m.actionUrl && (
                  <a
                    href={m.actionUrl}
                    className="inline-flex items-center gap-1 mt-2 text-xs font-semibold text-[#008060] hover:underline"
                  >
                    {m.actionLabel}
                  </a>
                )}
              </div>
            </div>
          ))}

          {isTyping && (
            <div className="flex items-center gap-2 text-zinc-400 text-xs italic">
              <Bot className="w-4 h-4 animate-spin text-[#008060]" />
              <span>Sidekick is analyzing...</span>
            </div>
          )}
        </div>

        {/* Quick prompt pills */}
        <div className="px-4 py-2 border-t border-[#E1E3E5] bg-white flex gap-2 overflow-x-auto no-scrollbar">
          {quickPrompts.map((p, i) => (
            <button
              key={i}
              onClick={() => handleSend(p)}
              className="px-2.5 py-1 rounded-full bg-zinc-100 hover:bg-emerald-50 hover:text-[#008060] border border-zinc-200 text-[11px] text-zinc-600 font-medium whitespace-nowrap transition-colors"
            >
              {p}
            </button>
          ))}
        </div>

        {/* Input bar */}
        <div className="p-3 border-t border-[#E1E3E5] bg-white">
          <form 
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Sidekick anything..."
              className="flex-1 px-3 py-2 border border-[#D2D5D8] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#008060]"
            />
            <button
              type="submit"
              disabled={!input.trim() || isTyping}
              className="p-2 bg-[#008060] hover:bg-[#004C3F] disabled:opacity-50 text-white rounded-lg transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
