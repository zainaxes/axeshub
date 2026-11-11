"use client";

import React, { useState } from "react";
import { MessageSquare, Mail, Clock, MapPin, Send, CheckCircle2, ShieldCheck } from "lucide-react";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";

interface ContactPageSectionProps {
  sectionId: string;
  type: string;
  settings: Record<string, any>;
  globalSettings: GlobalThemeSettings;
  commerce: CommerceContext;
}

export function ContactPageSection({
  globalSettings,
  commerce,
}: ContactPageSectionProps) {
  const storeWhatsapp = (commerce.store as any).whatsappNumber || "";
  const storeEmail = (commerce.store as any).supportEmail || `support@${commerce.store.slug}.zainaxes.com`;

  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [subject, setSubject] = useState("");
  const [orderRef, setOrderRef] = useState("");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !contact.trim() || !message.trim()) return;

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const fullMessage = [
        subject.trim() ? `Subject: ${subject.trim()}` : null,
        orderRef.trim() ? `Order Ref: ${orderRef.trim()}` : null,
        message.trim(),
      ]
        .filter(Boolean)
        .join("\n");

      const res = await fetch(`/api/public/${commerce.store.slug}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: contact.trim(),
          message: fullMessage,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Unable to send message right now.");
      }
      setSubmitted(true);
    } catch (err: any) {
      setSubmitError(err?.message || "Unable to send message. Please verify your email and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="w-full py-12 sm:py-20 bg-[#fdfcf9]">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        <div className="max-w-2xl mx-auto text-center mb-12 sm:mb-16">
          <span
            className="text-xs font-medium block mb-2"
            style={{ color: globalSettings.colors.accent }}
          >
            Client concierge and support
          </span>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-[#1a1917]">
            Get in touch
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#5c5952]">
            Have questions regarding sizing, custom tailoring, dispatch timing, or exchanges? Our support team is ready to assist.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          {/* Contact Details & Service Hours */}
          <div className="lg:col-span-5 space-y-6">
            <div className="p-6 sm:p-8 rounded-lg bg-[#f7f6f2] border border-[#e4e2da] space-y-6">
              <h2 className="text-base font-semibold text-[#1a1917]">
                Direct channels
              </h2>

              <div className="space-y-5 text-xs sm:text-sm">
                {storeWhatsapp && (
                  <a
                    href={`https://wa.me/${storeWhatsapp.replace(/[^0-9]/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start gap-3.5 text-[#1a1917] hover:opacity-80 transition-opacity"
                  >
                    <div
                      className="w-9 h-9 rounded-md flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${globalSettings.colors.accent}15`,
                        color: globalSettings.colors.accent,
                      }}
                    >
                      <MessageSquare className="w-4 h-4" strokeWidth={1.5} />
                    </div>
                    <div>
                      <div className="font-semibold text-[#1a1917]">
                        WhatsApp concierge
                      </div>
                      <div className="text-[#5c5952] font-mono tabular-nums mt-0.5">
                        {storeWhatsapp.startsWith("+") ? storeWhatsapp : `+${storeWhatsapp}`}
                      </div>
                    </div>
                  </a>
                )}

                <div className="flex items-start gap-3.5 text-[#1a1917]">
                  <div className="w-9 h-9 rounded-md bg-[#efeee8] border border-[#dcd9cf] text-[#5c5952] flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" strokeWidth={1.5} />
                  </div>
                  <div>
                    <div className="font-semibold text-[#1a1917]">Email support</div>
                    <div className="text-[#5c5952] font-mono mt-0.5">{storeEmail}</div>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 text-[#1a1917]">
                  <div className="w-9 h-9 rounded-md bg-[#efeee8] border border-[#dcd9cf] text-[#5c5952] flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" strokeWidth={1.5} />
                  </div>
                  <div>
                    <div className="font-semibold text-[#1a1917]">Operating schedule</div>
                    <div className="text-[#5c5952] mt-0.5">Monday – Saturday: 10:00 AM – 9:00 PM PKT</div>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 text-[#1a1917]">
                  <div className="w-9 h-9 rounded-md bg-[#efeee8] border border-[#dcd9cf] text-[#5c5952] flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" strokeWidth={1.5} />
                  </div>
                  <div>
                    <div className="font-semibold text-[#1a1917]">Studio address</div>
                    <div className="text-[#5c5952] mt-0.5">Gulberg III, Main Boulevard, Lahore, Pakistan</div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#e4e2da] flex items-center gap-2 text-xs text-[#5c5952]">
                <ShieldCheck className="w-4 h-4 text-[#68645b] shrink-0" strokeWidth={1.5} />
                <span>Replies within 3 business hours.</span>
              </div>
            </div>
          </div>

          {/* Contact Message Form */}
          <div className="lg:col-span-7">
            <div className="p-6 sm:p-8 rounded-lg bg-[#fdfcf9] border border-[#e4e2da]">
              {submitted ? (
                <div className="py-12 text-center space-y-4">
                  <div
                    className="w-14 h-14 rounded-full flex items-center justify-center mx-auto"
                    style={{
                      backgroundColor: `${globalSettings.colors.accent}15`,
                      color: globalSettings.colors.accent,
                    }}
                  >
                    <CheckCircle2 className="w-7 h-7" strokeWidth={1.5} />
                  </div>
                  <h3 className="text-xl font-semibold text-[#1a1917]">
                    Inquiry received
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5c5952] max-w-md mx-auto">
                    Thank you, {name}. Our support desk has logged your ticket and will contact you via WhatsApp or email shortly.
                  </p>
                  <button
                    onClick={() => {
                      setSubmitted(false);
                      setName("");
                      setContact("");
                      setMessage("");
                      setOrderRef("");
                    }}
                    className="mt-4 px-4 py-2 rounded-md bg-[#1a1917] text-[#fdfcf9] hover:bg-[#2c2a27] text-xs font-medium transition-colors"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <h2 className="text-base font-semibold text-[#1a1917] mb-4">
                    Send an inquiry
                  </h2>

                  {submitError && (
                    <div
                      role="alert"
                      className="p-3 rounded-md bg-[#fef2f2] border border-[#fecaca] text-xs text-[#991b1b]"
                    >
                      {submitError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#1a1917] mb-1">
                        Full name <span className="text-[#991b1b]">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="E.g. Hamza Malik"
                        className="w-full px-3.5 py-2 rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] text-xs focus:border-[#1a1917] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1a1917] mb-1">
                        Phone / WhatsApp or email <span className="text-[#991b1b]">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={contact}
                        onChange={(e) => setContact(e.target.value)}
                        placeholder="0300-1234567 or email@domain.com"
                        className="w-full px-3.5 py-2 rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] text-xs focus:border-[#1a1917] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#1a1917] mb-1">
                        Inquiry topic
                      </label>
                      <select
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] text-xs focus:border-[#1a1917] focus:outline-none cursor-pointer"
                      >
                        <option value="general">General styling advice</option>
                        <option value="order">Order tracking &amp; dispatch</option>
                        <option value="exchange">Size exchange / return</option>
                        <option value="wholesale">B2B wholesale inquiry</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1a1917] mb-1">
                        Order number (optional)
                      </label>
                      <input
                        type="text"
                        value={orderRef}
                        onChange={(e) => setOrderRef(e.target.value)}
                        placeholder="E.g. ZH-1001"
                        className="w-full px-3.5 py-2 rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] text-xs font-mono focus:border-[#1a1917] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#1a1917] mb-1">
                      Message <span className="text-[#991b1b]">*</span>
                    </label>
                    <textarea
                      required
                      rows={4}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Please detail your question or requirements..."
                      className="w-full p-3 rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] text-xs focus:border-[#1a1917] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3 px-4 rounded-md bg-[#1a1917] text-[#fdfcf9] hover:bg-[#2c2a27] disabled:opacity-50 text-xs font-medium flex items-center justify-center gap-2 transition-colors"
                  >
                    <Send className="w-4 h-4" strokeWidth={1.5} />
                    <span>{isSubmitting ? "Sending..." : "Submit inquiry"}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
