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
      <section className="w-full py-16 bg-[#f7f6f2] border-b border-[#e4e2da]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-10">
            <h2
              className="text-2xl sm:text-3xl font-semibold text-[#1a1917] tracking-tight"
              style={{ fontFamily: globalSettings.typography.headingFont }}
            >
              {heading}
            </h2>
            {subheading && <p className="text-sm text-[#5c5952] mt-1">{subheading}</p>}
          </div>

          <div className="divide-y divide-[#e4e2da] bg-[#fdfcf9] rounded-lg border border-[#e4e2da] overflow-hidden">
            {faqs.map((faq, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div key={idx}>
                  <button
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    className="w-full py-4 px-6 text-left flex items-center justify-between text-sm font-semibold text-[#1a1917] hover:bg-[#f7f6f2] transition-colors"
                  >
                    <span>{faq.question}</span>
                    <ChevronDown className={`w-4 h-4 text-[#68645b] transition-transform ${isOpen ? "rotate-180" : ""}`} strokeWidth={1.5} />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-xs sm:text-sm text-[#5c5952] leading-relaxed">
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
    const heading = settings.heading || "Join the mailing list";
    const subheading = settings.subheading || "Receive early access to limited capsule releases and collection previews.";
    const [email, setEmail] = useState("");
    const [subscribed, setSubscribed] = useState(false);

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!email.trim()) return;
      setSubscribed(true);
      setEmail("");
    };

    return (
      <section className="w-full py-20 bg-[#161513] text-[#efe9de] border-b border-[#262421] text-center">
        <div className="max-w-xl mx-auto px-4 sm:px-6 space-y-5">
          <h2
            className="text-2xl sm:text-3xl font-semibold text-[#efe9de] tracking-tight"
            style={{ fontFamily: globalSettings.typography.headingFont }}
          >
            {heading}
          </h2>
          <p className="text-sm text-[#b0a99d] leading-relaxed max-w-md mx-auto">
            {subheading}
          </p>

          {subscribed ? (
            <div className="p-4 rounded-md border border-[#4cc38a]/40 bg-[#1c1a18] text-xs font-medium text-[#4cc38a]">
              You are now subscribed to collection releases.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2 max-w-md mx-auto pt-2">
              <input
                type="email"
                placeholder="Enter your email address..."
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="flex-1 px-4 py-2.5 text-xs bg-[#1c1a18] border border-[#3a3632] rounded-md text-[#efe9de] placeholder-[#8e887d] focus:outline-none focus:border-[#efe9de]"
              />
              <button
                type="submit"
                className="px-5 py-2.5 text-xs font-medium text-[#1a1917] bg-[#fdfcf9] hover:bg-[#efeee8] transition-colors shrink-0 flex items-center justify-center gap-1.5"
                style={{ borderRadius: `${globalSettings.buttons.borderRadius}px` }}
              >
                <span>{settings.buttonText || "Subscribe"}</span>
                <Send className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </form>
          )}
        </div>
      </section>
    );
  }

  // 3. Promo Countdown Banner
  const heading = settings.heading || "Seasonal release";
  const discountText = settings.discountText || "Archive selection available";
  const promoCode = settings.promoCode || "AXESHUB40";

  return (
    <section className="w-full py-12 bg-[#1c1a18] text-[#efe9de] border-b border-[#262421] overflow-hidden">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        <div className="space-y-1.5 text-center md:text-left">
          <div
            className="flex items-center justify-center md:justify-start gap-2 text-xs font-medium"
            style={{ color: globalSettings.colors.accent }}
          >
            <Clock className="w-3.5 h-3.5" strokeWidth={1.5} /> {heading}
          </div>
          <h3 className="text-xl sm:text-2xl font-semibold text-[#efe9de]">{discountText}</h3>
        </div>

        <div className="flex items-center gap-4">
          {promoCode && (
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#262421] border border-[#3a3632] text-xs font-mono font-medium text-[#efe9de]">
              <Tag
                className="w-3.5 h-3.5"
                strokeWidth={1.5}
                style={{ color: globalSettings.colors.accent }}
              />
              <span>Code: {promoCode}</span>
            </div>
          )}

          <a
            href={settings.ctaLink || "#catalog"}
            className="px-5 py-2.5 text-xs font-medium text-[#1a1917] bg-[#fdfcf9] hover:bg-[#efeee8] transition-colors"
            style={{ borderRadius: `${globalSettings.buttons.borderRadius}px` }}
          >
            {settings.ctaText || "Claim offer"}
          </a>
        </div>
      </div>
    </section>
  );
}
