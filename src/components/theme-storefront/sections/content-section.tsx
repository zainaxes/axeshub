"use client";

import React, { useState, useEffect } from "react";
import { ChevronDown, Send, Clock, Tag } from "lucide-react";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";

interface ContentSectionProps {
  sectionId: string;
  type: string;
  settings: Record<string, any>;
  globalSettings: GlobalThemeSettings;
  commerce: CommerceContext;
  blocks?: any[];
}

export function ContentSection({
  type,
  settings,
  globalSettings,
  commerce,
  blocks = [],
}: ContentSectionProps) {
  // 1. FAQ Accordion
  if (type === "faq-accordion") {
    const heading = settings.heading || "Frequently Asked Questions";
    const subheading = settings.subheading || "Answers regarding ordering, dispatch, and exchanges.";

    const defaultFaqs = [
      { question: "What are your delivery timelines?", answer: "Orders are processed within 24 hours. Delivery takes 2-4 business days across Pakistan via Trax and Leopards courier." },
      { question: "Is Cash on Delivery (COD) supported nationwide?", answer: "Yes, you can order with zero advance payment and pay cash directly to the courier rider upon delivery." },
      { question: "How do I exchange my size if it doesn't fit?", answer: "We offer a 7-day doorstep size replacement. Simply message our WhatsApp team with your order number." },
      { question: "Are your garments true to size?", answer: "All garments follow calibrated international sizing standards. Detailed measurements are provided on each product page." },
    ];

    const faqs = blocks.length > 0
      ? blocks.map(b => ({ question: b.settings.question, answer: b.settings.answer }))
      : defaultFaqs;

    const [openIdx, setOpenIdx] = useState<number | null>(0);

    return (
      <section className="w-full py-16 bg-neutral-50/60 border-b border-neutral-200">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-10">
            <h2
              className="text-2xl sm:text-3xl font-black text-neutral-950 tracking-tight"
              style={{ fontFamily: globalSettings.typography.headingFont }}
            >
              {heading}
            </h2>
            {subheading && <p className="text-sm text-neutral-500 mt-1">{subheading}</p>}
          </div>

          <div className="divide-y divide-neutral-200 bg-white rounded-xl border border-neutral-200 shadow-xs overflow-hidden">
            {faqs.map((faq, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div key={idx} className="transition-colors">
                  <button
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    className="w-full py-4 px-6 text-left flex items-center justify-between text-sm font-bold text-neutral-900 hover:bg-neutral-50"
                  >
                    <span>{faq.question}</span>
                    <ChevronDown className={`w-4 h-4 text-neutral-500 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-xs sm:text-sm text-neutral-600 leading-relaxed animate-in fade-in">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  // 2. Newsletter / VIP Access
  if (type === "newsletter-signup") {
    const heading = settings.heading || "Join The Inner Circle";
    const subheading = settings.subheading || "Receive early access to limited capsule releases, secret discounts, and editorial previews.";
    const [email, setEmail] = useState("");
    const [subscribed, setSubscribed] = useState(false);

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!email.trim()) return;
      setSubscribed(true);
      setEmail("");
    };

    return (
      <section className="w-full py-20 bg-neutral-950 text-white border-b border-neutral-800 text-center">
        <div className="max-w-xl mx-auto px-4 sm:px-6 space-y-5">
          <h2
            className="text-2xl sm:text-3xl font-black text-white tracking-tight"
            style={{ fontFamily: globalSettings.typography.headingFont }}
          >
            {heading}
          </h2>
          <p className="text-sm text-neutral-600 leading-relaxed max-w-md mx-auto">
            {subheading}
          </p>

          {subscribed ? (
            <div
              className="p-4 rounded-lg border text-xs font-bold"
              style={{
                backgroundColor: `${globalSettings.colors.accent}15`,
                borderColor: `${globalSettings.colors.accent}40`,
                color: globalSettings.colors.accent,
              }}
            >
              You are now subscribed to private releases. Welcome to the circle.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex gap-2 max-w-md mx-auto pt-2">
              <input
                type="email"
                placeholder="Enter your email address..."
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="flex-1 px-4 py-3 text-xs bg-neutral-900 border border-neutral-700 rounded-lg text-white placeholder-neutral-500 focus:outline-none focus:border-white"
              />
              <button
                type="submit"
                className="px-6 py-3 text-xs font-bold uppercase tracking-wider text-black bg-white hover:bg-neutral-200 transition-transform active:scale-95 shrink-0 flex items-center gap-1.5"
                style={{ borderRadius: `${globalSettings.buttons.borderRadius}px` }}
              >
                {settings.buttonText || "Subscribe"} <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          )}
        </div>
      </section>
    );
  }

  // 3. Promo Countdown Banner
  const heading = settings.heading || "SEASONAL ARCHIVE RELEASE";
  const discountText = settings.discountText || "UP TO 40% OFF SELECT ESSENTIALS";
  const promoCode = settings.promoCode || "ZEDOT40";

  return (
    <section className="w-full py-12 bg-neutral-900 text-white border-b border-neutral-800 overflow-hidden">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        <div className="space-y-1.5 text-center md:text-left">
          <div
            className="flex items-center justify-center md:justify-start gap-2 text-xs font-bold uppercase tracking-widest"
            style={{ color: globalSettings.colors.accent }}
          >
            <Clock className="w-3.5 h-3.5" /> {heading}
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-white">{discountText}</h3>
        </div>

        <div className="flex items-center gap-4">
          {promoCode && (
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/10 border border-white/20 text-xs font-mono font-bold text-white">
              <Tag
                className="w-3.5 h-3.5"
                style={{ color: globalSettings.colors.accent }}
              />
              <span>CODE: {promoCode}</span>
            </div>
          )}

          <a
            href={settings.ctaLink || "#catalog"}
            className="px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-black bg-white hover:bg-neutral-100 transition-transform active:scale-95 shadow-md"
            style={{ borderRadius: `${globalSettings.buttons.borderRadius}px` }}
          >
            {settings.ctaText || "Claim Offer"}
          </a>
        </div>
      </div>
    </section>
  );
}
