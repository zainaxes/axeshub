"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  X,
  Loader2,
  Building2,
  ShieldCheck,
  Store,
} from "lucide-react";
import { PasswordRulesChecklist } from "@/components/ui/password-rules-checklist";
import { isPasswordValid, sanitizeDigitsOnly } from "@/lib/validation/auth-inputs";

export default function CreateStorePage() {
  const router = useRouter();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Step 1: Store Identity
  const [storeName, setStoreName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugModified, setSlugModified] = useState(false);
  const [slugStatus, setSlugStatus] = useState<"idle" | "checking" | "available" | "unavailable">("idle");
  const [slugMessage, setSlugMessage] = useState("");
  const [category, setCategory] = useState("Fashion & Apparel");
  const [currency, setCurrency] = useState("PKR Rs.");

  // Step 2: Contact
  const [whatsappNumber, setWhatsappNumber] = useState("");

  // Step 3: Bank Details & Checkout Payments
  const [bankName, setBankName] = useState("");
  const [accountTitle, setAccountTitle] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [iban, setIban] = useState("");
  const [raastId, setRaastId] = useState("");

  // Step 4: Owner Credentials (if not already logged in)
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [creationStepMsg, setCreationStepMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    async function checkAuth() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setCurrentUser(user);
        setEmail(user.email || "");
      }
      setAuthChecked(true);
    }
    checkAuth();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramName = params.get("name");
    const paramEmail = params.get("email");
    const paramPhone = params.get("phone");
    if (paramName && !storeName) setStoreName(paramName);
    if (paramEmail && !email) setEmail(paramEmail);
    if (paramPhone && !whatsappNumber) setWhatsappNumber(sanitizeDigitsOnly(paramPhone));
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

  async function handleLaunch(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setErrorMsg("");
    setIsSubmitting(true);
    setCreationStepMsg("Creating your store and isolated database space");

    try {
      const res = await fetch("/api/stores/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeName,
          slug,
          email,
          password: currentUser ? "LoggedInUserSessionPass!23" : password,
          currency,
          whatsappNumber,
          category,
          bankName,
          accountTitle,
          accountNumber,
          iban,
          raastId,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Store creation failed");
      }

      setCreationStepMsg("Setting up Appify theme and connecting pages");

      if (!currentUser) {
        setCreationStepMsg("Signing in to dashboard");
        const supabase = createClient();
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (signInError) {
          console.warn("Auto-signin notice:", signInError.message);
        }
      }

      setCreationStepMsg("Store ready. Opening dashboard");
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
    <div className="min-h-screen bg-[#FAFAFA] text-[#000000] flex flex-col justify-between font-sans">
      {/* Top Bar */}
      <header className="border-b border-[#E5E5E5] bg-white text-[#000000] sticky top-0 z-40 px-6 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-md overflow-hidden border border-[#E5E5E5] bg-black">
            <img src="/axes-hub-logo.png" alt="Axes Hub" className="w-full h-full object-cover" />
          </span>
          <span className="text-[16px] font-semibold tracking-[-0.01em] text-[#000000]">
            Axes Hub
          </span>
        </Link>

        <div className="flex items-center gap-3 text-xs">
          {currentUser ? (
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[#737373] hidden sm:inline">Logged in as</span>
              <span className="font-medium text-black bg-[#F5F5F5] border border-[#E5E5E5] px-2 py-0.5 rounded truncate max-w-[140px] sm:max-w-none">
                {currentUser.email}
              </span>
            </div>
          ) : (
            <>
              <span className="text-[#737373] hidden sm:inline">Already registered?</span>
              <Link
                href="/login"
                className="inline-flex items-center h-8 px-3 rounded-lg border border-[#E5E5E5] bg-white hover:bg-[#F5F5F5] text-[#000000] font-medium transition-colors"
              >
                Sign in
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Main Wizard */}
      <main className="flex-1 max-w-xl w-full mx-auto px-4 py-8 flex flex-col justify-center">
        {/* Progress Steps Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between text-[11px] sm:text-xs font-medium mb-2 tabular-nums">
            <span className={step >= 1 ? "text-black font-bold" : "text-[#737373]"}>
              1. Identity
            </span>
            <span className={step >= 2 ? "text-black font-bold" : "text-[#737373]"}>
              2. Contact
            </span>
            <span className={step >= 3 ? "text-black font-bold" : "text-[#737373]"}>
              3. Bank Details
            </span>
            <span className={step >= 4 ? "text-black font-bold" : "text-[#737373]"}>
              4. {currentUser ? "Review & Launch" : "Owner Account"}
            </span>
          </div>
          <div className="h-1.5 w-full bg-[#E5E5E5] rounded-full overflow-hidden">
            <div
              className="h-full bg-black transition-all duration-300"
              style={{ width: `${(step / 4) * 100}%` }}
            />
          </div>
        </div>

        {/* Card Container */}
        <div className="rounded-2xl border border-[#E5E5E5] bg-white p-6 sm:p-8 shadow-sm">
          {errorMsg && (
            <div className="mb-5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
              <X className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="leading-relaxed">{errorMsg}</div>
            </div>
          )}

          {/* STEP 1: Store Identity */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-[#000000]">
                  Name your brand
                </h1>
                <p className="text-sm text-[#737373] mt-1">
                  Choose a memorable name and your storefront address.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[13px] font-medium text-[#000000]">
                  Store name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Apex Apparel, Craft Studio"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="w-full h-10 rounded-lg border border-[#E5E5E5] bg-white px-3 text-sm text-[#000000] placeholder:text-[#A3A3A3] focus:border-black focus:outline-none"
                  autoFocus
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[13px] font-medium text-[#000000]">
                  Store web address
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#737373] font-mono pointer-events-none">
                    /s/
                  </span>
                  <input
                    type="text"
                    placeholder="store-address"
                    value={slug}
                    onChange={(e) => {
                      setSlugModified(true);
                      setSlug(
                        e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9-]+/g, "-")
                          .replace(/^-+|-+$/g, "")
                      );
                    }}
                    className="w-full h-10 rounded-lg border border-[#E5E5E5] bg-white pl-9 pr-8 text-sm font-mono text-[#000000] placeholder:text-[#A3A3A3] focus:border-black focus:outline-none"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center">
                    {slugStatus === "checking" && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#737373]" />
                    )}
                    {slugStatus === "available" && (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    )}
                    {slugStatus === "unavailable" && (
                      <X className="w-3.5 h-3.5 text-rose-600" />
                    )}
                  </span>
                </div>
                {slugMessage && (
                  <p
                    className={`text-xs ${
                      slugStatus === "available"
                        ? "text-emerald-700 font-medium"
                        : slugStatus === "unavailable"
                        ? "text-rose-600"
                        : "text-[#737373]"
                    }`}
                  >
                    {slugMessage}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[13px] font-medium text-[#000000]">
                    Industry category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full h-10 rounded-lg border border-[#E5E5E5] bg-white px-3 text-sm text-[#000000] focus:border-black focus:outline-none"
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
                  <label className="block text-[13px] font-medium text-[#000000]">
                    Primary currency
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full h-10 rounded-lg border border-[#E5E5E5] bg-white px-3 text-sm text-[#000000] focus:border-black focus:outline-none"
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
                  className="h-10 px-5 rounded-lg bg-black hover:bg-neutral-800 disabled:opacity-40 disabled:pointer-events-none text-white font-medium text-sm transition-colors duration-150 inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Continue to Contact</span>
                  <ArrowRight className="w-4 h-4 stroke-[1.5]" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: Contact */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-[#000000]">
                  Contact & order alerts
                </h1>
                <p className="text-sm text-[#737373] mt-1">
                  Connect your business phone number for order confirmations and courier notifications.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[13px] font-medium text-[#000000]">
                  Official phone number (digits only)
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="03001234567"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(sanitizeDigitsOnly(e.target.value))}
                  className="w-full h-10 rounded-lg border border-[#E5E5E5] bg-white px-3 text-sm font-mono text-[#000000] placeholder:text-[#A3A3A3] focus:border-black focus:outline-none tabular-nums"
                />
                <p className="text-xs text-[#737373]">
                  Used for instant customer WhatsApp order receipts and dispatch tracking links.
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] text-xs text-[#000000] space-y-1">
                <div className="font-semibold text-[#000000]">Built-in Shipping Engine</div>
                <p className="text-[#737373]">
                  AxesHub will automatically configure your domestic shipping zone: Standard delivery (Rs. 250) and Free Express Shipping on orders over Rs. 3,000.
                </p>
              </div>

              <div className="pt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#737373] hover:text-[#000000] cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5 stroke-[1.5]" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="h-10 px-5 rounded-lg bg-black hover:bg-neutral-800 text-white font-medium text-sm inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <span>Continue to Bank Details</span>
                  <ArrowRight className="w-4 h-4 stroke-[1.5]" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Store Bank Account Details */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 uppercase tracking-wider mb-1">
                  <Building2 className="w-4 h-4" />
                  Direct Bank & Raast Transfer Setup
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-[#000000]">
                  Your store bank account
                </h1>
                <p className="text-sm text-[#737373] mt-1">
                  Customers will see these exact bank details at checkout with an instant 1-click copy button and slip upload option.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-[13px] font-medium text-[#000000]">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Meezan Bank, HBL, Nayapay"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full h-10 rounded-lg border border-[#E5E5E5] bg-white px-3 text-sm text-[#000000] placeholder:text-[#A3A3A3] focus:border-black focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[13px] font-medium text-[#000000]">
                    Account Title
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Zain Ul Abidin / Apex Store"
                    value={accountTitle}
                    onChange={(e) => setAccountTitle(e.target.value)}
                    className="w-full h-10 rounded-lg border border-[#E5E5E5] bg-white px-3 text-sm text-[#000000] placeholder:text-[#A3A3A3] focus:border-black focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[13px] font-medium text-[#000000]">
                    Account Number
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 02010101234567"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    className="w-full h-10 rounded-lg border border-[#E5E5E5] bg-white px-3 text-sm font-mono text-[#000000] placeholder:text-[#A3A3A3] focus:border-black focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[13px] font-medium text-[#000000]">
                    IBAN (24 Characters)
                  </label>
                  <input
                    type="text"
                    placeholder="PK36MEZN0002010101234567"
                    value={iban}
                    onChange={(e) => setIban(e.target.value.toUpperCase())}
                    className="w-full h-10 rounded-lg border border-[#E5E5E5] bg-white px-3 text-sm font-mono uppercase text-[#000000] placeholder:text-[#A3A3A3] focus:border-black focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-[13px] font-medium text-[#000000]">
                    Raast ID (Instant Mobile Transfer)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 03001234567"
                    value={raastId}
                    onChange={(e) => setRaastId(e.target.value)}
                    className="w-full h-10 rounded-lg border border-[#E5E5E5] bg-white px-3 text-sm font-mono text-[#000000] placeholder:text-[#A3A3A3] focus:border-black focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] p-3 text-[11px] text-[#737373] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  You can leave this blank if you only offer Cash on Delivery (COD). You can update it anytime in Settings.
                </span>
              </div>

              <div className="pt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#737373] hover:text-[#000000] cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5 stroke-[1.5]" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="h-10 px-5 rounded-lg bg-black hover:bg-neutral-800 text-white font-medium text-sm inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4 stroke-[1.5]" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: Review / Credentials & Launch */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-medium tracking-[-0.02em] text-[#000000]">
                  {currentUser ? "Launch your store" : "Owner credentials"}
                </h1>
                <p className="text-sm text-[#1f1c24] mt-1">
                  {currentUser
                    ? `Your account (${currentUser.email}) will be assigned full owner privileges for this new store.`
                    : "Create your merchant master account to sign in to your store dashboard."}
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-4 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[#737373]">Store Name:</span>
                  <span className="font-bold text-[#000000]">{storeName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#737373]">Public Address:</span>
                  <span className="font-mono text-emerald-700 font-semibold">/s/{slug}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#737373]">Theme:</span>
                  <span className="font-semibold text-[#000000]">Appify (13 Connected Pages)</span>
                </div>
                {bankName && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#737373]">Bank Transfer:</span>
                    <span className="font-semibold text-[#000000]">{bankName} ({accountTitle})</span>
                  </div>
                )}
              </div>

              {!currentUser ? (
                <div className="space-y-4 pt-1">
                  <div className="space-y-1.5">
                    <label className="block text-[13px] font-medium text-[#000000]">
                      Owner email
                    </label>
                    <input
                      type="email"
                      placeholder="name@company.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="w-full h-10 rounded-lg border border-[#E5E5E5] bg-white px-3 text-sm text-[#000000] placeholder:text-[#A3A3A3] focus:border-black focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[13px] font-medium text-[#000000]">
                      Password
                    </label>
                    <input
                      type="password"
                      placeholder="Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="w-full h-10 rounded-lg border border-[#E5E5E5] bg-white px-3 text-sm text-[#000000] placeholder:text-[#A3A3A3] focus:border-black focus:outline-none"
                    />
                    <PasswordRulesChecklist password={password} />
                  </div>
                </div>
              ) : null}

              {isSubmitting && (
                <div className="rounded-lg border border-[#E5E5E5] bg-[#FAFAFA] p-3.5 flex items-center justify-center gap-2 text-xs text-[#000000]">
                  <Loader2 className="w-4 h-4 animate-spin stroke-[1.5]" />
                  <span>{creationStepMsg}</span>
                </div>
              )}

              <div className="pt-2 flex items-center justify-between">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#737373] hover:text-[#000000] cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5 stroke-[1.5]" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleLaunch()}
                  disabled={
                    isSubmitting ||
                    (!currentUser && (!email.trim() || !isPasswordValid(password)))
                  }
                  className="h-10 px-6 rounded-lg bg-black hover:bg-neutral-800 disabled:opacity-40 disabled:pointer-events-none text-white font-semibold text-sm cursor-pointer transition-colors duration-150 flex items-center gap-2"
                >
                  <Store className="w-4 h-4 stroke-[1.75]" />
                  <span>{isSubmitting ? "Creating store" : "Create store"}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full px-6 py-5 border-t border-[#E5E5E5] bg-white flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#737373]">
        <div>Axes Hub · Created by Zain ul Abidin</div>
        <div className="flex items-center gap-5">
          <Link href="/contact" className="hover:text-[#000000] transition-colors">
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
    </div>
  );
}
