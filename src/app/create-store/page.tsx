"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";

export default function CreateStorePage() {
  const router = useRouter();

  // Wizard Step
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Form Fields
  const [storeName, setStoreName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugModified, setSlugModified] = useState(false);
  const [slugStatus, setSlugStatus] = useState<"idle" | "checking" | "available" | "unavailable">("idle");
  const [slugMessage, setSlugMessage] = useState("");

  const [category, setCategory] = useState("Fashion & Apparel");
  const [currency, setCurrency] = useState("PKR Rs.");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [seedStarterData, setSeedStarterData] = useState(true);

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [creationStepMsg, setCreationStepMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Auto-generate slug from store name until user manually touches it
  useEffect(() => {
    if (!slugModified && storeName) {
      const generated = storeName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      setSlug(generated);
    }
  }, [storeName, slugModified]);

  // Debounced check for slug availability
  useEffect(() => {
    if (!slug || slug.length < 2) {
      setSlugStatus("idle");
      setSlugMessage("");
      return;
    }

    setSlugStatus("checking");
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/stores/check-slug?slug=${encodeURIComponent(slug)}`);
        const data = await res.json();
        if (data.available) {
          setSlugStatus("available");
          setSlugMessage(`${data.slug}.zedhub.store is available!`);
        } else {
          setSlugStatus("unavailable");
          setSlugMessage(data.reason || "This store address is unavailable.");
        }
      } catch {
        setSlugStatus("idle");
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [slug]);

  async function handleLaunch(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    setIsSubmitting(true);
    setCreationStepMsg("Creating your enterprise store...");

    try {
      const res = await fetch("/api/stores/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeName,
          slug,
          email,
          password,
          currency,
          whatsappNumber,
          category,
          seedStarterData
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Store creation failed");
      }

      setCreationStepMsg("Authenticating session with ZedHub...");
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (signInError) {
        console.warn("Auto-signin notice:", signInError.message);
      }

      setCreationStepMsg("Store launched! Redirecting to dashboard...");
      setTimeout(() => {
        router.push("/dashboard?new=true");
        router.refresh();
      }, 800);
    } catch (err: any) {
      setIsSubmitting(false);
      setErrorMsg(err.message || "Something went wrong while launching your store.");
    }
  }

  return (
    <div
      className="min-h-screen bg-[#050505] text-[#f5f5f5] flex flex-col justify-between selection:bg-emerald-500 selection:text-black relative overflow-hidden"
      style={{ fontFamily: "'Montserrat', sans-serif" }}
    >
      {/* Background Ambience */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-emerald-500/[0.04] rounded-full blur-[140px] pointer-events-none" />

      {/* Top Header */}
      <header className="border-b border-white/[0.06] bg-black/40 backdrop-blur-md sticky top-0 z-50 px-6 py-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 group">
          <span className="font-bold text-lg tracking-tight text-white flex items-center gap-1 group-hover:opacity-80 transition-opacity">
            ZedHub<span className="text-emerald-400 text-xs">®</span>
          </span>
          <span className="text-[10px] font-semibold tracking-wider text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 ml-2">
            SETUP WIZARD
          </span>
        </Link>

        <div className="flex items-center gap-4 text-xs">
          <span className="text-white/40 hidden sm:inline">Already registered?</span>
          <Link
            href="/login"
            className="px-3.5 py-1.5 rounded-full border border-white/10 hover:border-emerald-500/30 text-white/80 hover:text-white transition-colors font-medium text-xs"
          >
            Sign In
          </Link>
        </div>
      </header>

      {/* Main Wizard Container */}
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-10 flex flex-col justify-center">
        {/* Step Progress Bar */}
        <div className="mb-8">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider mb-2">
            <span className={step >= 1 ? "text-emerald-400" : "text-slate-500"}>1. Store Concept</span>
            <span className={step >= 2 ? "text-emerald-400" : "text-slate-500"}>2. Contact & Brand</span>
            <span className={step >= 3 ? "text-emerald-400" : "text-slate-500"}>3. Launch Credentials</span>
          </div>
          <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>
        </div>

        {/* Wizard Card */}
        <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 backdrop-blur-xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
          {/* Subtle Ambient Glow */}
          <div className="absolute -top-24 -right-24 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

          {errorMsg && (
            <div className="mb-6 rounded-xl border border-red-500/30 bg-red-950/40 p-4 text-sm text-red-300 flex items-start gap-3">
              <span className="text-lg">⚠️</span>
              <div>{errorMsg}</div>
            </div>
          )}

          {/* STEP 1: Store Concept */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-white">Name Your Store</h1>
                <p className="text-slate-400 text-sm mt-1">
                  Choose a memorable name and web address for your online brand.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                  Store Display Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Apex Threads, Silk & Stone, Luxe Aura"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-colors"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                  Store Web Address (Slug)
                </label>
                <div className="flex rounded-xl border border-slate-700 bg-slate-950 overflow-hidden focus-within:border-emerald-500 focus-within:ring-1 focus-within:ring-emerald-500">
                  <span className="bg-slate-900 px-3.5 py-3 text-xs text-slate-400 font-mono flex items-center border-r border-slate-800">
                    zedhub.store/s/
                  </span>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => {
                      setSlugModified(true);
                      setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-"));
                    }}
                    placeholder="my-store"
                    className="w-full bg-transparent px-3 py-3 text-sm text-white font-mono placeholder-slate-500 focus:outline-none"
                    required
                  />
                </div>

                {/* Slug Validation Feedback */}
                {slug.length >= 2 && (
                  <div className="mt-2 text-xs flex items-center gap-1.5">
                    {slugStatus === "checking" && (
                      <span className="text-slate-400 animate-pulse">Checking availability...</span>
                    )}
                    {slugStatus === "available" && (
                      <span className="text-emerald-400 font-medium flex items-center gap-1">
                        ✓ {slugMessage}
                      </span>
                    )}
                    {slugStatus === "unavailable" && (
                      <span className="text-red-400 font-medium flex items-center gap-1">
                        ✕ {slugMessage}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                    Industry Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="Fashion & Apparel">Fashion & Apparel</option>
                    <option value="Shoes & Footwear">Shoes & Footwear</option>
                    <option value="Electronics & Gadgets">Electronics & Gadgets</option>
                    <option value="Beauty, Fragrance & Skin">Beauty & Fragrance</option>
                    <option value="Jewelry & Accessories">Jewelry & Accessories</option>
                    <option value="Food & Specialty Grocery">Food & Specialty Grocery</option>
                    <option value="General Retail">General Retail</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                    Primary Currency
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="PKR Rs.">PKR — Pakistan Rupee (Rs.)</option>
                    <option value="USD $">USD — US Dollar ($)</option>
                    <option value="AED">AED — UAE Dirham</option>
                    <option value="SAR">SAR — Saudi Riyal</option>
                    <option value="INR ₹">INR — Indian Rupee (₹)</option>
                    <option value="GBP £">GBP — British Pound (£)</option>
                    <option value="EUR €">EUR — Euro (€)</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <button
                  type="button"
                  disabled={!storeName.trim() || slugStatus !== "available"}
                  onClick={() => setStep(2)}
                  className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:pointer-events-none text-slate-950 font-bold text-sm transition-all shadow-lg shadow-emerald-500/20 flex items-center gap-2"
                >
                  Continue to Contact & Brand →
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: Contact & Brand Settings */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-white">Contact & WhatsApp Orders</h1>
                <p className="text-slate-400 text-sm mt-1">
                  Connect your WhatsApp business number for instant 1-click customer checkouts.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                  Official WhatsApp Contact Number
                </label>
                <input
                  type="tel"
                  placeholder="+92 300 1234567"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-colors"
                />
                <p className="text-[11px] text-slate-400 mt-1.5">
                  Customers can tap "Order via WhatsApp" on product pages to place orders directly into your chat.
                </p>
              </div>

              {/* Starter Products Option */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={seedStarterData}
                    onChange={(e) => setSeedStarterData(e.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500 focus:ring-offset-slate-900"
                  />
                  <div>
                    <span className="text-sm font-semibold text-white">Seed with starter catalog & categories</span>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Recommended: Pre-populates your store with 2 categories ("New Arrivals", "Best Sellers") and 3 sample products with ready-to-sell descriptions so your storefront looks great right away.
                    </p>
                  </div>
                </label>
              </div>

              <div className="pt-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors"
                >
                  ← Back to Store Details
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-all shadow-lg shadow-emerald-500/20"
                >
                  Continue to Credentials →
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Account Credentials & Launch */}
          {step === 3 && (
            <form onSubmit={handleLaunch} className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-white">Create Owner Credentials</h1>
                <p className="text-slate-400 text-sm mt-1">
                  You will use these credentials to log in to your ZedHub merchant dashboard and Android app.
                </p>
              </div>

              {/* Review Pill */}
              <div className="rounded-xl border border-emerald-900/60 bg-emerald-950/20 p-3.5 flex items-center justify-between text-xs">
                <div>
                  <span className="text-slate-400">Launching:</span>{" "}
                  <strong className="text-white">{storeName}</strong>
                </div>
                <div className="font-mono text-emerald-400">
                  /s/{slug}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                  Owner Email Address
                </label>
                <input
                  type="email"
                  placeholder="owner@yourbrand.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                  Secure Password
                </label>
                <input
                  type="password"
                  placeholder="••••••••"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-colors"
                />
                <p className="text-[11px] text-slate-500 mt-1">Minimum 6 characters.</p>
              </div>

              {isSubmitting && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-4 text-center">
                  <div className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-emerald-400 border-t-transparent mb-2" />
                  <p className="text-xs text-emerald-300 font-medium">{creationStepMsg}</p>
                </div>
              )}

              <div className="pt-4 flex items-center justify-between">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setStep(2)}
                  className="text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors"
                >
                  ← Back
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !email.trim() || password.length < 6}
                  className="px-8 py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 disabled:opacity-40 disabled:pointer-events-none text-slate-950 font-bold text-sm transition-all shadow-xl shadow-emerald-500/25 flex items-center gap-2"
                >
                  {isSubmitting ? "Launching Store..." : "🚀 Launch My Store Free"}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Value Prop Badges */}
        <div className="mt-8 grid grid-cols-3 gap-3 text-center text-xs text-white/50">
          <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.08]">
            <span className="block text-emerald-400 font-bold text-sm mb-0.5">✦ Free Forever</span>
            First 300 Early Access
          </div>
          <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.08]">
            <span className="block text-emerald-400 font-bold text-sm mb-0.5">60 Seconds</span>
            Auto Trax & Leopards
          </div>
          <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.08]">
            <span className="block text-emerald-400 font-bold text-sm mb-0.5">Zed AI</span>
            Urdu & English Voice
          </div>
        </div>
      </main>

      {/* Footer Credits */}
      <footer className="w-full px-6 py-6 border-t border-white/[0.06] bg-black/50 backdrop-blur-md z-20 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/50">
        <div>
          <span>Brought to you by </span>
          <strong className="text-white/90">Zedwix</strong>
          <span> • Created by </span>
          <strong className="text-white/90">Zain ul Abidin</strong>
        </div>

        <div className="flex items-center gap-5">
          <a
            href="https://wa.me/923215925249"
            target="_blank"
            rel="noreferrer"
            className="hover:text-emerald-400 transition-colors"
          >
            WhatsApp (+923215925249)
          </a>
          <a
            href="https://www.instagram.com/zedwix"
            target="_blank"
            rel="noreferrer"
            className="hover:text-emerald-400 transition-colors"
          >
            Instagram
          </a>
          <a
            href="https://www.linkedin.com/in/zedwix"
            target="_blank"
            rel="noreferrer"
            className="hover:text-emerald-400 transition-colors"
          >
            LinkedIn
          </a>
        </div>
      </footer>
    </div>
  );
}
