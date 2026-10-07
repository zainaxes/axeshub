"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
          setSlugMessage(`${data.slug}.zedot.store is available`);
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

      setCreationStepMsg("Authenticating session with ZEDOT...");
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (signInError) {
        console.warn("Auto-signin notice:", signInError.message);
      }

      setCreationStepMsg("Store launched. Redirecting to dashboard...");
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
      className="min-h-screen bg-[#050505] text-[#f5f5f5] flex flex-col justify-between selection:bg-white selection:text-black relative overflow-hidden"
      style={{ fontFamily: "'Montserrat', sans-serif" }}
    >
      {/* Background Ambience: Pure Monochrome */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-white/[0.02] rounded-full blur-[140px] pointer-events-none" />

      {/* Top Header */}
      <header className="border-b border-white/[0.06] bg-black/40 backdrop-blur-md sticky top-0 z-50 px-6 py-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-full overflow-hidden border border-white/20">
            <img src="/zedot-logo.png" alt="ZEDOT" className="w-full h-full object-cover" />
          </div>
          <div>
            <span className="font-bold text-lg tracking-tight text-white flex items-center gap-1 group-hover:opacity-80 transition-opacity">
              ZEDOT
            </span>
            <span className="text-[10px] block text-emerald-400 font-medium">
              Commerce, Built In.
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-4 text-xs">
          <span className="text-white/40 hidden sm:inline">Already registered?</span>
          <Link
            href="/login"
            className="px-3.5 py-1.5 rounded-full border border-white/10 hover:border-white/30 text-white/80 hover:text-white transition-colors font-medium text-xs"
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
            <span className={step >= 1 ? "text-white" : "text-neutral-500"}>1. Store Concept</span>
            <span className={step >= 2 ? "text-white" : "text-neutral-500"}>2. Contact & Brand</span>
            <span className={step >= 3 ? "text-white" : "text-neutral-500"}>3. Launch Credentials</span>
          </div>
          <div className="h-1 w-full bg-white/[0.08] rounded-full overflow-hidden">
            <div
              className="h-full bg-white transition-all duration-300"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>
        </div>

        {/* Wizard Card */}
        <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] backdrop-blur-xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
          {errorMsg && (
            <div className="mb-6 rounded-xl border border-red-500/30 bg-red-950/40 p-4 text-sm text-red-300">
              {errorMsg}
            </div>
          )}

          {/* STEP 1: Store Concept */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-white">Name Your Store</h1>
                <p className="text-white/50 text-sm mt-1">
                  Choose a name and web address for your online brand.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-white/60 mb-2">
                  Store Display Name
                </label>
                <input
                  type="text"
                  placeholder="Store name"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-black/60 px-4 py-3 text-sm text-white placeholder-white/30 focus:border-white focus:outline-none transition-colors"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-white/60 mb-2">
                  Store Web Address (Slug)
                </label>
                <div className="flex rounded-xl border border-white/10 bg-black/60 overflow-hidden focus-within:border-white transition-colors">
                  <span className="bg-white/5 px-3.5 py-3 text-xs text-white/40 font-mono flex items-center border-r border-white/10">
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
                    className="w-full bg-transparent px-3 py-3 text-sm text-white font-mono placeholder-white/30 focus:outline-none"
                    required
                  />
                </div>

                {/* Slug Validation Feedback */}
                {slug.length >= 2 && (
                  <div className="mt-2 text-xs flex items-center gap-1.5">
                    {slugStatus === "checking" && (
                      <span className="text-white/40 animate-pulse">Checking availability...</span>
                    )}
                    {slugStatus === "available" && (
                      <span className="text-white font-medium flex items-center gap-1">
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
                  <label className="block text-xs font-semibold uppercase tracking-wider text-white/60 mb-2">
                    Industry Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-black/60 px-3.5 py-3 text-sm text-white focus:border-white focus:outline-none transition-colors"
                  >
                    <option value="Fashion & Apparel" className="bg-[#111]">Fashion & Apparel</option>
                    <option value="Shoes & Footwear" className="bg-[#111]">Shoes & Footwear</option>
                    <option value="Electronics & Gadgets" className="bg-[#111]">Electronics & Gadgets</option>
                    <option value="Beauty, Fragrance & Skin" className="bg-[#111]">Beauty & Fragrance</option>
                    <option value="Jewelry & Accessories" className="bg-[#111]">Jewelry & Accessories</option>
                    <option value="Food & Specialty Grocery" className="bg-[#111]">Food & Specialty Grocery</option>
                    <option value="General Retail" className="bg-[#111]">General Retail</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-white/60 mb-2">
                    Primary Currency
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-black/60 px-3.5 py-3 text-sm text-white focus:border-white focus:outline-none transition-colors"
                  >
                    <option value="PKR Rs." className="bg-[#111]">PKR — Pakistan Rupee (Rs.)</option>
                    <option value="USD $" className="bg-[#111]">USD — US Dollar ($)</option>
                    <option value="AED" className="bg-[#111]">AED — UAE Dirham</option>
                    <option value="SAR" className="bg-[#111]">SAR — Saudi Riyal</option>
                    <option value="INR ₹" className="bg-[#111]">INR — Indian Rupee (₹)</option>
                    <option value="GBP £" className="bg-[#111]">GBP — British Pound (£)</option>
                    <option value="EUR €" className="bg-[#111]">EUR — Euro (€)</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <button
                  type="button"
                  disabled={!storeName.trim() || slugStatus !== "available"}
                  onClick={() => setStep(2)}
                  className="px-6 py-3 rounded-xl bg-white hover:bg-neutral-200 disabled:opacity-40 disabled:pointer-events-none text-black font-bold text-xs uppercase tracking-wider transition-all shadow-md flex items-center gap-2"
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
                <p className="text-white/50 text-sm mt-1">
                  Connect your WhatsApp business number for direct customer orders.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-white/60 mb-2">
                  Official WhatsApp Contact Number
                </label>
                <input
                  type="tel"
                  placeholder="03001234567"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-black/60 px-4 py-3 text-sm text-white placeholder-white/30 focus:border-white focus:outline-none transition-colors"
                />
                <p className="text-[11px] text-white/40 mt-1.5">
                  Customers can tap &quot;Order via WhatsApp&quot; on product pages to place orders directly into your chat.
                </p>
              </div>

              {/* Starter Products Option */}
              <div className="rounded-xl border border-white/10 bg-black/40 p-4">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={seedStarterData}
                    onChange={(e) => setSeedStarterData(e.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-white/20 bg-black text-white focus:ring-white"
                  />
                  <div>
                    <span className="text-sm font-semibold text-white">Seed with starter catalog & categories</span>
                    <p className="text-xs text-white/50 mt-0.5">
                      Pre-populates your store with starter categories and sample products so your storefront is ready immediately.
                    </p>
                  </div>
                </label>
              </div>

              <div className="pt-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs font-medium text-white/50 hover:text-white transition-colors"
                >
                  ← Back to Store Details
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-6 py-3 rounded-xl bg-white hover:bg-neutral-200 text-black font-bold text-xs uppercase tracking-wider transition-all shadow-md"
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
                <p className="text-white/50 text-sm mt-1">
                  You will use these credentials to log in to your ZEDOT merchant dashboard.
                </p>
              </div>

              {/* Review Pill */}
              <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 flex items-center justify-between text-xs">
                <div>
                  <span className="text-white/40">Launching:</span>{" "}
                  <strong className="text-white">{storeName}</strong>
                </div>
                <div className="font-mono text-white/80">
                  /s/{slug}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-white/60 mb-2">
                  Owner Email Address
                </label>
                <input
                  type="email"
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full rounded-xl border border-white/10 bg-black/60 px-4 py-3 text-sm text-white placeholder-white/30 focus:border-white focus:outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-white/60 mb-2">
                  Secure Password
                </label>
                <input
                  type="password"
                  placeholder="••••••••••••"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full rounded-xl border border-white/10 bg-black/60 px-4 py-3 text-sm text-white placeholder-white/30 focus:border-white focus:outline-none transition-colors"
                />
                <p className="text-[11px] text-white/40 mt-1">Minimum 6 characters.</p>
              </div>

              {isSubmitting && (
                <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-center">
                  <div className="inline-block animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent mb-2" />
                  <p className="text-xs text-white/80 font-medium">{creationStepMsg}</p>
                </div>
              )}

              <div className="pt-4 flex items-center justify-between">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setStep(2)}
                  className="text-xs font-medium text-white/50 hover:text-white transition-colors"
                >
                  ← Back
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !email.trim() || password.length < 6}
                  className="px-8 py-3.5 rounded-xl bg-white hover:bg-neutral-200 disabled:opacity-40 disabled:pointer-events-none text-black font-bold text-xs uppercase tracking-wider transition-all shadow-md flex items-center gap-2"
                >
                  {isSubmitting ? "Launching Store..." : "Launch Store"}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>

      {/* Footer Credits */}
      <footer className="w-full px-6 py-6 border-t border-white/[0.06] bg-black/50 backdrop-blur-md z-20 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/50">
        <div>
          <span>Powered by </span>
          <strong className="text-white">ZEDOT</strong>
          <span> • Created by </span>
          <strong className="text-white">Zain ul Abidin</strong>
        </div>

        <div className="flex items-center gap-5">
          <a
            href="https://wa.me/923215925249"
            target="_blank"
            rel="noreferrer"
            className="hover:text-white transition-colors flex items-center gap-1.5"
          >
            <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
              <path d="M12.001 2C6.477 2 2 6.477 2 12c0 1.891.526 3.662 1.442 5.177L2 22l4.982-1.411A9.957 9.957 0 0012 22c5.524 0 10-4.477 10-10s-4.476-10-10-10zm5.419 14.167c-.226.634-1.312 1.218-1.808 1.272-.496.054-1.127.079-3.488-.9-2.844-1.179-4.66-4.088-4.802-4.276-.142-.188-1.151-1.534-1.151-2.926 0-1.392.73-2.076.988-2.36.258-.284.563-.355.75-.355.188 0 .375.002.539.01.175.008.411-.067.643.491.24.577.82 2.003.892 2.148.072.145.12.316.024.508-.096.192-.144.312-.288.484-.144.172-.303.384-.433.516-.144.144-.294.3-.127.587.168.288.745 1.229 1.6 1.99 1.102.981 2.03 1.285 2.318 1.429.288.144.456.12.624-.072.168-.192.72-.841.912-1.129.192-.288.384-.24.648-.144.264.096 1.68.792 1.968.936.288.144.48.216.552.336.072.12.072.696-.154 1.33z" />
            </svg>
            <span>WhatsApp (+923215925249)</span>
          </a>
          <a
            href="https://www.instagram.com/zedwix"
            target="_blank"
            rel="noreferrer"
            className="hover:text-white transition-colors"
          >
            Instagram
          </a>
          <a
            href="https://www.linkedin.com/in/zedwix"
            target="_blank"
            rel="noreferrer"
            className="hover:text-white transition-colors"
          >
            LinkedIn
          </a>
        </div>
      </footer>
    </div>
  );
}
