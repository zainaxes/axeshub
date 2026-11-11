"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, MessageSquare, X } from "lucide-react";
import { sanitizeDigitsOnly } from "@/lib/validation/auth-inputs";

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
      setForgotError("Unable to send reset email. Please try again.");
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
        setError(error.message || "Invalid email or password.");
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
      const leadRes = await fetch("/api/marketing/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name: signupStoreName,
          email: signupEmail,
          message: signupWhatsapp ? `Early Access store signup | WhatsApp: ${signupWhatsapp}` : "Early Access store signup",
          interests: ["Free Early Access"],
          source: "/login",
        }),
      });

      if (!leadRes.ok) {
        console.warn("Lead capture notice:", leadRes.statusText);
      }

      setSignupSuccess(true);
      setSignupLoading(false);

      setTimeout(() => {
        router.push(
          `/create-store?email=${encodeURIComponent(signupEmail)}&name=${encodeURIComponent(signupStoreName)}`
        );
      }, 900);
    } catch {
      setSignupError("Redirecting to store setup.");
      setTimeout(() => {
        router.push(
          `/create-store?email=${encodeURIComponent(signupEmail)}&name=${encodeURIComponent(signupStoreName)}`
        );
      }, 900);
    }
  }

  return (
    <div className="min-h-screen bg-[#c8c2cf] text-[#101214] flex flex-col justify-between">
      {/* Top Bar */}
      <header className="w-full px-6 h-16 flex items-center justify-between border-b border-black/15 bg-[#ffffff]">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-md overflow-hidden border border-black/15 bg-[#f3f3f3]">
            <img src="/axes-hub-logo.png" alt="Axes Hub" className="w-full h-full object-cover" />
          </span>
          <span className="text-[16px] font-medium tracking-[-0.01em] text-[#101214]">
            Axes Hub
          </span>
        </Link>

        <div className="flex items-center gap-3">
          <Link
            href="/contact"
            className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-black/20 bg-[#ffffff] hover:bg-[#f3f3f3] text-xs font-medium text-[#4e4b52] hover:text-[#101214] transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5 stroke-[1.5]" />
            <span>Support</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center h-8 px-3 rounded-lg border border-black/20 bg-[#ffffff] hover:bg-[#f3f3f3] text-xs font-medium text-[#4e4b52] hover:text-[#101214] transition-colors"
          >
            Back to site
          </Link>
        </div>
      </header>

      {/* Main Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-black/15 bg-[#ffffff] p-6 sm:p-8 shadow-[0_8px_24px_rgba(16,18,20,0.08)]">
          <div className="mb-6 space-y-1.5">
            <h1 className="text-2xl font-medium tracking-[-0.02em] text-[#101214]">
              {mode === "signin" ? "Merchant sign in" : "Register a store"}
            </h1>
            <p className="text-sm text-[#4e4b52]">
              {mode === "signin"
                ? "Access your store dashboard, orders, and POS registers."
                : "Reserve your store name and continue to setup."}
            </p>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#f3f3f3] border border-black/10 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
              className={`h-8 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                mode === "signin"
                  ? "bg-[#ffffff] text-[#101214] border border-black/15"
                  : "text-[#4e4b52] hover:text-[#101214]"
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              className={`h-8 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                mode === "signup"
                  ? "bg-[#ffffff] text-[#101214] border border-black/15"
                  : "text-[#4e4b52] hover:text-[#101214]"
              }`}
            >
              New store
            </button>
          </div>

          {/* Mode 1: Sign In */}
          {mode === "signin" && (
            <form onSubmit={handleSignIn} className="space-y-4">
              {error && (
                <div
                  className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs text-[#991b1b]"
                  role="alert"
                >
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="email" className="block text-[13px] font-medium text-[#101214]">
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
                  className="block w-full h-10 rounded-lg border border-black/20 bg-[#ffffff] px-3 text-sm text-[#101214] placeholder:text-[#9b989f] focus:border-[#101214] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="password" className="block text-[13px] font-medium text-[#101214]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmail(email);
                      setShowForgotModal(true);
                    }}
                    className="text-xs text-[#4e4b52] hover:text-[#101214] cursor-pointer"
                  >
                    Forgot password
                  </button>
                </div>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder="Password"
                  className="block w-full h-10 rounded-lg border border-black/20 bg-[#ffffff] px-3 text-sm text-[#101214] placeholder:text-[#9b989f] focus:border-[#101214] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 rounded-lg bg-[#101214] hover:bg-[#000000] text-[#ffffff] text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors duration-150"
              >
                {loading ? "Signing in" : "Sign in to dashboard"}
              </button>
            </form>
          )}

          {/* Mode 2: Register Store */}
          {mode === "signup" && (
            <div>
              {signupSuccess ? (
                <div className="text-center py-6 space-y-2">
                  <div className="w-10 h-10 rounded-lg bg-[#006b6b]/10 border border-[#006b6b]/25 flex items-center justify-center mx-auto text-[#006b6b]">
                    <Check className="w-4 h-4 stroke-[1.5]" />
                  </div>
                  <h2 className="text-base font-medium text-[#101214]">Store registered</h2>
                  <p className="text-xs text-[#4e4b52]">Opening store setup.</p>
                </div>
              ) : (
                <form onSubmit={handleEarlyAccessSignUp} className="space-y-4">
                  {signupError && (
                    <div className="rounded-lg border border-black/15 bg-[#f3f3f3] px-3.5 py-2.5 text-xs text-[#101214]">
                      {signupError}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label htmlFor="storeName" className="block text-[13px] font-medium text-[#101214]">
                      Store name
                    </label>
                    <input
                      id="storeName"
                      type="text"
                      value={signupStoreName}
                      onChange={(e) => setSignupStoreName(e.target.value)}
                      required
                      placeholder="Khaadi Pulse"
                      className="block w-full h-10 rounded-lg border border-black/20 bg-[#ffffff] px-3 text-sm text-[#101214] placeholder:text-[#9b989f] focus:border-[#101214] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="signupEmail" className="block text-[13px] font-medium text-[#101214]">
                      Email
                    </label>
                    <input
                      id="signupEmail"
                      type="email"
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      required
                      placeholder="name@company.com"
                      className="block w-full h-10 rounded-lg border border-black/20 bg-[#ffffff] px-3 text-sm text-[#101214] placeholder:text-[#9b989f] focus:border-[#101214] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="signupWhatsapp" className="block text-[13px] font-medium text-[#101214]">
                      WhatsApp number
                    </label>
                    <input
                      id="signupWhatsapp"
                      type="tel"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={signupWhatsapp}
                      onChange={(e) => setSignupWhatsapp(sanitizeDigitsOnly(e.target.value))}
                      required
                      placeholder="03001234567"
                      className="block w-full h-10 rounded-lg border border-black/20 bg-[#ffffff] px-3 text-sm font-mono text-[#101214] placeholder:text-[#9b989f] focus:border-[#101214] focus:outline-none tabular-nums"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={signupLoading}
                    className="w-full h-10 rounded-lg bg-[#101214] hover:bg-[#000000] text-[#ffffff] text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors duration-150"
                  >
                    {signupLoading ? "Registering" : "Continue to store setup"}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full px-6 py-5 border-t border-black/15 bg-[#ffffff] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#65626a]">
        <div>
          <span>Axes Hub · Created by Zain ul Abidin</span>
        </div>

        <div className="flex items-center gap-5">
          <Link
            href="/contact"
            className="hover:text-[#101214] transition-colors"
          >
            Support
          </Link>
          <a
            href="https://www.instagram.com/zainaxes"
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#101214] transition-colors"
          >
            Instagram
          </a>
          <a
            href="https://www.linkedin.com/in/zainaxes"
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#101214] transition-colors"
          >
            LinkedIn
          </a>
        </div>
      </footer>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 bg-[#101214]/50 flex items-center justify-center p-4">
          <div className="bg-[#ffffff] border border-black/15 rounded-2xl p-6 max-w-sm w-full shadow-[0_8px_24px_rgba(16,18,20,0.16)] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-medium text-[#101214]">Reset password</h2>
              <button
                type="button"
                onClick={() => {
                  setShowForgotModal(false);
                  setForgotSuccess(false);
                  setForgotError(null);
                }}
                aria-label="Close dialog"
                className="p-1 rounded-md text-[#65626a] hover:text-[#101214] hover:bg-[#f3f3f3] cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>
            {forgotSuccess ? (
              <div className="space-y-4">
                <p className="text-xs text-[#006b6b] leading-relaxed">
                  A password reset link was sent to <strong>{forgotEmail}</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(false)}
                  className="w-full h-9 rounded-lg bg-[#101214] text-[#ffffff] font-medium text-xs cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <p className="text-xs text-[#4e4b52] leading-relaxed">
                  Enter your store owner email address to receive reset instructions.
                </p>
                {forgotError && (
                  <p className="text-xs text-[#991b1b] bg-[#fef2f2] border border-[#fecaca] p-2.5 rounded-lg">
                    {forgotError}
                  </p>
                )}
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="name@company.com"
                  required
                  className="w-full h-9 rounded-lg border border-black/20 bg-[#ffffff] px-3 text-xs text-[#101214] placeholder:text-[#9b989f] focus:border-[#101214] focus:outline-none"
                />
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(false)}
                    className="h-9 px-3 text-xs font-medium text-[#4e4b52] hover:text-[#101214] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="h-9 px-4 rounded-lg bg-[#101214] hover:bg-[#000000] text-[#ffffff] font-medium text-xs transition-colors cursor-pointer"
                  >
                    {forgotLoading ? "Sending" : "Send reset link"}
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
