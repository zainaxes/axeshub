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

  const [oauthLoading, setOauthLoading] = useState<"google" | "github" | null>(null);

  const router = useRouter();

  async function handleOAuthSignIn(provider: "google" | "github") {
    setError(null);
    setOauthLoading(provider);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/api/auth/callback`,
        },
      });

      if (error) {
        setError(error.message || `Unable to sign in with ${provider}.`);
        setOauthLoading(null);
      }
    } catch (err: any) {
      setError(err?.message || `Failed to connect with ${provider}.`);
      setOauthLoading(null);
    }
  }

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
    <div className="min-h-screen bg-[#c8c2cf] text-[#000000] flex flex-col justify-between">
      {/* Top Bar */}
      <header className="w-full px-6 h-16 flex items-center justify-between border-b border-black/15 bg-[#d6d1dc]">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-md overflow-hidden border border-black/15 bg-[#bbb4c4]">
            <img src="/axes-hub-logo.png" alt="Axes Hub" className="w-full h-full object-cover" />
          </span>
          <span className="text-[16px] font-medium tracking-[-0.01em] text-[#000000]">
            Axes Hub
          </span>
        </Link>

        <div className="flex items-center gap-3">
          <Link
            href="/contact"
            className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-black/20 bg-[#d6d1dc] hover:bg-[#bbb4c4] text-xs font-medium text-[#1f1c24] hover:text-[#000000] transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5 stroke-[1.5]" />
            <span>Support</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center h-8 px-3 rounded-lg border border-black/20 bg-[#d6d1dc] hover:bg-[#bbb4c4] text-xs font-medium text-[#1f1c24] hover:text-[#000000] transition-colors"
          >
            Back to site
          </Link>
        </div>
      </header>

      {/* Main Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-black/15 bg-[#d6d1dc] p-6 sm:p-8 shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
          <div className="mb-6 space-y-1.5">
            <h1 className="text-2xl font-medium tracking-[-0.02em] text-[#000000]">
              {mode === "signin" ? "Merchant sign in" : "Register a store"}
            </h1>
            <p className="text-sm text-[#1f1c24]">
              {mode === "signin"
                ? "Access your store dashboard, orders, and POS registers."
                : "Reserve your store name and continue to setup."}
            </p>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#bbb4c4] border border-black/10 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
              className={`h-8 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                mode === "signin"
                  ? "bg-[#d6d1dc] text-[#000000] border border-black/15"
                  : "text-[#1f1c24] hover:text-[#000000]"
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
                  ? "bg-[#d6d1dc] text-[#000000] border border-black/15"
                  : "text-[#1f1c24] hover:text-[#000000]"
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
                  className="rounded-lg border border-[#b98390] bg-[#dfc5cc] px-3.5 py-2.5 text-xs text-[#7f1d1d]"
                  role="alert"
                >
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="email" className="block text-[13px] font-medium text-[#000000]">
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
                  className="block w-full h-10 rounded-lg border border-black/20 bg-[#d6d1dc] px-3 text-sm text-[#000000] placeholder:text-[#3d3745] focus:border-[#000000] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="password" className="block text-[13px] font-medium text-[#000000]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmail(email);
                      setShowForgotModal(true);
                    }}
                    className="text-xs text-[#1f1c24] hover:text-[#000000] cursor-pointer"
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
                  className="block w-full h-10 rounded-lg border border-black/20 bg-[#d6d1dc] px-3 text-sm text-[#000000] placeholder:text-[#3d3745] focus:border-[#000000] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !!oauthLoading}
                className="w-full h-10 rounded-lg bg-[#1e3f20] hover:bg-[#142c16] text-[#e1dde7] text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors duration-150"
              >
                {loading ? "Signing in..." : "Sign in with Email"}
              </button>

              <div className="relative my-4 flex items-center justify-center">
                <div className="w-full border-t border-black/15" />
                <span className="bg-[#c8c2cf] px-2 text-[11px] uppercase tracking-wider text-[#3d3745]">
                  Or continue with
                </span>
                <div className="w-full border-t border-black/15" />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleOAuthSignIn("google")}
                  disabled={loading || !!oauthLoading}
                  className="flex h-10 items-center justify-center gap-2 rounded-lg border border-black/20 bg-[#d6d1dc] hover:bg-[#ece8f0] px-3 text-xs font-medium text-[#000000] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                  <span>{oauthLoading === "google" ? "Connecting..." : "Google"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOAuthSignIn("github")}
                  disabled={loading || !!oauthLoading}
                  className="flex h-10 items-center justify-center gap-2 rounded-lg border border-black/20 bg-[#d6d1dc] hover:bg-[#ece8f0] px-3 text-xs font-medium text-[#000000] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <svg className="w-4 h-4 shrink-0" fill="currentColor" viewBox="0 0 24 24">
                    <path
                      fillRule="evenodd"
                      clipRule="evenodd"
                      d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                    />
                  </svg>
                  <span>{oauthLoading === "github" ? "Connecting..." : "GitHub"}</span>
                </button>
              </div>
            </form>
          )}

          {/* Mode 2: Register Store */}
          {mode === "signup" && (
            <div>
              {signupSuccess ? (
                <div className="text-center py-6 space-y-2">
                  <div className="w-10 h-10 rounded-lg bg-[#c1d3c1] border border-[#87a987] flex items-center justify-center mx-auto text-[#1e3f20]">
                    <Check className="w-4 h-4 stroke-[1.5]" />
                  </div>
                  <h2 className="text-base font-medium text-[#000000]">Store registered</h2>
                  <p className="text-xs text-[#1f1c24]">Opening store setup.</p>
                </div>
              ) : (
                <form onSubmit={handleEarlyAccessSignUp} className="space-y-4">
                  {signupError && (
                    <div className="rounded-lg border border-black/15 bg-[#bbb4c4] px-3.5 py-2.5 text-xs text-[#000000]">
                      {signupError}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label htmlFor="storeName" className="block text-[13px] font-medium text-[#000000]">
                      Store name
                    </label>
                    <input
                      id="storeName"
                      type="text"
                      value={signupStoreName}
                      onChange={(e) => setSignupStoreName(e.target.value)}
                      required
                      placeholder="Khaadi Pulse"
                  className="block w-full h-10 rounded-lg border border-black/20 bg-[#d6d1dc] px-3 text-sm text-[#000000] placeholder:text-[#3d3745] focus:border-[#000000] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="signupEmail" className="block text-[13px] font-medium text-[#000000]">
                      Email
                    </label>
                    <input
                      id="signupEmail"
                      type="email"
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      required
                      placeholder="name@company.com"
                  className="block w-full h-10 rounded-lg border border-black/20 bg-[#d6d1dc] px-3 text-sm text-[#000000] placeholder:text-[#3d3745] focus:border-[#000000] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="signupWhatsapp" className="block text-[13px] font-medium text-[#000000]">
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
                      className="block w-full h-10 rounded-lg border border-black/20 bg-[#d6d1dc] px-3 text-sm font-mono text-[#000000] placeholder:text-[#3d3745] focus:border-[#000000] focus:outline-none tabular-nums"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={signupLoading}
                className="w-full h-10 rounded-lg bg-[#1e3f20] hover:bg-[#142c16] text-[#e1dde7] text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors duration-150"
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
      <footer className="w-full px-6 py-5 border-t border-black/15 bg-[#d6d1dc] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#3d3745]">
        <div>
          <span>Axes Hub · Created by Zain ul Abidin</span>
        </div>

        <div className="flex items-center gap-5">
          <Link
            href="/contact"
            className="hover:text-[#000000] transition-colors"
          >
            Support
          </Link>
          <a
            href="https://www.instagram.com/zainaxes"
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#000000] transition-colors"
          >
            Instagram
          </a>
          <a
            href="https://www.linkedin.com/in/zainaxes"
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#000000] transition-colors"
          >
            LinkedIn
          </a>
        </div>
      </footer>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 bg-[#000000]/50 flex items-center justify-center p-4">
          <div className="bg-[#d6d1dc] border border-black/15 rounded-2xl p-6 max-w-sm w-full shadow-[0_8px_24px_rgba(0,0,0,0.16)] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-medium text-[#000000]">Reset password</h2>
              <button
                type="button"
                onClick={() => {
                  setShowForgotModal(false);
                  setForgotSuccess(false);
                  setForgotError(null);
                }}
                aria-label="Close dialog"
                className="p-1 rounded-md text-[#3d3745] hover:text-[#000000] hover:bg-[#bbb4c4] cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>
            {forgotSuccess ? (
              <div className="space-y-4">
                <p className="text-xs text-[#1e3f20] leading-relaxed">
                  A password reset link was sent to <strong>{forgotEmail}</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(false)}
                  className="w-full h-9 rounded-lg bg-[#1e3f20] text-[#e1dde7] font-medium text-xs cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <p className="text-xs text-[#1e3f20] leading-relaxed">
                  Enter your store owner email address to receive reset instructions.
                </p>
                {forgotError && (
                  <p className="text-xs text-[#7f1d1d] bg-[#dfc5cc] border border-[#b98390] p-2.5 rounded-lg">
                    {forgotError}
                  </p>
                )}
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="name@company.com"
                  required
                  className="w-full h-9 rounded-lg border border-black/20 bg-[#d6d1dc] px-3 text-xs text-[#000000] placeholder:text-[#3d3745] focus:border-[#000000] focus:outline-none"
                />
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(false)}
                    className="h-9 px-3 text-xs font-medium text-[#1f1c24] hover:text-[#000000] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="h-9 px-4 rounded-lg bg-[#1e3f20] hover:bg-[#142c16] text-[#e1dde7] font-medium text-xs transition-colors cursor-pointer"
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
