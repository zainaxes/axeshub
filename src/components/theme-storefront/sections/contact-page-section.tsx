"use client";

import React, { useState } from "react";
import { MessageSquare, Phone, Mail, Clock, MapPin, Send, CheckCircle2, ShieldCheck } from "lucide-react";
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
  settings,
  globalSettings,
  commerce,
}: ContactPageSectionProps) {
  const storeName = commerce.store.name;
  const storeWhatsapp = (commerce.store as any).whatsappNumber || "923215925249";
  const storeEmail = (commerce.store as any).supportEmail || `care@${commerce.store.slug}.com`;

  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [subject, setSubject] = useState("");
  const [orderRef, setOrderRef] = useState("");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !contact.trim() || !message.trim()) return;

    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setSubmitted(true);
    }, 600);
  };

  return (
    <section className="w-full py-12 sm:py-20">
      <div
        className="mx-auto px-4 sm:px-6 lg:px-8"
        style={{ maxWidth: `${globalSettings.layout.maxContentWidth}px` }}
      >
        <div className="max-w-2xl mx-auto text-center mb-12 sm:mb-16">
          <span
            className="text-xs font-bold uppercase tracking-widest block mb-2"
            style={{ color: globalSettings.colors.accent }}
          >
            CLIENT CONCIERGE & CARE
          </span>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-neutral-900 dark:text-white uppercase">
            Get in Touch
          </h1>
          <p className="mt-3 text-sm sm:text-base text-neutral-600 dark:text-neutral-600">
            Have questions regarding sizing, custom tailoring, urgent dispatch, or exchange requests? Our styling concierge team is ready to assist.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          {/* Contact Details & Service Hours */}
          <div className="lg:col-span-5 space-y-6">
            <div className="p-6 sm:p-8 rounded-2xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-6">
              <h2 className="text-lg font-bold text-neutral-900 dark:text-white uppercase tracking-wide">
                Direct Channels
              </h2>

              <div className="space-y-5 text-xs sm:text-sm">
                <a
                  href={`https://wa.me/${storeWhatsapp.replace(/[^0-9]/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-3.5 group text-neutral-700 dark:text-neutral-700 hover:opacity-80 transition-opacity"
                >
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${globalSettings.colors.accent}15`,
                      color: globalSettings.colors.accent,
                    }}
                  >
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-bold text-neutral-900 dark:text-white group-hover:opacity-80 transition-opacity">
                      WhatsApp Priority Concierge
                    </div>
                    <div className="text-neutral-500 font-mono mt-0.5">+{storeWhatsapp}</div>
                  </div>
                </a>

                <div className="flex items-start gap-3.5 text-neutral-700 dark:text-neutral-700">
                  <div className="w-9 h-9 rounded-xl bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-700 flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-bold text-neutral-900 dark:text-white">Email Dispatch</div>
                    <div className="text-neutral-500 font-mono mt-0.5">{storeEmail}</div>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 text-neutral-700 dark:text-neutral-700">
                  <div className="w-9 h-9 rounded-xl bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-700 flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-bold text-neutral-900 dark:text-white">Operating Schedule</div>
                    <div className="text-neutral-500 mt-0.5">Monday – Saturday: 10:00 AM – 9:00 PM PKT</div>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 text-neutral-700 dark:text-neutral-700">
                  <div className="w-9 h-9 rounded-xl bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-700 flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-bold text-neutral-900 dark:text-white">Atelier Headquarters</div>
                    <div className="text-neutral-500 mt-0.5">Gulberg III, Main Boulevard, Lahore, Pakistan</div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 flex items-center gap-2 text-xs text-neutral-500">
                <ShieldCheck className="w-4 h-4 text-neutral-500 shrink-0" />
                <span>Response guarantee within 3 business hours.</span>
              </div>
            </div>
          </div>

          {/* Contact Message Form */}
          <div className="lg:col-span-7">
            <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-sm">
              {submitted ? (
                <div className="py-12 text-center space-y-4">
                  <div
                    className="w-14 h-14 rounded-full flex items-center justify-center mx-auto"
                    style={{
                      backgroundColor: `${globalSettings.colors.accent}15`,
                      color: globalSettings.colors.accent,
                    }}
                  >
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h3 className="text-xl font-bold text-neutral-900 dark:text-white">
                    Inquiry Received Successfully
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-500 max-w-md mx-auto">
                    Thank you, {name}. Our client liaison desk has logged your ticket and will contact you via WhatsApp/Email shortly.
                  </p>
                  <button
                    onClick={() => {
                      setSubmitted(false);
                      setName("");
                      setContact("");
                      setMessage("");
                      setOrderRef("");
                    }}
                    className="mt-4 px-4 py-2 rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 text-xs font-bold uppercase tracking-wider"
                  >
                    Send Another Message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <h2 className="text-lg font-bold text-neutral-900 dark:text-white uppercase tracking-wide mb-4">
                    Send An Inquiry
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase text-neutral-700 dark:text-neutral-700 mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="E.g. Hamza Malik"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-xs focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-neutral-700 dark:text-neutral-700 mb-1">
                        Phone / WhatsApp or Email *
                      </label>
                      <input
                        type="text"
                        required
                        value={contact}
                        onChange={(e) => setContact(e.target.value)}
                        placeholder="0300-1234567 or email@domain.com"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-xs focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase text-neutral-700 dark:text-neutral-700 mb-1">
                        Inquiry Topic
                      </label>
                      <select
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-xs focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white focus:outline-none cursor-pointer"
                      >
                        <option value="general">General Styling Advice</option>
                        <option value="order">Order Tracking & Dispatch</option>
                        <option value="exchange">Size Exchange / Return</option>
                        <option value="wholesale">B2B Wholesale Inquiry</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-neutral-700 dark:text-neutral-700 mb-1">
                        Order Number (Optional)
                      </label>
                      <input
                        type="text"
                        value={orderRef}
                        onChange={(e) => setOrderRef(e.target.value)}
                        placeholder="E.g. ZH-1001"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-xs font-mono focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-neutral-700 dark:text-neutral-700 mb-1">
                      Message *
                    </label>
                    <textarea
                      required
                      rows={4}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Please detail your question or requirements..."
                      className="w-full p-3 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-xs focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3.5 px-4 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
                  >
                    <Send className="w-4 h-4" />
                    <span>{isSubmitting ? "Transmitting..." : "Submit Inquiry"}</span>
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
