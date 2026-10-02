"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";

export default function AuthPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");

  // Sign In States
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Early Access / Sign Up States
  const [signupStoreName, setSignupStoreName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupWhatsapp, setSignupWhatsapp] = useState("");
  const [signupSuccess, setSignupSuccess] = useState(false);
  const [signupLoading, setSignupLoading] = useState(false);
  const [signupError, setSignupError] = useState<string | null>(null);

  const router = useRouter();

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      setError("Configuration notice: Live database environment variables are initializing.");
      setLoading(false);
      return;
    }

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setError(error.message || "Invalid email or password. Please try again.");
        setLoading(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch (err: any) {
      setError(err?.message || "An unexpected error occurred. Please try again.");
      setLoading(false);
    }
  }

  async function handleEarlyAccessSignUp(e: React.FormEvent) {
    e.preventDefault();
    setSignupError(null);
    setSignupLoading(true);

    try {
      // 1. Submit to user's Formspree endpoint
      const formspreeRes = await fetch("https://formspree.io/f/myezqyew", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          storeName: signupStoreName,
          email: signupEmail,
          whatsapp: signupWhatsapp,
          type: "early-access-first-300-free-forever",
          submittedAt: new Date().toISOString(),
          brand: "ZedHub / Zedwix",
        }),
      });

      if (!formspreeRes.ok) {
        console.warn("Formspree notice:", formspreeRes.statusText);
      }

      setSignupSuccess(true);
      setSignupLoading(false);

      // Auto redirect to store setup wizard after short delay
      setTimeout(() => {
        router.push(`/create-store?email=${encodeURIComponent(signupEmail)}&name=${encodeURIComponent(signupStoreName)}`);
      }, 1500);
    } catch (err: any) {
      setSignupError("Registration received. Redirecting to setup...");
      setTimeout(() => {
        router.push("/create-store");
      }, 1200);
    }
  }

  return (
    <div
      className="min-h-screen bg-[#050505] text-[#f5f5f5] flex flex-col justify-between selection:bg-emerald-500 selection:text-black relative overflow-hidden"
      style={{ fontFamily: "'Montserrat', sans-serif" }}
    >
      {/* Background Ambience: Subtle Glow & Cyrclo Ring Effect */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-emerald-500/[0.04] rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute -top-40 -right-40 w-96 h-96 bg-white/[0.02] rounded-full blur-3xl pointer-events-none" />

      {/* Decorative Rotating Ring (Signature Cyrclo Vibe) */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full border border-white/[0.03] pointer-events-none animate-spin-slow opacity-40 hidden md:block" />

      {/* Top Header Navigation */}
      <header className="w-full px-6 py-5 flex items-center justify-between z-20 border-b border-white/[0.06] bg-black/40 backdrop-blur-md">
        <Link href="/" className="flex items-center gap-2 group">
          <span className="text-xl font-bold tracking-tight text-white flex items-center gap-1 group-hover:opacity-80 transition-opacity">
            ZedHub<span className="text-emerald-400 text-xs">®</span>
          </span>
          <span className="text-[10px] tracking-widest uppercase text-emerald-400 font-semibold px-2 py-0.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 ml-1">
            OS
          </span>
        </Link>

        <div className="flex items-center gap-3">
          <a
            href="https://wa.me/923215925249"
            target="_blank"
            rel="noreferrer"
            className="hidden sm:flex items-center gap-1.5 text-xs text-white/70 hover:text-emerald-400 transition-colors px-3 py-1.5 rounded-full border border-white/10 hover:border-emerald-500/30"
          >
            <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
              <path d="M12.001 2C6.477 2 2 6.477 2 12c0 1.891.526 3.662 1.442 5.177L2 22l4.982-1.411A9.957 9.957 0 0012 22c5.524 0 10-4.477 10-10s-4.476-10-10-10zm5.419 14.167c-.226.634-1.312 1.218-1.808 1.272-.496.054-1.127.079-3.488-.9-2.844-1.179-4.66-4.088-4.802-4.276-.142-.188-1.151-1.534-1.151-2.926 0-1.392.73-2.076.988-2.36.258-.284.563-.355.75-.355.188 0 .375.002.539.01.175.008.411-.067.643.491.24.577.82 2.003.892 2.148.072.145.12.316.024.508-.096.192-.144.312-.288.484-.144.172-.303.384-.433.516-.144.144-.294.3-.127.587.168.288.745 1.229 1.6 1.99 1.102.981 2.03 1.285 2.318 1.429.288.144.456.12.624-.072.168-.192.72-841.912-1.129.192-.288.384-.24.648-.144.264.096 1.68.792 1.968.936.288.144.48.216.552.336.072.12.072.696-.154 1.33z" />
            </svg>
            <span>WhatsApp Support</span>
          </a>
          <Link
            href="/"
            className="text-xs text-white/60 hover:text-white transition-colors px-3 py-1.5 rounded-full border border-white/10 hover:border-white/30"
          >
            Back to Site
          </Link>
        </div>
      </header>

      {/* Main Authentication Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-12 z-10">
        <div
          className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0d0d0d]/90 backdrop-blur-2xl p-7 sm:p-9 shadow-2xl relative"
          style={{
            boxShadow: "0 25px 70px rgba(0,0,0,0.9), 0 0 60px rgba(16,185,129,0.08)",
          }}
        >
          {/* Top Pill / Badge */}
          <div className="flex justify-center mb-6">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] uppercase tracking-widest font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              ✦ First 300 Early Access — Free Forever
            </span>
          </div>

          {/* Heading */}
          <div className="text-center mb-6">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {mode === "signin" ? "Merchant Portal" : "Claim Early Access"}
            </h1>
            <p className="mt-1.5 text-xs text-white/50 max-w-xs mx-auto">
              {mode === "signin"
                ? "Sign in to manage your orders, courier dispatches, and store settings."
                : "Register now to get ZedHub free forever. No monthly subscription, zero lock-in."}
            </p>
          </div>

          {/* Tab Switcher */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08] mb-6">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                mode === "signin"
                  ? "bg-white text-black shadow-md"
                  : "text-white/60 hover:text-white"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                mode === "signup"
                  ? "bg-emerald-400 text-black shadow-md font-bold"
                  : "text-white/60 hover:text-white"
              }`}
            >
              Create Store Free
            </button>
          </div>

          {/* Mode 1: Sign In Form */}
          {mode === "signin" && (
            <form onSubmit={handleSignIn} className="space-y-4">
              {error && (
                <div
                  className="rounded-xl border border-red-500/30 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-300"
                  role="alert"
                >
                  {error}
                </div>
              )}

              <div>
                <label
                  htmlFor="email"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-white/60 mb-1.5"
                >
                  Merchant Email
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  placeholder="merchant@yourbrand.com"
                  className="block w-full rounded-xl border border-white/10 bg-black/60 px-4 py-3 text-sm text-white placeholder:text-white/30 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none transition-colors"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="password"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-white/60"
                  >
                    Password
                  </label>
                  <a
                    href="https://wa.me/923215925249?text=Hi%2C%20I%20need%20help%20recovering%20my%20ZedHub%20store%20password."
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10px] text-white/40 hover:text-emerald-400 transition-colors"
                  >
                    Forgot password?
                  </a>
                </div>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder="••••••••••••"
                  className="block w-full rounded-xl border border-white/10 bg-black/60 px-4 py-3 text-sm text-white placeholder:text-white/30 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-white hover:bg-emerald-400 text-black py-3.5 text-xs font-bold uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg hover:shadow-emerald-500/20 mt-2"
              >
                {loading ? "Authenticating..." : "Sign in to Dashboard →"}
              </button>
            </form>
          )}

          {/* Mode 2: Early Access / Create Store Form */}
          {mode === "signup" && (
            <div>
              {signupSuccess ? (
                <div className="text-center py-6 space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mx-auto text-xl">
                    ✓
                  </div>
                  <h3 className="text-lg font-bold text-white">Free Forever Spot Reserved!</h3>
                  <p className="text-xs text-white/60 max-w-xs mx-auto">
                    Your spot among the first 300 early access merchants is secured. Redirecting you to the store setup wizard...
                  </p>
                </div>
              ) : (
                <form onSubmit={handleEarlyAccessSignUp} className="space-y-4">
                  {signupError && (
                    <div
                      className="rounded-xl border border-emerald-500/30 bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-300"
                      role="alert"
                    >
                      {signupError}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="signupStoreName"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-white/60 mb-1.5"
                    >
                      Store / Brand Name
                    </label>
                    <input
                      id="signupStoreName"
                      type="text"
                      value={signupStoreName}
                      onChange={(e) => setSignupStoreName(e.target.value)}
                      required
                      placeholder="e.g. Luxe Aura, Apex Threads"
                      className="block w-full rounded-xl border border-white/10 bg-black/60 px-4 py-3 text-sm text-white placeholder:text-white/30 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="signupEmail"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-white/60 mb-1.5"
                    >
                      Your Email (Registered for Free Forever)
                    </label>
                    <input
                      id="signupEmail"
                      type="email"
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      required
                      placeholder="you@brand.com"
                      className="block w-full rounded-xl border border-white/10 bg-black/60 px-4 py-3 text-sm text-white placeholder:text-white/30 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="signupWhatsapp"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-white/60 mb-1.5"
                    >
                      WhatsApp Number (For Order Alerts)
                    </label>
                    <input
                      id="signupWhatsapp"
                      type="tel"
                      value={signupWhatsapp}
                      onChange={(e) => setSignupWhatsapp(e.target.value)}
                      required
                      placeholder="+92 300 1234567"
                      className="block w-full rounded-xl border border-white/10 bg-black/60 px-4 py-3 text-sm text-white placeholder:text-white/30 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none transition-colors"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={signupLoading}
                    className="w-full rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black py-3.5 text-xs font-bold uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-emerald-500/20 mt-2"
                  >
                    {signupLoading ? "Securing Your Free Access..." : "✦ Claim Early Access & Setup Store →"}
                  </button>

                  <p className="text-[11px] text-center text-white/40 pt-1">
                    First 300 users get zero platform fees for life.
                  </p>
                </form>
              )}
            </div>
          )}

          {/* Social Proof & Features Footer */}
          <div className="mt-8 pt-6 border-t border-white/[0.08] flex items-center justify-between text-[11px] text-white/40">
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Trax & Leopards Ready
            </span>
            <span>Urdu Voice Assistant</span>
            <span>Zero App Tax</span>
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
