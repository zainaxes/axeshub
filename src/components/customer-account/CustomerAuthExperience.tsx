'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { sanitizeDigitsOnly } from '@/lib/validation/auth-inputs';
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
          text: data.message || 'Verification code sent to your email.',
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
    <div className="min-h-screen bg-[#f7f6f2] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link
          href={`/s/${storeSlug}`}
          className="text-xl font-semibold tracking-tight text-[#1a1917] hover:opacity-80 transition-opacity"
        >
          {storeName}
        </Link>
        <h2 className="mt-3 text-xl font-semibold tracking-tight text-[#1a1917]">
          {activeTab === 'register' ? 'Create customer account' : 'Sign in to your account'}
        </h2>
        <p className="mt-1 text-xs text-[#5c5952]">
          Manage orders, save delivery addresses, and sync your cart with {storeName}.
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-lg">
        <div className="bg-[#fdfcf9] py-8 px-6 sm:px-10 border border-[#e4e2da] rounded-lg space-y-6">
          {/* Network State Card Trigger */}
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
              <div className="flex border-b border-[#e4e2da]">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('register');
                    setOtpStep('request');
                    setMessage(null);
                  }}
                  className={`flex-1 pb-3 text-xs font-medium text-center border-b-2 transition-colors ${
                    activeTab === 'register'
                      ? 'border-[#1a1917] text-[#1a1917]'
                      : 'border-transparent text-[#68645b] hover:text-[#1a1917]'
                  }`}
                >
                  Create account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('login');
                    setOtpStep('request');
                    setMessage(null);
                  }}
                  className={`flex-1 pb-3 text-xs font-medium text-center border-b-2 transition-colors ${
                    activeTab === 'login'
                      ? 'border-[#1a1917] text-[#1a1917]'
                      : 'border-transparent text-[#68645b] hover:text-[#1a1917]'
                  }`}
                >
                  Sign in
                </button>
              </div>

              {/* Message Alerts */}
              {message && (
                <div
                  className={`p-3 rounded-md text-xs flex items-start gap-2.5 border ${
                    message.type === 'success'
                      ? 'bg-[#f0f7f2] text-[#166534] border-[#cfe5d5]'
                      : 'bg-[#fef2f2] text-[#991b1b] border-[#fecaca]'
                  }`}
                >
                  {message.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#15803d]" strokeWidth={1.5} />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#991b1b]" strokeWidth={1.5} />
                  )}
                  <span className="leading-relaxed">{message.text}</span>
                </div>
              )}

              {/* STEP 1: FORM INPUTS & REQUEST OTP */}
              {otpStep === 'request' && (
                <form onSubmit={handleRequestOtp} className="space-y-4">
                  {/* Register Fields */}
                  {activeTab === 'register' && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-[#1a1917] mb-1">
                            First name
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="Ali"
                            value={firstName}
                            onChange={(e) => setFirstName(e.target.value)}
                            className="w-full border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] rounded-md px-3 py-2 text-xs focus:border-[#1a1917] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#1a1917] mb-1">
                            Last name
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="Khan"
                            value={lastName}
                            onChange={(e) => setLastName(e.target.value)}
                            className="w-full border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] rounded-md px-3 py-2 text-xs focus:border-[#1a1917] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1a1917] mb-1">
                          Phone number
                        </label>
                        <input
                          type="tel"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          placeholder="03000000000"
                          value={phone}
                          onChange={(e) => setPhone(sanitizeDigitsOnly(e.target.value))}
                          className="w-full border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] rounded-md px-3 py-2 text-xs font-mono focus:border-[#1a1917] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#1a1917] mb-1">
                          Address
                        </label>
                        <input
                          type="text"
                          placeholder="Street address"
                          value={address1}
                          onChange={(e) => setAddress1(e.target.value)}
                          className="w-full border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] rounded-md px-3 py-2 text-xs focus:border-[#1a1917] focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <input
                            type="text"
                            placeholder="City"
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            className="w-full border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] rounded-md px-2.5 py-2 text-xs focus:border-[#1a1917] focus:outline-none"
                          />
                        </div>
                        <div>
                          <input
                            type="text"
                            placeholder="Province"
                            value={province}
                            onChange={(e) => setProvince(e.target.value)}
                            className="w-full border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] rounded-md px-2.5 py-2 text-xs focus:border-[#1a1917] focus:outline-none"
                          />
                        </div>
                        <div>
                          <input
                            type="text"
                            placeholder="Postal code"
                            value={postalCode}
                            onChange={(e) => setPostalCode(e.target.value)}
                            className="w-full border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] rounded-md px-2.5 py-2 text-xs font-mono focus:border-[#1a1917] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Email Input */}
                  <div>
                    <label className="block text-xs font-medium text-[#1a1917] mb-1">
                      Email address
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-2.5 w-4 h-4 text-[#68645b]" strokeWidth={1.5} />
                      <input
                        type="email"
                        required
                        placeholder="you@domain.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] rounded-md text-xs focus:border-[#1a1917] focus:outline-none"
                      />
                    </div>
                  </div>

                  {activeTab === 'register' && (
                    <label className="flex items-center gap-2 text-xs text-[#5c5952] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={marketingConsent}
                        onChange={(e) => setMarketingConsent(e.target.checked)}
                        className="rounded border-[#dcd9cf] accent-[#1a1917]"
                      />
                      <span>Email me with order tracking and collection updates</span>
                    </label>
                  )}

                  <button
                    type="submit"
                    disabled={loading || !email}
                    className="w-full py-2.5 px-4 bg-[#1a1917] hover:bg-[#2c2a27] text-[#fdfcf9] text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {loading ? (
                      'Requesting code...'
                    ) : (
                      <>
                        <span>Send 6-digit verification code</span>
                        <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* STEP 2: VERIFY 6-DIGIT CODE */}
              {otpStep === 'verify' && (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="text-xs font-medium text-[#1a1917]">
                        Enter 6-digit code
                      </label>
                      <button
                        type="button"
                        onClick={() => setOtpStep('request')}
                        className="text-xs text-[#1a1917] underline hover:text-[#5c5952]"
                      >
                        Change details
                      </button>
                    </div>

                    <div className="relative">
                      <KeyRound className="absolute left-3 top-3 w-4 h-4 text-[#68645b]" strokeWidth={1.5} />
                      <input
                        type="text"
                        maxLength={6}
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                        placeholder="••••••"
                        autoFocus
                        className="w-full pl-10 pr-3 py-2.5 text-lg font-mono tracking-widest bg-[#f7f6f2] border border-[#dcd9cf] text-[#1a1917] rounded-md focus:outline-none focus:border-[#1a1917] text-center tabular-nums"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || otpCode.length !== 6}
                    className="w-full py-2.5 px-4 bg-[#1a1917] hover:bg-[#2c2a27] text-[#fdfcf9] text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {loading ? (
                      'Verifying and signing in...'
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
                        <span>Verify and complete account</span>
                      </>
                    )}
                  </button>

                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={handleRequestOtp}
                      disabled={loading}
                      className="text-xs text-[#5c5952] hover:text-[#1a1917] underline"
                    >
                      Didn&apos;t receive a code? Resend
                    </button>
                  </div>
                </form>
              )}
            </>
          )}

          {/* Footer Security Guarantee */}
          <div className="border-t border-[#e4e2da] pt-4 flex items-center justify-center gap-2 text-[11px] text-[#5c5952]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#15803d]" strokeWidth={1.5} />
            <span>Encrypted store customer account verification</span>
          </div>
        </div>
      </div>
    </div>
  );
}
