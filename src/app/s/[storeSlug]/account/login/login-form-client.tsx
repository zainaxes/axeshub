"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, KeyRound, ArrowRight, ShieldCheck, CheckCircle2, AlertCircle } from "lucide-react";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";

interface LoginFormClientProps {
  storeId: string;
  storeSlug: string;
  storeName: string;
  globalSettings: GlobalThemeSettings;
  redirectUrl: string;
}

export function LoginFormClient({
  storeId,
  storeSlug,
  storeName,
  globalSettings,
  redirectUrl,
}: LoginFormClientProps) {
  const router = useRouter();

  // Mode: "otp" (passwordless 6-digit code) vs "password"
  const [authMode, setAuthMode] = useState<"otp" | "password">("otp");
  const [otpStep, setOtpStep] = useState<"request" | "verify">("request");

  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // 1. Send 6-digit OTP code
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setLoading(true);
    setMessage(null);

    try {
      const res = await fetch("/api/storefront/auth/email-code/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeId, storeSlug, email }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        setMessage({ type: "error", text: data.error || data.message || "Failed to send code." });
      } else {
        setMessage({
          type: "success",
          text: data.message || "A 6-digit verification code has been sent to your email.",
        });
        setOtpStep("verify");
      }
    } catch {
      setMessage({ type: "error", text: "Network error. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  // 2. Verify 6-digit OTP code & sign in
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !otpCode) return;

    setLoading(true);
    setMessage(null);

    try {
      const res = await fetch("/api/storefront/auth/email-code/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeId, storeSlug, email, code: otpCode }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        setMessage({ type: "error", text: data.error || "Incorrect code. Please try again." });
      } else {
        setMessage({ type: "success", text: "Verified! Signing in..." });
        // Attempt cart merge if guest cart items exist in localStorage
        try {
          const rawGuestCart = localStorage.getItem(`cart_${storeId}`) || localStorage.getItem(`cart_${storeSlug}`);
          if (rawGuestCart) {
            const guestItems = JSON.parse(rawGuestCart);
            if (Array.isArray(guestItems) && guestItems.length > 0) {
              await fetch(`/api/storefront/cart/merge?storeSlug=${storeSlug}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ items: guestItems }),
              });
            }
          }
        } catch {}

        router.push(redirectUrl);
        router.refresh();
      }
    } catch {
      setMessage({ type: "error", text: "Verification failed. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  // 3. Password login / signup fallback
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;

    setLoading(true);
    setMessage(null);

    try {
      const endpoint = `/api/public/${storeSlug}/customers/profile`;
      const action = isSignUp ? "signup" : "login";

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          email,
          password,
          name: fullName || email.split("@")[0],
        }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        setMessage({ type: "error", text: data.error || "Authentication failed." });
      } else {
        setMessage({ type: "success", text: "Signed in successfully! Redirecting..." });
        router.push(redirectUrl);
        router.refresh();
      }
    } catch {
      setMessage({ type: "error", text: "Network error. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-[#f7f6f2] flex flex-col justify-center py-12 sm:px-6 lg:px-8"
      style={{
        fontFamily: globalSettings.typography.bodyFont,
        color: globalSettings.colors.text,
      }}
    >
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link
          href={`/s/${storeSlug}`}
          className="text-2xl font-semibold tracking-tight"
          style={{
            fontFamily: globalSettings.typography.headingFont,
            color: globalSettings.colors.primary,
          }}
        >
          {storeName}
        </Link>
        <h2 className="mt-3 text-xl font-semibold tracking-tight text-[#1a1917]">
          Customer account access
        </h2>
        <p className="mt-1 text-xs text-[#5c5952]">
          Sign in to view orders, manage addresses, and synchronize your cart across devices.
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-[#fdfcf9] py-8 px-6 sm:px-8 border border-[#e4e2da] rounded-lg">
          {/* Auth Method Selector Tabs */}
          <div className="flex border-b border-[#e4e2da] mb-6">
            <button
              type="button"
              onClick={() => {
                setAuthMode("otp");
                setMessage(null);
              }}
              className={`flex-1 pb-3 text-xs font-medium text-center border-b-2 transition-colors ${
                authMode === "otp"
                  ? "border-[#1a1917] text-[#1a1917]"
                  : "border-transparent text-[#68645b] hover:text-[#1a1917]"
              }`}
            >
              One-time code (OTP)
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode("password");
                setMessage(null);
              }}
              className={`flex-1 pb-3 text-xs font-medium text-center border-b-2 transition-colors ${
                authMode === "password"
                  ? "border-[#1a1917] text-[#1a1917]"
                  : "border-transparent text-[#68645b] hover:text-[#1a1917]"
              }`}
            >
              Password
            </button>
          </div>

          {/* Alert Message Banner */}
          {message && (
            <div
              className={`mb-5 p-3 rounded-md text-xs flex items-start gap-2.5 border ${
                message.type === "success"
                  ? "bg-[#f0f7f2] text-[#166534] border-[#cfe5d5]"
                  : "bg-[#fef2f2] text-[#991b1b] border-[#fecaca]"
              }`}
            >
              {message.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#15803d] mt-0.5" strokeWidth={1.5} />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-[#991b1b] mt-0.5" strokeWidth={1.5} />
              )}
              <div className="leading-relaxed">{message.text}</div>
            </div>
          )}

          {/* MODE 1: PASSWORDLESS EMAIL OTP */}
          {authMode === "otp" && (
            <div>
              {otpStep === "request" ? (
                <form onSubmit={handleRequestOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#1a1917] mb-1.5">
                      Email address
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-3 w-4 h-4 text-[#68645b]" strokeWidth={1.5} />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full pl-10 pr-3 py-2 text-sm bg-[#fdfcf9] border border-[#dcd9cf] text-[#1a1917] rounded-md focus:outline-none focus:border-[#1a1917]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || !email}
                    className="w-full py-2.5 px-4 text-xs font-medium text-white rounded-md transition-opacity hover:opacity-90 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    style={{ backgroundColor: globalSettings.colors.primary }}
                  >
                    <span>{loading ? "Sending code..." : "Send verification code"}</span>
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>

                  <p className="text-[11px] text-[#5c5952] text-center leading-normal">
                    We will send a 6-digit one-time code to your email. No password required.
                  </p>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="text-xs font-medium text-[#1a1917]">
                        6-digit code
                      </label>
                      <button
                        type="button"
                        onClick={() => setOtpStep("request")}
                        className="text-[11px] text-[#5c5952] hover:text-[#1a1917] underline"
                      >
                        Change email
                      </button>
                    </div>
                    <div className="relative">
                      <KeyRound className="absolute left-3 top-3 w-4 h-4 text-[#68645b]" strokeWidth={1.5} />
                      <input
                        type="text"
                        maxLength={6}
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ""))}
                        placeholder="123456"
                        autoFocus
                        className="w-full pl-10 pr-3 py-2 text-lg font-mono tracking-widest bg-[#f7f6f2] border border-[#dcd9cf] text-[#1a1917] rounded-md focus:outline-none focus:border-[#1a1917] text-center tabular-nums"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || otpCode.length !== 6}
                    className="w-full py-2.5 px-4 text-xs font-medium text-white rounded-md transition-opacity hover:opacity-90 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    style={{ backgroundColor: globalSettings.colors.primary }}
                  >
                    <span>{loading ? "Verifying..." : "Verify and sign in"}</span>
                    <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
                  </button>

                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={handleRequestOtp}
                      disabled={loading}
                      className="text-xs text-[#5c5952] hover:text-[#1a1917] underline cursor-pointer"
                    >
                      Didn&apos;t get a code? Resend
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* MODE 2: PASSWORD LOGIN / SIGN UP */}
          {authMode === "password" && (
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              {isSignUp && (
                <div>
                  <label className="block text-xs font-medium text-[#1a1917] mb-1.5">
                    Full name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ali Khan"
                    className="w-full px-3 py-2 text-sm bg-[#fdfcf9] border border-[#dcd9cf] text-[#1a1917] rounded-md focus:outline-none focus:border-[#1a1917]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#1a1917] mb-1.5">
                  Email address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 text-sm bg-[#fdfcf9] border border-[#dcd9cf] text-[#1a1917] rounded-md focus:outline-none focus:border-[#1a1917]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1a1917] mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 text-sm bg-[#fdfcf9] border border-[#dcd9cf] text-[#1a1917] rounded-md focus:outline-none focus:border-[#1a1917]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-xs font-medium text-white rounded-md transition-opacity hover:opacity-90 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: globalSettings.colors.primary }}
              >
                {loading
                  ? "Processing..."
                  : isSignUp
                  ? "Create account"
                  : "Sign in with password"}
              </button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setIsSignUp(!isSignUp)}
                  className="text-xs text-[#5c5952] hover:text-[#1a1917] underline cursor-pointer"
                >
                  {isSignUp
                    ? "Already have an account? Sign in"
                    : "Need an account? Create one"}
                </button>
              </div>
            </form>
          )}

          {/* Security Guarantee Strip */}
          <div className="mt-8 pt-6 border-t border-[#e4e2da] flex items-center justify-center gap-2 text-[11px] text-[#5c5952]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#15803d]" strokeWidth={1.5} />
            <span>Store-scoped customer authentication</span>
          </div>
        </div>
      </div>
    </div>
  );
}
