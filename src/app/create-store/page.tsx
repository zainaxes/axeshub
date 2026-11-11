"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, ArrowRight, Check, X, Loader2 } from "lucide-react";
import { PasswordRulesChecklist } from "@/components/ui/password-rules-checklist";
import { isPasswordValid, sanitizeDigitsOnly } from "@/lib/validation/auth-inputs";

export default function CreateStorePage() {
  const router = useRouter();

  const [step, setStep] = useState<1 | 2 | 3>(1);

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

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [creationStepMsg, setCreationStepMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramName = params.get("name");
    const paramEmail = params.get("email");
    if (paramName && !storeName) setStoreName(paramName);
    if (paramEmail && !email) setEmail(paramEmail);
  }, []);

  useEffect(() => {
    if (!slugModified && storeName) {
      const generated = storeName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      setSlug(generated);
    }
  }, [storeName, slugModified]);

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
          setSlugMessage(
            `${data.slug}.${process.env.NEXT_PUBLIC_STORE_BASE_DOMAIN || "zainaxes.com"} is available`
          );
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
    setCreationStepMsg("Creating your store workspace");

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
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Store creation failed");
      }

      setCreationStepMsg("Signing in to dashboard");
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        console.warn("Auto-signin notice:", signInError.message);
      }

      setCreationStepMsg("Store created. Opening dashboard");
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
    <div className="min-h-screen bg-[#c8c2cf] text-[#101214] flex flex-col justify-between">
      {/* Top Bar */}
      <header className="border-b border-black/12 bg-[#101214] text-[#ffffff] sticky top-0 z-40 px-6 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-md overflow-hidden border border-white/15 bg-[#000000]">
            <img src="/axes-hub-logo.png" alt="Axes Hub" className="w-full h-full object-cover" />
          </span>
          <span className="text-[16px] font-medium tracking-[-0.01em] text-[#ffffff]">
            Axes Hub
          </span>
        </Link>

        <div className="flex items-center gap-3 text-xs">
          <span className="text-[#c8c2cf] hidden sm:inline">Already registered?</span>
          <Link
            href="/login"
            className="inline-flex items-center h-8 px-3 rounded-lg border border-white/15 bg-[#1b1e22] hover:bg-[#000000] text-[#ffffff] font-medium transition-colors"
          >
            Sign in
          </Link>
        </div>
      </header>

      {/* Main Wizard */}
      <main className="flex-1 max-w-xl w-full mx-auto px-4 py-12 flex flex-col justify-center">
        {/* Progress Steps */}
        <div className="mb-6">
          <div className="flex items-center justify-between text-xs font-medium mb-2 tabular-nums">
            <span className={step >= 1 ? "text-[#101214]" : "text-[#4e4b52]"}>1. Store identity</span>
            <span className={step >= 2 ? "text-[#101214]" : "text-[#4e4b52]"}>2. Order contact</span>
            <span className={step >= 3 ? "text-[#101214]" : "text-[#4e4b52]"}>3. Owner credentials</span>
          </div>
          <div className="h-1 w-full bg-black/15 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#101214] transition-[width] duration-300"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-black/12 bg-[#ffffff] p-6 sm:p-8 shadow-[0_8px_24px_rgba(16,18,20,0.08)]">
          {errorMsg && (
            <div className="mb-6 rounded-lg border border-[#fecaca] bg-[#fef2f2] p-3.5 text-xs text-[#991b1b]">
              {errorMsg}
            </div>
          )}

          {/* Step 1 */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-medium tracking-[-0.02em] text-[#101214]">
                  Name your store
                </h1>
                <p className="text-sm text-[#4e4b52] mt-1">
                  Set your store display name, web address, and base currency.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[13px] font-medium text-[#101214]">
                  Store display name
                </label>
                <input
                  type="text"
                  placeholder="Khaadi Pulse"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="w-full h-10 rounded-lg border border-black/15 bg-[#ffffff] px-3 text-sm text-[#101214] placeholder:text-[#9b989f] focus:border-[#101214] focus:outline-none"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[13px] font-medium text-[#101214]">
                  Store web address
                </label>
                <div className="flex h-10 rounded-lg border border-black/15 bg-[#ffffff] overflow-hidden focus-within:border-[#101214]">
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => {
                      setSlugModified(true);
                      setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-"));
                    }}
                    placeholder="my-store"
                    className="w-full bg-transparent px-3 text-sm text-[#101214] font-mono placeholder:text-[#9b989f] focus:outline-none"
                    required
                  />
                  <span className="bg-[#f3f3f3] px-3 text-xs text-[#4e4b52] font-mono flex items-center border-l border-black/12 shrink-0">
                    .{process.env.NEXT_PUBLIC_STORE_BASE_DOMAIN || "zainaxes.com"}
                  </span>
                </div>

                {slug.length >= 2 && (
                  <div className="mt-1.5 text-xs flex items-center gap-1.5">
                    {slugStatus === "checking" && (
                      <span className="text-[#65626a]">Checking availability</span>
                    )}
                    {slugStatus === "available" && (
                      <span className="text-[#006b6b] font-medium inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5 stroke-[1.5]" />
                        <span>{slugMessage}</span>
                      </span>
                    )}
                    {slugStatus === "unavailable" && (
                      <span className="text-[#991b1b] font-medium inline-flex items-center gap-1">
                        <X className="w-3.5 h-3.5 stroke-[1.5]" />
                        <span>{slugMessage}</span>
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[13px] font-medium text-[#101214]">
                    Industry category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full h-10 rounded-lg border border-black/15 bg-[#ffffff] px-3 text-sm text-[#101214] focus:border-[#101214] focus:outline-none"
                  >
                    <option value="Fashion & Apparel">Fashion &amp; Apparel</option>
                    <option value="Shoes & Footwear">Shoes &amp; Footwear</option>
                    <option value="Electronics & Gadgets">Electronics &amp; Gadgets</option>
                    <option value="Beauty, Fragrance & Skin">Beauty &amp; Fragrance</option>
                    <option value="Jewelry & Accessories">Jewelry &amp; Accessories</option>
                    <option value="Food & Specialty Grocery">Food &amp; Specialty Grocery</option>
                    <option value="General Retail">General Retail</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[13px] font-medium text-[#101214]">
                    Primary currency
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full h-10 rounded-lg border border-black/15 bg-[#ffffff] px-3 text-sm text-[#101214] focus:border-[#101214] focus:outline-none"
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

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  disabled={!storeName.trim() || slugStatus !== "available"}
                  onClick={() => setStep(2)}
                  className="h-10 px-5 rounded-lg bg-[#101214] hover:bg-[#000000] disabled:opacity-40 disabled:pointer-events-none text-[#ffffff] font-medium text-sm transition-colors duration-150 inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4 stroke-[1.5]" />
                </button>
              </div>
            </div>
          )}

          {/* Step 2 */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-medium tracking-[-0.02em] text-[#101214]">
                  Contact and WhatsApp orders
                </h1>
                <p className="text-sm text-[#4e4b52] mt-1">
                  Connect your WhatsApp business number for direct customer order confirmations.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[13px] font-medium text-[#101214]">
                  Official WhatsApp number
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="03001234567"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(sanitizeDigitsOnly(e.target.value))}
                  className="w-full h-10 rounded-lg border border-black/15 bg-[#ffffff] px-3 text-sm font-mono text-[#101214] placeholder:text-[#9b989f] focus:border-[#101214] focus:outline-none tabular-nums"
                />
                <p className="text-xs text-[#65626a]">
                  Customers can place WhatsApp orders directly from product pages.
                </p>
              </div>

              <div className="pt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4e4b52] hover:text-[#101214] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 stroke-[1.5]" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="h-10 px-5 rounded-lg bg-[#101214] hover:bg-[#000000] text-[#ffffff] font-medium text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4 stroke-[1.5]" />
                </button>
              </div>
            </div>
          )}

          {/* Step 3 */}
          {step === 3 && (
            <form onSubmit={handleLaunch} className="space-y-5">
              <div>
                <h1 className="text-2xl font-medium tracking-[-0.02em] text-[#101214]">
                  Owner credentials
                </h1>
                <p className="text-sm text-[#4e4b52] mt-1">
                  Use this account to sign in to your store dashboard.
                </p>
              </div>

              <div className="rounded-lg border border-black/10 bg-[#f3f3f3] px-3.5 py-2.5 flex items-center justify-between text-xs">
                <div>
                  <span className="text-[#65626a]">Store:</span>{" "}
                  <span className="font-medium text-[#101214]">{storeName}</span>
                </div>
                <div className="font-mono text-[#4e4b52]">/s/{slug}</div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[13px] font-medium text-[#101214]">
                  Owner email
                </label>
                <input
                  type="email"
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full h-10 rounded-lg border border-black/15 bg-[#ffffff] px-3 text-sm text-[#101214] placeholder:text-[#9b989f] focus:border-[#101214] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[13px] font-medium text-[#101214]">
                  Password
                </label>
                <input
                  type="password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full h-10 rounded-lg border border-black/15 bg-[#ffffff] px-3 text-sm text-[#101214] placeholder:text-[#9b989f] focus:border-[#101214] focus:outline-none"
                />
                <PasswordRulesChecklist password={password} />
              </div>

              {isSubmitting && (
                <div className="rounded-lg border border-black/10 bg-[#f3f3f3] p-3.5 flex items-center justify-center gap-2 text-xs text-[#101214]">
                  <Loader2 className="w-4 h-4 animate-spin stroke-[1.5]" />
                  <span>{creationStepMsg}</span>
                </div>
              )}

              <div className="pt-2 flex items-center justify-between">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4e4b52] hover:text-[#101214] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 stroke-[1.5]" />
                  <span>Back</span>
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !email.trim() || !isPasswordValid(password)}
                  className="h-10 px-6 rounded-lg bg-[#101214] hover:bg-[#000000] disabled:opacity-40 disabled:pointer-events-none text-[#ffffff] font-medium text-sm cursor-pointer transition-colors duration-150"
                >
                  {isSubmitting ? "Creating store" : "Launch store"}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full px-6 py-5 border-t border-black/12 bg-[#101214] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#9b989f]">
        <div>Axes Hub · Created by Zain ul Abidin</div>
        <div className="flex items-center gap-5">
          <Link
            href="/contact"
            className="hover:text-[#ffffff] transition-colors"
          >
            Support
          </Link>
          <a
            href="https://www.instagram.com/zainaxes"
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#ffffff] transition-colors"
          >
            Instagram
          </a>
          <a
            href="https://www.linkedin.com/in/zainaxes"
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#ffffff] transition-colors"
          >
            LinkedIn
          </a>
        </div>
      </footer>
    </div>
  );
}
