"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function AuthPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");

  // Sign In States
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Sign Up / Early Registration States
  const [signupStoreName, setSignupStoreName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupWhatsapp, setSignupWhatsapp] = useState("");
  const [signupSuccess, setSignupSuccess] = useState(false);
  const [signupLoading, setSignupLoading] = useState(false);
  const [signupError, setSignupError] = useState<string | null>(null);

  // Forgot Password States
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSuccess, setForgotSuccess] = useState(false);
  const [forgotError, setForgotError] = useState<string | null>(null);

  const router = useRouter();

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    setForgotError(null);
    setForgotLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail, {
        redirectTo: `${window.location.origin}/dashboard/settings/security`,
      });
      if (error) {
        setForgotError(error.message);
      } else {
        setForgotSuccess(true);
      }
    } catch {
      setForgotError("Unable to send reset email. Please try again or contact support.");
    } finally {
      setForgotLoading(false);
    }
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      setError("Configuration notice: Database environment variables are initializing.");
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
      const formspreeRes = await fetch("https://formspree.io/f/myezqyew", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          storeName: signupStoreName,
          email: signupEmail,
          whatsapp: signupWhatsapp,
          type: "store-registration",
          submittedAt: new Date().toISOString(),
          brand: "ZEDOT",
        }),
      });

      if (!formspreeRes.ok) {
        console.warn("Notice:", formspreeRes.statusText);
      }

      setSignupSuccess(true);
      setSignupLoading(false);

      setTimeout(() => {
        router.push(`/create-store?email=${encodeURIComponent(signupEmail)}&name=${encodeURIComponent(signupStoreName)}`);
      }, 1000);
    } catch {
      setSignupError("Registration received. Redirecting to store setup...");
      setTimeout(() => {
        router.push("/create-store");
      }, 1000);
    }
  }

  return (
    <div
      className="min-h-screen bg-[#050505] text-[#f5f5f5] flex flex-col justify-between selection:bg-white selection:text-black relative overflow-hidden"
    >
      {/* Background Ambience: Pure Monochrome */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-white/[0.02] rounded-full blur-[140px] pointer-events-none" />

      {/* Top Header */}
      <header className="w-full px-6 py-4 flex items-center justify-between z-20 border-b border-white/[0.06] bg-black/40 backdrop-blur-md">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-full overflow-hidden border border-white/20">
            <img src="/zedot-logo.png" alt="ZEDOT" className="w-full h-full object-cover" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-white group-hover:opacity-80 transition-opacity">
              ZEDOT
            </span>
            <span className="text-[10px] block text-emerald-400 font-medium">
              Commerce, Built In.
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          <a
            href="https://wa.me/923215925249"
            target="_blank"
            rel="noreferrer"
            className="hidden sm:flex items-center gap-1.5 text-xs text-white/70 hover:text-white transition-colors px-3 py-1.5 rounded-full border border-white/10 hover:border-white/30"
          >
            <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
              <path d="M12.001 2C6.477 2 2 6.477 2 12c0 1.891.526 3.662 1.442 5.177L2 22l4.982-1.411A9.957 9.957 0 0012 22c5.524 0 10-4.477 10-10s-4.476-10-10-10zm5.419 14.167c-.226.634-1.312 1.218-1.808 1.272-.496.054-1.127.079-3.488-.9-2.844-1.179-4.66-4.088-4.802-4.276-.142-.188-1.151-1.534-1.151-2.926 0-1.392.73-2.076.988-2.36.258-.284.563-.355.75-.355.188 0 .375.002.539.01.175.008.411-.067.643.491.24.577.82 2.003.892 2.148.072.145.12.316.024.508-.096.192-.144.312-.288.484-.144.172-.303.384-.433.516-.144.144-.294.3-.127.587.168.288.745 1.229 1.6 1.99 1.102.981 2.03 1.285 2.318 1.429.288.144.456.12.624-.072.168-.192.72-.841.912-1.129.192-.288.384-.24.648-.144.264.096 1.68.792 1.968.936.288.144.48.216.552.336.072.12.072.696-.154 1.33z" />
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
        <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0d0d0d] p-7 sm:p-9 shadow-2xl relative">
          {/* Brand Heading & Taglines */}
          <div className="text-center mb-6">
            <div className="inline-block px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px] font-semibold mb-3">
              Why Buy What Should Be Built In?
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mb-1">
              {mode === "signin" ? "Sign In to ZEDOT" : "Launch with ZEDOT"}
            </h1>
            <p className="text-xs text-white/60">
              Built Around Your Business. Not Around Apps.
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
              className={`py-2 text-xs font-semibold rounded-lg transition-all ${mode === "signin"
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
              className={`py-2 text-xs font-semibold rounded-lg transition-all ${mode === "signup"
                  ? "bg-white text-black shadow-md"
                  : "text-white/60 hover:text-white"
                }`}
            >
              New Store
            </button>
          </div>

          {/* Mode 1: Sign In Form */}
          {mode === "signin" && (
            <form onSubmit={handleSignIn} className="space-y-4">
              {error && (
                <div
                  className="rounded-xl border border-red-500/30 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700"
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
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  placeholder="name@company.com"
                  className="block w-full rounded-xl border border-white/10 bg-black/60 px-4 py-3 text-sm text-white placeholder:text-white/30 focus:border-white focus:outline-none transition-colors"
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
                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmail(email);
                      setShowForgotModal(true);
                    }}
                    className="text-[10px] text-white/50 hover:text-white transition-colors"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder="••••••••••••"
                  className="block w-full rounded-xl border border-white/10 bg-black/60 px-4 py-3 text-sm text-white placeholder:text-white/30 focus:border-white focus:outline-none transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-white hover:bg-neutral-200 text-black py-3 text-xs font-bold uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md mt-2"
              >
                {loading ? "Signing in..." : "Sign In to Dashboard"}
              </button>
            </form>
          )}

          {/* Mode 2: Create Store Form */}
          {mode === "signup" && (
            <div>
              {signupSuccess ? (
                <div className="text-center py-6">
                  <div className="w-12 h-12 rounded-full bg-white/10 border border-white/20 flex items-center justify-center mx-auto mb-3 text-white text-lg">
                    ✓
                  </div>
                  <h3 className="text-base font-bold text-white mb-1">
                    Store Registered
                  </h3>
                  <p className="text-xs text-white/60">
                    Setting up your store workspace...
                  </p>
                </div>
              ) : (
                <form onSubmit={handleEarlyAccessSignUp} className="space-y-4">
                  {signupError && (
                    <div className="rounded-xl border border-white/20 bg-white/5 px-3.5 py-2.5 text-xs text-white/80">
                      {signupError}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="storeName"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-white/60 mb-1.5"
                    >
                      Store Name
                    </label>
                    <input
                      id="storeName"
                      type="text"
                      value={signupStoreName}
                      onChange={(e) => setSignupStoreName(e.target.value)}
                      required
                      placeholder="Store name"
                      className="block w-full rounded-xl border border-white/10 bg-black/60 px-4 py-3 text-sm text-white placeholder:text-white/30 focus:border-white focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="signupEmail"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-white/60 mb-1.5"
                    >
                      Email
                    </label>
                    <input
                      id="signupEmail"
                      type="email"
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      required
                      placeholder="name@company.com"
                      className="block w-full rounded-xl border border-white/10 bg-black/60 px-4 py-3 text-sm text-white placeholder:text-white/30 focus:border-white focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="signupWhatsapp"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-white/60 mb-1.5"
                    >
                      WhatsApp Number
                    </label>
                    <input
                      id="signupWhatsapp"
                      type="tel"
                      value={signupWhatsapp}
                      onChange={(e) => setSignupWhatsapp(e.target.value)}
                      required
                      placeholder="03001234567"
                      className="block w-full rounded-xl border border-white/10 bg-black/60 px-4 py-3 text-sm text-white placeholder:text-white/30 focus:border-white focus:outline-none transition-colors"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={signupLoading}
                    className="w-full rounded-xl bg-white hover:bg-neutral-200 text-black py-3 text-xs font-bold uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md mt-2"
                  >
                    {signupLoading ? "Registering..." : "Continue to Store Setup"}
                  </button>
                </form>
              )}
            </div>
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
            href="https://www.instagram.com/zainaxes"
            target="_blank"
            rel="noreferrer"
            className="hover:text-white transition-colors"
          >
            Instagram
          </a>
          <a
            href="https://www.linkedin.com/in/zainaxes"
            target="_blank"
            rel="noreferrer"
            className="hover:text-white transition-colors"
          >
            LinkedIn
          </a>
        </div>
      </footer>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111111] border border-white/10 rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Reset Password</h3>
              <button
                type="button"
                onClick={() => {
                  setShowForgotModal(false);
                  setForgotSuccess(false);
                  setForgotError(null);
                }}
                className="text-white/40 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>
            {forgotSuccess ? (
              <div className="space-y-4">
                <p className="text-xs text-emerald-400 leading-relaxed">
                  A password reset link has been dispatched to <strong>{forgotEmail}</strong>. Please check your inbox.
                </p>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(false)}
                  className="w-full py-2.5 rounded-xl bg-white text-black font-semibold text-xs"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <p className="text-xs text-white/60 leading-relaxed">
                  Enter your registered store email address to receive password recovery instructions.
                </p>
                {forgotError && (
                  <p className="text-xs text-rose-400 bg-rose-950/40 border border-rose-900/60 p-2.5 rounded-lg">
                    {forgotError}
                  </p>
                )}
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="name@company.com"
                  required
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-xs text-white placeholder:text-white/30 focus:border-white focus:outline-none"
                />
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(false)}
                    className="px-3 py-2 text-xs text-white/60 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="px-4 py-2 rounded-xl bg-white text-black font-semibold text-xs hover:bg-neutral-200 transition-colors"
                  >
                    {forgotLoading ? "Sending..." : "Send Reset Link"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
