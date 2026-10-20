'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Mail,
  KeyRound,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  WifiOff,
  User,
  Phone,
  MapPin,
  Building,
} from 'lucide-react';
import { NetworkStateCard, ErrorStateType } from '@/components/shopify-core-upgrade/feedback/NetworkStateCard';
import { GlobalThemeSettings } from '@/lib/theme-engine/types';

interface CustomerAuthExperienceProps {
  storeId: string;
  storeSlug: string;
  storeName: string;
  globalSettings: GlobalThemeSettings;
  redirectUrl: string;
}

export function CustomerAuthExperience({
  storeId,
  storeSlug,
  storeName,
  globalSettings,
  redirectUrl,
}: CustomerAuthExperienceProps) {
  const router = useRouter();

  // Mode: "login" vs "register"
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('register');
  const [otpStep, setOtpStep] = useState<'request' | 'verify'>('request');

  // Customer Account Fields (Shopify Parity)
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address1, setAddress1] = useState('');
  const [city, setCity] = useState('');
  const [province, setProvince] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [marketingConsent, setMarketingConsent] = useState(true);

  // OTP State
  const [otpCode, setOtpCode] = useState('');
  const [devCodeHint, setDevCodeHint] = useState<string | null>(null);

  // Network and Error States
  const [isOnline, setIsOnline] = useState(true);
  const [networkErrorState, setNetworkErrorState] = useState<ErrorStateType | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Monitor real browser network connection
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setNetworkErrorState(null);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setNetworkErrorState('no-internet');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnline(false);
      setNetworkErrorState('no-internet');
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Request 6-digit OTP
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    if (!navigator.onLine) {
      setNetworkErrorState('no-internet');
      return;
    }

    setLoading(true);
    setMessage(null);
    setNetworkErrorState(null);

    // Timeout guard for slow internet
    const timeoutId = setTimeout(() => {
      setNetworkErrorState('slow-connection');
    }, 6000);

    try {
      const res = await fetch('/api/storefront/auth/email-code/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId, storeSlug, email }),
      });

      clearTimeout(timeoutId);

      const data = await res.json();
      if (!res.ok || data.error) {
        setMessage({
          type: 'error',
          text: data.error || data.message || 'Failed to dispatch verification code.',
        });
      } else {
        setMessage({
          type: 'success',
          text: data.message || 'Verification code sent to your email from help.zyd@gmail.com.',
        });
        if (data.devOtpCode) {
          setDevCodeHint(data.devOtpCode);
        }
        setOtpStep('verify');
        setNetworkErrorState(null);
      }
    } catch (err) {
      clearTimeout(timeoutId);
      setNetworkErrorState('server-error');
    } finally {
      setLoading(false);
    }
  };

  // Verify OTP and persist profile details
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !otpCode) return;

    setLoading(true);
    setMessage(null);

    try {
      const res = await fetch('/api/storefront/auth/email-code/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId, storeSlug, email, code: otpCode }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        setMessage({ type: 'error', text: data.error || 'Incorrect code. Please check and retry.' });
      } else {
        setMessage({ type: 'success', text: 'Verified successfully! Saving customer profile...' });

        // Update profile if registering
        if (activeTab === 'register' && (firstName || lastName || phone || address1)) {
          try {
            const fullName = `${firstName} ${lastName}`.trim();
            await fetch(`/api/storefront/account?storeSlug=${storeSlug}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: fullName,
                phone: phone.trim() || null,
                marketing_opt_in: marketingConsent,
                shipping_address: address1
                  ? {
                      address1,
                      city,
                      province,
                      postal_code: postalCode,
                    }
                  : undefined,
              }),
            });
          } catch (patchErr) {
            console.warn('Profile sync patch notice:', patchErr);
          }
        }

        // Merge any guest cart
        try {
          const rawGuestCart =
            localStorage.getItem(`cart_${storeId}`) || localStorage.getItem(`cart_${storeSlug}`);
          if (rawGuestCart) {
            const guestItems = JSON.parse(rawGuestCart);
            if (Array.isArray(guestItems) && guestItems.length > 0) {
              await fetch(`/api/storefront/cart/merge?storeSlug=${storeSlug}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ items: guestItems }),
              });
            }
          }
        } catch {}

        router.push(redirectUrl);
        router.refresh();
      }
    } catch {
      setNetworkErrorState('server-error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f6f7] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link
          href={`/s/${storeSlug}`}
          className="text-2xl font-black tracking-wider text-[#202223] hover:opacity-80 transition"
        >
          {storeName}
        </Link>
        <h2 className="mt-3 text-xl font-bold tracking-tight text-[#202223]">
          {activeTab === 'register' ? 'Create Customer Account' : 'Sign In to Your Account'}
        </h2>
        <p className="mt-1 text-xs text-[#6d7175]">
          Manage orders, save delivery addresses, and sync your cart with {storeName}.
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-lg">
        <div className="bg-white py-8 px-6 sm:px-10 shadow-sm border border-[#e1e3e5] rounded-xl space-y-6">
          {/* Network State Card Trigger (If offline or error) */}
          {networkErrorState && (
            <NetworkStateCard
              type={networkErrorState}
              onRetry={() => {
                setNetworkErrorState(null);
                if (otpStep === 'verify') {
                  setOtpStep('request');
                }
              }}
            />
          )}

          {!networkErrorState && (
            <>
              {/* Account Mode Tabs */}
              <div className="flex border-b border-[#e1e3e5]">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('register');
                    setOtpStep('request');
                    setMessage(null);
                  }}
                  className={`flex-1 pb-3 text-xs font-bold uppercase tracking-wider text-center border-b-2 transition ${
                    activeTab === 'register'
                      ? 'border-[#008060] text-[#008060]'
                      : 'border-transparent text-[#6d7175] hover:text-[#202223]'
                  }`}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('login');
                    setOtpStep('request');
                    setMessage(null);
                  }}
                  className={`flex-1 pb-3 text-xs font-bold uppercase tracking-wider text-center border-b-2 transition ${
                    activeTab === 'login'
                      ? 'border-[#008060] text-[#008060]'
                      : 'border-transparent text-[#6d7175] hover:text-[#202223]'
                  }`}
                >
                  Sign In
                </button>
              </div>

              {/* Message Alerts */}
              {message && (
                <div
                  className={`p-3 rounded-lg text-xs flex items-start gap-2.5 ${
                    message.type === 'success'
                      ? 'bg-[#aee9d1]/40 text-[#005e46] border border-[#aee9d1]'
                      : 'bg-[#fed3d3]/40 text-[#8a1f11] border border-[#fed3d3]'
                  }`}
                >
                  {message.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#005e46]" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#8a1f11]" />
                  )}
                  <span className="leading-relaxed">{message.text}</span>
                </div>
              )}

              {/* STEP 1: FORM INPUTS & REQUEST OTP */}
              {otpStep === 'request' && (
                <form onSubmit={handleRequestOtp} className="space-y-4">
                  {/* Register Fields */}
                  {activeTab === 'register' && (
                    <div className="space-y-4 animate-in fade-in duration-200">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#202223] mb-1">
                            First Name
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="John"
                            value={firstName}
                            onChange={(e) => setFirstName(e.target.value)}
                            className="w-full border border-[#c9cccf] rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-[#458fff] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#202223] mb-1">
                            Last Name
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="Doe"
                            value={lastName}
                            onChange={(e) => setLastName(e.target.value)}
                            className="w-full border border-[#c9cccf] rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-[#458fff] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#202223] mb-1">
                          Phone Number
                        </label>
                        <input
                          type="tel"
                          placeholder="+1 (555) 000-0000"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="w-full border border-[#c9cccf] rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-[#458fff] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#202223] mb-1">
                          Address
                        </label>
                        <input
                          type="text"
                          placeholder="Street address or P.O. Box"
                          value={address1}
                          onChange={(e) => setAddress1(e.target.value)}
                          className="w-full border border-[#c9cccf] rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-[#458fff] focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <input
                            type="text"
                            placeholder="City"
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            className="w-full border border-[#c9cccf] rounded-lg px-2.5 py-2 text-xs focus:ring-2 focus:ring-[#458fff] focus:outline-none"
                          />
                        </div>
                        <div>
                          <input
                            type="text"
                            placeholder="State/Region"
                            value={province}
                            onChange={(e) => setProvince(e.target.value)}
                            className="w-full border border-[#c9cccf] rounded-lg px-2.5 py-2 text-xs focus:ring-2 focus:ring-[#458fff] focus:outline-none"
                          />
                        </div>
                        <div>
                          <input
                            type="text"
                            placeholder="Postal Code"
                            value={postalCode}
                            onChange={(e) => setPostalCode(e.target.value)}
                            className="w-full border border-[#c9cccf] rounded-lg px-2.5 py-2 text-xs focus:ring-2 focus:ring-[#458fff] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Email Input */}
                  <div>
                    <label className="block text-xs font-semibold text-[#202223] mb-1">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-2.5 w-4 h-4 text-[#6d7175]" />
                      <input
                        type="email"
                        required
                        placeholder="you@domain.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 border border-[#c9cccf] rounded-lg text-xs focus:ring-2 focus:ring-[#458fff] focus:outline-none"
                      />
                    </div>
                  </div>

                  {activeTab === 'register' && (
                    <label className="flex items-center gap-2 text-xs text-[#6d7175] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={marketingConsent}
                        onChange={(e) => setMarketingConsent(e.target.checked)}
                        className="rounded border-[#c9cccf] text-[#008060] focus:ring-[#008060]"
                      />
                      <span>Email me with news, order tracking, and exclusive discounts</span>
                    </label>
                  )}

                  <button
                    type="submit"
                    disabled={loading || !email}
                    className="w-full py-2.5 px-4 bg-[#008060] hover:bg-[#006e52] text-white text-xs font-semibold rounded-lg shadow-sm transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {loading ? (
                      'Requesting Code...'
                    ) : (
                      <>
                        <span>Send 6-Digit Verification Code</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* STEP 2: VERIFY 6-DIGIT CODE */}
              {otpStep === 'verify' && (
                <form onSubmit={handleVerifyOtp} className="space-y-4 animate-in fade-in duration-200">
                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="text-xs font-bold text-[#202223] uppercase tracking-wide">
                        Enter 6-Digit Code
                      </label>
                      <button
                        type="button"
                        onClick={() => setOtpStep('request')}
                        className="text-xs text-[#008060] hover:underline"
                      >
                        Change details
                      </button>
                    </div>

                    <div className="relative">
                      <KeyRound className="absolute left-3 top-3 w-4 h-4 text-[#6d7175]" />
                      <input
                        type="text"
                        maxLength={6}
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                        placeholder="••••••"
                        autoFocus
                        className="w-full pl-10 pr-3 py-2.5 text-lg font-mono tracking-widest bg-[#f6f6f7] border border-[#c9cccf] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#458fff] text-center"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || otpCode.length !== 6}
                    className="w-full py-2.5 px-4 bg-[#008060] hover:bg-[#006e52] text-white text-xs font-semibold rounded-lg shadow-sm transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {loading ? (
                      'Verifying & Logging In...'
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>Verify & Complete Account</span>
                      </>
                    )}
                  </button>

                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={handleRequestOtp}
                      disabled={loading}
                      className="text-xs text-[#6d7175] hover:text-[#202223] underline"
                    >
                      Didn&apos;t receive a code? Resend
                    </button>
                  </div>
                </form>
              )}
            </>
          )}

          {/* Footer Security Guarantee */}
          <div className="border-t border-[#e1e3e5] pt-4 flex items-center justify-center gap-2 text-[11px] text-[#6d7175]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#008060]" />
            <span>Encrypted store customer account verification</span>
          </div>
        </div>
      </div>
    </div>
  );
}
