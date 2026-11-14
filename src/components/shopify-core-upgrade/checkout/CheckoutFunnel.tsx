'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { CheckIcon, AlertCircleIcon } from '../icons/PolarisIcons';
import { OrderTimelineStepper } from './OrderTimelineStepper';
import type { StoreManualPaymentMethod } from '@/lib/settings/checkout-payment-types';
import { sanitizeDigitsOnly } from '@/lib/validation/auth-inputs';
import { Copy, Check, Upload, Building2, X as CloseIcon, Image as ImageIcon } from 'lucide-react';

export interface CheckoutCartItem {
  id: string;
  productId?: string;
  variantId?: string;
  name: string;
  variant?: string;
  price: number;
  quantity: number;
  imageUrl?: string;
}

export interface CheckoutShippingConfig {
  deliveryFee: number;
  freeShippingEnabled: boolean;
  freeShippingThreshold: number | null;
  estimatedDays: string;
}

export interface CheckoutInitialCustomer {
  email?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  address?: string;
  city?: string;
  postalCode?: string;
}

export interface CheckoutFunnelProps {
  storeSlug: string;
  storeName: string;
  initialItems?: CheckoutCartItem[];
  currencySymbol?: string;
  shippingConfig?: CheckoutShippingConfig;
  manualMethods?: StoreManualPaymentMethod[];
  initialCustomer?: CheckoutInitialCustomer;
}

export const CheckoutFunnel: React.FC<CheckoutFunnelProps> = ({
  storeSlug,
  storeName,
  initialItems,
  currencySymbol = 'PKR',
  shippingConfig = {
    deliveryFee: 250,
    freeShippingEnabled: true,
    freeShippingThreshold: 3000,
    estimatedDays: '2-4 Business Days',
  },
  manualMethods = [],
  initialCustomer,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  const [email, setEmail] = useState(initialCustomer?.email ?? '');
  const [firstName, setFirstName] = useState(initialCustomer?.firstName ?? '');
  const [lastName, setLastName] = useState(initialCustomer?.lastName ?? '');
  const [phone, setPhone] = useState(initialCustomer?.phone ?? '');
  const [address, setAddress] = useState(initialCustomer?.address ?? '');
  const [city, setCity] = useState(initialCustomer?.city ?? '');
  const [postalCode, setPostalCode] = useState(initialCustomer?.postalCode ?? '');

  const enabledManualMethods = manualMethods.filter((m) => m.is_enabled);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>(
    enabledManualMethods[0]?.type || 'cod'
  );

  const [cartItems, setCartItems] = useState<CheckoutCartItem[]>(initialItems || []);
  const [hydrated, setHydrated] = useState(Boolean(initialItems && initialItems.length > 0));

  const [discountCode, setDiscountCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountType: string;
    discountAmount: number;
  } | null>(null);
  const [discountError, setDiscountError] = useState('');
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    id: string;
    orderCode: string;
    orderNumber: number;
    paymentStatus?: string;
  } | null>(null);

  // Bank Transfer Payment Slip Upload State
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [receiptUploadError, setReceiptUploadError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const handleCopyText = (text: string, fieldName: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedField(fieldName);
      setTimeout(() => setCopiedField(null), 2000);
    }
  };

  const uploadReceiptFile = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      setReceiptUploadError('Receipt file must be under 10 MB.');
      return;
    }

    setReceiptFile(file);
    setReceiptUploadError(null);
    setUploadingReceipt(true);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch(`/api/public/${storeSlug}/orders/upload-receipt`, {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to upload receipt image.');
      }

      setReceiptUrl(data.url);
    } catch (err: any) {
      setReceiptUploadError(err.message || 'Failed to upload payment receipt.');
      setReceiptUrl(null);
    } finally {
      setUploadingReceipt(false);
    }
  };

  const handleReceiptFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadReceiptFile(file);
  };

  const handleRemoveReceipt = () => {
    setReceiptFile(null);
    setReceiptUrl(null);
    setReceiptUploadError(null);
  };

  const cartStorageKey = `axeshub_cart_${storeSlug}`;

  useEffect(() => {
    if (initialItems && initialItems.length > 0) {
      setCartItems(initialItems);
      setHydrated(true);
      return;
    }

    try {
      const raw = window.localStorage.getItem(cartStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const mapped: CheckoutCartItem[] = parsed
            .filter((entry: any) => entry?.product?.id && Number(entry?.quantity) > 0)
            .map((entry: any) => ({
              id: `${entry.product.id}-${entry.variantId || 'default'}`,
              productId: entry.product.id,
              variantId: entry.variantId || undefined,
              name: entry.product.name,
              variant: entry.variantName || undefined,
              price: Number(entry.product.salePrice || entry.product.price || 0),
              quantity: Number(entry.quantity || 1),
              imageUrl: entry.product.images?.[0]?.url || undefined,
            }));
          setCartItems(mapped);
        }
      }
    } catch {
      // Ignore storage read errors
    } finally {
      setHydrated(true);
    }
  }, [cartStorageKey, initialItems]);

  const subtotal = cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const qualifiesFreeShipping =
    Boolean(shippingConfig.freeShippingEnabled) &&
    shippingConfig.freeShippingThreshold !== null &&
    shippingConfig.freeShippingThreshold !== undefined &&
    subtotal >= Number(shippingConfig.freeShippingThreshold);
  const shippingFee =
    appliedCoupon?.discountType === 'free_shipping' || qualifiesFreeShipping
      ? 0
      : Math.max(0, Number(shippingConfig.deliveryFee ?? 0));
  const discountAmount = appliedCoupon ? Number(appliedCoupon.discountAmount || 0) : 0;
  const total = Math.max(0, subtotal - discountAmount) + shippingFee;

  const formatAmount = (amount: number) => `${currencySymbol} ${amount.toLocaleString()}`;

  const handleApplyDiscount = async () => {
    const clean = discountCode.trim().toUpperCase();
    setDiscountError('');
    if (!clean) {
      setDiscountError('Enter a valid promo code.');
      return;
    }
    setApplyingCoupon(true);
    try {
      const res = await fetch(`/api/public/${storeSlug}/coupons/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: clean, subtotal }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setAppliedCoupon(null);
        setDiscountError(data.error || 'Invalid or expired promo code.');
      } else {
        setAppliedCoupon({
          code: data.code || clean,
          discountType: data.discountType || 'fixed',
          discountAmount: Number(data.discountAmount || 0),
        });
      }
    } catch {
      setDiscountError('Unable to validate promo code right now.');
    } finally {
      setApplyingCoupon(false);
    }
  };

  const validateStep1 = (): boolean => {
    setSubmitError(null);
    const fullName = `${firstName} ${lastName}`.trim();
    if (fullName.length < 2) {
      setSubmitError('Please enter your first and last name.');
      return false;
    }
    if (phone.trim().length < 7) {
      setSubmitError('Please enter a valid contact phone number.');
      return false;
    }
    if (address.trim().length < 4 || city.trim().length < 2) {
      setSubmitError('Please enter your complete delivery street address and city.');
      return false;
    }
    return true;
  };

  const handleCompleteOrder = async () => {
    if (!validateStep1()) {
      setStep(1);
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const payload = {
        customerName: `${firstName} ${lastName}`.trim(),
        customerEmail: email.trim() || undefined,
        customerPhone: phone.trim(),
        shippingAddress: address.trim(),
        city: city.trim(),
        postalCode: postalCode.trim() || undefined,
        paymentMethod: selectedPaymentMethod || 'cod',
        couponCode: appliedCoupon?.code || undefined,
        paymentReceiptUrl: receiptUrl || undefined,
        bankAccountSnapshot:
          activeManualMethod &&
          (activeManualMethod.type === 'bank_deposit' ||
            activeManualMethod.bank_name ||
            activeManualMethod.iban ||
            activeManualMethod.account_number)
            ? {
                bank_name: activeManualMethod.bank_name || '',
                account_title: activeManualMethod.account_title || '',
                account_number: activeManualMethod.account_number || '',
                iban: activeManualMethod.iban || '',
                raast_id: activeManualMethod.raast_id || '',
                branch_code: activeManualMethod.branch_code || '',
              }
            : undefined,
        items: cartItems.map((item) => ({
          productId: item.productId || item.id,
          variantId: item.variantId || null,
          variantName: item.variant || null,
          quantity: item.quantity,
        })),
      };

      const res = await fetch(`/api/public/${storeSlug}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to complete order.');
      }

      const orderSummary = data.order || data;
      setConfirmedOrder({
        id: orderSummary.id,
        orderCode: orderSummary.orderCode || '#ORDER',
        orderNumber: orderSummary.orderNumber || 1001,
        paymentStatus: orderSummary.paymentStatus,
      });
      try {
        window.localStorage.removeItem(cartStorageKey);
      } catch {}
      setStep(4);
    } catch (err: any) {
      setSubmitError(err.message || 'Order placement error.');
    } finally {
      setSubmitting(false);
    }
  };

  if (hydrated && cartItems.length === 0 && step < 4) {
    return (
      <div className="min-h-screen bg-[#ffffff] flex items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full rounded-2xl border border-[#e1e3e5] bg-[#f6f6f7] p-8 text-center space-y-4">
          <h1 className="text-xl font-bold text-[#202223]">{storeName} — Checkout</h1>
          <p className="text-sm text-[#6d7175]">
            Your shopping cart is currently empty. Add products before proceeding to checkout.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Link
              href={`/s/${storeSlug}/shop`}
              className="px-5 py-2.5 rounded-lg bg-[#1a1917] text-white text-xs font-semibold hover:opacity-90"
            >
              Browse Shop
            </Link>
            <Link
              href={`/s/${storeSlug}/cart`}
              className="px-5 py-2.5 rounded-lg border border-[#c9cccf] bg-white text-[#202223] text-xs font-semibold hover:bg-[#f6f6f7]"
            >
              Return to Cart
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activeManualMethod = enabledManualMethods.find((m) => m.type === selectedPaymentMethod);

  return (
    <div className="min-h-screen bg-[#ffffff] font-sans">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 min-h-screen">
        {/* Left Column: 7 Cols - Progressive Step Funnel */}
        <div className="lg:col-span-7 p-6 sm:p-10 lg:pr-12 flex flex-col justify-between">
          <div className="space-y-8">
            {/* Logo / Header */}
            <div className="flex items-center justify-between gap-2">
              <Link href={`/s/${storeSlug}`} className="text-lg font-black tracking-tight text-[#202223] hover:opacity-80">
                {storeName}
              </Link>
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#6d7175]">
                Secure Checkout
              </span>
            </div>

            {/* Breadcrumb Steps */}
            {step < 4 && (
              <div className="flex items-center gap-2 text-xs text-[#6d7175]">
                <span
                  onClick={() => setStep(1)}
                  className={`cursor-pointer ${
                    step >= 1 ? 'font-semibold text-[#1a1917]' : ''
                  }`}
                >
                  Information
                </span>
                <span>&gt;</span>
                <span
                  onClick={() => step > 1 && setStep(2)}
                  className={`cursor-pointer ${
                    step >= 2 ? 'font-semibold text-[#1a1917]' : ''
                  }`}
                >
                  Shipping
                </span>
                <span>&gt;</span>
                <span className={step === 3 ? 'font-semibold text-[#202223]' : ''}>
                  Payment
                </span>
              </div>
            )}

            {/* Step 1: Customer Contact & Address */}
            {step === 1 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-base font-semibold text-[#202223] mb-3">
                    Contact Information
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="email"
                      placeholder="Email address (optional)"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full border border-[#c9cccf] rounded p-2.5 text-xs focus:ring-2 focus:ring-[#1a1917] focus:outline-none"
                    />
                    <input
                      type="tel"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      placeholder="Phone number (required)"
                      value={phone}
                      onChange={(e) => setPhone(sanitizeDigitsOnly(e.target.value))}
                      required
                      className="w-full border border-[#c9cccf] rounded p-2.5 text-xs focus:ring-2 focus:ring-[#1a1917] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <h2 className="text-base font-semibold text-[#202223]">Shipping Address</h2>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder="First name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      required
                      className="border border-[#c9cccf] rounded p-2.5 text-xs focus:ring-2 focus:ring-[#1a1917] focus:outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Last name"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      required
                      className="border border-[#c9cccf] rounded p-2.5 text-xs focus:ring-2 focus:ring-[#1a1917] focus:outline-none"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Street address, apartment, landmark"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    required
                    className="w-full border border-[#c9cccf] rounded p-2.5 text-xs focus:ring-2 focus:ring-[#1a1917] focus:outline-none"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder="City"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      required
                      className="border border-[#c9cccf] rounded p-2.5 text-xs focus:ring-2 focus:ring-[#1a1917] focus:outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Postal code (optional)"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      className="border border-[#c9cccf] rounded p-2.5 text-xs focus:ring-2 focus:ring-[#1a1917] focus:outline-none"
                    />
                  </div>
                </div>

                {submitError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-md">
                    {submitError}
                  </div>
                )}

                <div className="pt-4 flex justify-between items-center">
                  <Link
                    href={`/s/${storeSlug}/cart`}
                    className="text-xs text-[#1a1917] font-medium hover:underline"
                  >
                    &lt; Return to cart
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      if (validateStep1()) setStep(2);
                    }}
                    className="px-5 py-3 bg-[#1a1917] hover:bg-[#2c2a27] text-white text-xs font-semibold rounded shadow-sm transition"
                  >
                    Continue to shipping
                  </button>
                </div>
              </div>
            )}

            {/* Step 2: Shipping Method Options */}
            {step === 2 && (
              <div className="space-y-6">
                <div className="border border-[#e1e3e5] rounded-md divide-y divide-[#e1e3e5] text-xs">
                  <div className="p-3 flex justify-between gap-2">
                    <span className="text-[#6d7175]">Ship to:</span>
                    <span className="text-[#202223] font-medium flex-1 truncate">{address}, {city}</span>
                    <button onClick={() => setStep(1)} className="text-[#1a1917] font-semibold hover:underline">
                      Change
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <h2 className="text-base font-semibold text-[#202223]">Shipping Method</h2>
                  <div className="border border-[#e1e3e5] rounded-md p-4 flex items-center justify-between text-xs bg-[#f6f6f7]">
                    <div>
                      <div className="font-semibold text-[#202223]">Store Standard Courier Delivery</div>
                      <div className="text-[#6d7175]">Estimated arrival: {shippingConfig.estimatedDays}</div>
                    </div>
                    <span className="font-semibold text-[#202223]">
                      {shippingFee === 0 ? 'FREE' : formatAmount(shippingFee)}
                    </span>
                  </div>
                </div>

                <div className="pt-4 flex justify-between items-center">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-xs text-[#1a1917] font-medium hover:underline"
                  >
                    &lt; Return to information
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="px-5 py-3 bg-[#1a1917] hover:bg-[#2c2a27] text-white text-xs font-semibold rounded shadow-sm transition"
                  >
                    Continue to payment
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Configured Payment Methods */}
            {step === 3 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-base font-semibold text-[#202223] mb-1">Payment Method</h2>
                  <p className="text-xs text-[#6d7175] mb-4">
                    Select one of the payment methods enabled by {storeName}.
                  </p>

                  <div className="border border-[#e1e3e5] rounded-md divide-y divide-[#e1e3e5] bg-[#fcfcfd]">
                    {/* Online Gateway Notice: Integrated in backend, Coming Soon for customer frontend */}
                    <div className="p-4 flex items-center justify-between bg-[#fbfbfa] text-xs opacity-75">
                      <div className="flex items-center gap-3">
                        <div className="w-4 h-4 rounded-full border-2 border-[#bbb4c4] flex items-center justify-center">
                          <div className="w-1.5 h-1.5 rounded-full bg-[#bbb4c4]" />
                        </div>
                        <div>
                          <div className="font-medium text-[#202223] flex items-center gap-2">
                            <span>Credit / Debit Card Online Payment</span>
                            <span className="px-2 py-0.5 text-[10px] uppercase font-bold tracking-wider bg-[#d6d1dc]/60 text-[#1e3f20] rounded-full border border-[#bbb4c4]/40">
                              Coming Soon
                            </span>
                          </div>
                          <div className="text-[11px] text-[#6d7175]">
                            Instant secure card processing (Visa, Mastercard, PayPak) is currently in setup mode.
                          </div>
                        </div>
                      </div>
                    </div>

                    {(enabledManualMethods.length > 0
                      ? enabledManualMethods
                      : [
                          {
                            id: 'default-cod',
                            type: 'cod' as const,
                            name: 'Cash on Delivery (COD)',
                            additional_details: 'Pay directly to the courier rider on delivery.',
                            payment_instructions: '',
                          },
                        ]
                    ).map((method) => (
                      <label
                        key={method.id}
                        className={`p-4 flex items-start gap-3 cursor-pointer transition text-xs ${
                          selectedPaymentMethod === method.type ? 'bg-[#1e3f20]/5' : 'hover:bg-[#f6f6f7]/80'
                        }`}
                      >
                        <input
                          type="radio"
                          name="payment_method"
                          checked={selectedPaymentMethod === method.type}
                          onChange={() => setSelectedPaymentMethod(method.type)}
                          className="mt-0.5 accent-[#1e3f20]"
                        />
                        <div className="space-y-1 flex-1">
                          <div className="font-semibold text-[#202223] flex items-center justify-between">
                            <span>{method.name}</span>
                            {method.type === 'bank_deposit' && (
                              <span className="text-[11px] font-medium text-[#1e3f20] bg-[#c1d3c1]/40 px-2 py-0.5 rounded">
                                Direct Bank Transfer
                              </span>
                            )}
                          </div>
                          {method.additional_details && (
                            <div className="text-[#6d7175]">{method.additional_details}</div>
                          )}
                        </div>
                      </label>
                    ))}
                  </div>

                  {/* If Bank Transfer / Deposit is selected, show Bank Details & Slip Uploader */}
                  {activeManualMethod &&
                    (activeManualMethod.type === 'bank_deposit' ||
                      activeManualMethod.bank_name ||
                      activeManualMethod.iban ||
                      activeManualMethod.account_number) && (
                      <div className="mt-4 p-4 rounded-xl border border-[#c1d3c1] bg-[#f8faf8] space-y-4">
                        <div className="flex items-center gap-2 pb-2 border-b border-[#c1d3c1]/60">
                          <Building2 className="w-4 h-4 text-[#1e3f20]" />
                          <h3 className="text-xs font-bold text-[#1e3f20] uppercase tracking-wider">
                            Store Bank Account Details
                          </h3>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          {activeManualMethod.bank_name && (
                            <div className="p-3 bg-white rounded-lg border border-[#e1e3e5]">
                              <div className="text-[10px] text-[#6d7175] uppercase font-semibold">Bank Name</div>
                              <div className="text-[#202223] font-bold text-sm mt-0.5">
                                {activeManualMethod.bank_name}
                              </div>
                            </div>
                          )}

                          {activeManualMethod.account_title && (
                            <div className="p-3 bg-white rounded-lg border border-[#e1e3e5]">
                              <div className="text-[10px] text-[#6d7175] uppercase font-semibold">Account Title</div>
                              <div className="text-[#202223] font-bold text-sm mt-0.5">
                                {activeManualMethod.account_title}
                              </div>
                            </div>
                          )}

                          {activeManualMethod.account_number && (
                            <div className="p-3 bg-white rounded-lg border border-[#e1e3e5] flex items-center justify-between">
                              <div>
                                <div className="text-[10px] text-[#6d7175] uppercase font-semibold">Account Number</div>
                                <div className="text-[#202223] font-mono font-semibold text-xs mt-0.5">
                                  {activeManualMethod.account_number}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleCopyText(activeManualMethod.account_number!, 'acc')}
                                className="p-1.5 text-xs text-[#1e3f20] hover:bg-[#c1d3c1]/30 rounded transition flex items-center gap-1 font-semibold"
                              >
                                {copiedField === 'acc' ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-green-700" />
                                    <span>Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}

                          {activeManualMethod.iban && (
                            <div className="p-3 bg-white rounded-lg border border-[#e1e3e5] flex items-center justify-between">
                              <div>
                                <div className="text-[10px] text-[#6d7175] uppercase font-semibold">IBAN</div>
                                <div className="text-[#202223] font-mono font-semibold text-xs mt-0.5">
                                  {activeManualMethod.iban}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleCopyText(activeManualMethod.iban!, 'iban')}
                                className="p-1.5 text-xs text-[#1e3f20] hover:bg-[#c1d3c1]/30 rounded transition flex items-center gap-1 font-semibold"
                              >
                                {copiedField === 'iban' ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-green-700" />
                                    <span>Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}

                          {activeManualMethod.raast_id && (
                            <div className="p-3 bg-white rounded-lg border border-[#e1e3e5] flex items-center justify-between sm:col-span-2">
                              <div>
                                <div className="text-[10px] text-[#6d7175] uppercase font-semibold">Raast ID / Instant Mobile Pay</div>
                                <div className="text-[#1e3f20] font-mono font-bold text-xs mt-0.5">
                                  {activeManualMethod.raast_id}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleCopyText(activeManualMethod.raast_id!, 'raast')}
                                className="p-1.5 text-xs text-[#1e3f20] hover:bg-[#c1d3c1]/30 rounded transition flex items-center gap-1 font-semibold"
                              >
                                {copiedField === 'raast' ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-green-700" />
                                    <span>Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Interactive Payment Receipt / Slip Uploader */}
                        <div className="pt-2 border-t border-[#c1d3c1]/60">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-semibold text-[#1e3f20] flex items-center gap-1.5">
                              <Upload className="w-3.5 h-3.5" />
                              Attach Payment Slip / Screenshot (Recommended)
                            </span>
                            <span className="text-[11px] text-[#6d7175]">Max 10MB</span>
                          </div>

                          {!receiptUrl ? (
                            <div className="relative border-2 border-dashed border-[#c1d3c1] hover:border-[#1e3f20] rounded-xl p-4 text-center bg-white transition cursor-pointer">
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp,application/pdf"
                                onChange={handleReceiptFileChange}
                                disabled={uploadingReceipt}
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                              />
                              <div className="flex flex-col items-center justify-center space-y-1">
                                {uploadingReceipt ? (
                                  <div className="flex items-center gap-2 text-xs text-[#1e3f20] font-medium py-2">
                                    <div className="w-4 h-4 border-2 border-[#1e3f20] border-t-transparent rounded-full animate-spin" />
                                    <span>Uploading receipt to secure store vault...</span>
                                  </div>
                                ) : (
                                  <>
                                    <div className="w-8 h-8 rounded-full bg-[#1e3f20]/10 text-[#1e3f20] flex items-center justify-center mb-1">
                                      <ImageIcon className="w-4 h-4" />
                                    </div>
                                    <p className="text-xs font-semibold text-[#202223]">
                                      Click or drag transfer screenshot here
                                    </p>
                                    <p className="text-[11px] text-[#6d7175]">
                                      PNG, JPG, WEBP, or PDF up to 10MB
                                    </p>
                                  </>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between p-3 bg-white rounded-xl border border-green-200">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-lg overflow-hidden border border-[#e1e3e5] bg-[#f6f6f7] flex items-center justify-center shrink-0">
                                  {receiptFile?.type?.includes('pdf') || receiptUrl.endsWith('.pdf') ? (
                                    <span className="text-[10px] font-bold text-red-600">PDF</span>
                                  ) : (
                                    <img
                                      src={receiptUrl}
                                      alt="Payment Slip"
                                      className="w-full h-full object-cover"
                                    />
                                  )}
                                </div>
                                <div>
                                  <div className="text-xs font-semibold text-[#202223] flex items-center gap-1.5">
                                    <Check className="w-3.5 h-3.5 text-green-700" />
                                    <span>Payment slip uploaded successfully</span>
                                  </div>
                                  <div className="text-[11px] text-[#6d7175] truncate max-w-[200px]">
                                    {receiptFile?.name || 'receipt-attached'}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={handleRemoveReceipt}
                                className="p-1.5 text-[#6d7175] hover:text-red-600 hover:bg-red-50 rounded transition"
                                title="Remove slip"
                              >
                                <CloseIcon className="w-4 h-4" />
                              </button>
                            </div>
                          )}

                          {receiptUploadError && (
                            <p className="text-xs text-red-600 mt-2">{receiptUploadError}</p>
                          )}
                        </div>
                      </div>
                    )}

                  {activeManualMethod?.payment_instructions && (
                    <div className="mt-3 p-3.5 rounded-md border border-[#e1e3e5] bg-[#f6f6f7] text-xs text-[#202223]">
                      <div className="font-semibold mb-1">Additional Instructions</div>
                      <p className="text-[#5c5952] leading-relaxed">{activeManualMethod.payment_instructions}</p>
                    </div>
                  )}
                </div>

                {submitError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-md">
                    {submitError}
                  </div>
                )}

                <div className="pt-4 flex justify-between items-center">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    disabled={submitting}
                    className="text-xs text-[#1a1917] font-medium hover:underline disabled:opacity-50"
                  >
                    &lt; Return to shipping
                  </button>
                  <button
                    type="button"
                    onClick={handleCompleteOrder}
                    disabled={submitting}
                    className="px-6 py-3.5 bg-[#1a1917] hover:bg-[#2c2a27] text-white text-sm font-bold rounded shadow-md transition disabled:opacity-60 flex items-center gap-2"
                  >
                    {submitting ? 'Placing Order...' : `Complete Order • ${formatAmount(total)}`}
                  </button>
                </div>
              </div>
            )}

            {/* Step 4: Post-Purchase Order Confirmation */}
            {step === 4 && (
              <div className="space-y-6 animate-in fade-in duration-300">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#f0f7f2] border border-[#cfe5d5] flex items-center justify-center text-[#166534]">
                    <CheckIcon size={24} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-[#202223]">
                      Order {confirmedOrder?.orderCode || '#ORDER'} Confirmed
                    </h2>
                    <p className="text-xs text-[#6d7175]">
                      Thank you, {firstName}! Your order has been submitted to {storeName}.
                      {email ? ` Confirmation details sent to ${email}.` : ''}
                    </p>
                  </div>
                </div>

                <OrderTimelineStepper currentStage="placed" />

                <div className="border border-[#e1e3e5] rounded-lg p-5 bg-[#f6f6f7] text-xs space-y-2">
                  <div className="font-semibold text-[#202223]">Delivery Details:</div>
                  <div className="text-[#6d7175]">
                    {firstName} {lastName} • {phone}
                    <br />
                    {address}, {city} {postalCode}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href={`/s/${storeSlug}`}
                    className="px-4 py-2.5 rounded bg-[#1a1917] text-white text-xs font-semibold hover:opacity-90"
                  >
                    Continue shopping
                  </Link>
                  <Link
                    href={`/s/${storeSlug}/account/orders`}
                    className="px-4 py-2.5 border border-[#c9cccf] rounded text-xs font-semibold text-[#202223] hover:bg-[#f6f6f7]"
                  >
                    View order history
                  </Link>
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-[#e1e3e5] pt-6 mt-8 text-[11px] text-[#8c9196]">
            {storeName} • Powered by Axes Hub
          </div>
        </div>

        {/* Right Column: 5 Cols - Sticky Shaded Cart Summary */}
        <div className="lg:col-span-5 bg-[#f6f6f7] border-l border-[#e1e3e5] p-6 sm:p-10 sticky top-0 h-fit space-y-6">
          <div className="divide-y divide-[#e1e3e5]">
            {/* Cart Items List */}
            <div className="pb-6 space-y-4">
              {cartItems.map((item) => (
                <div key={item.id} className="flex items-center gap-4">
                  <div className="relative w-16 h-16 rounded border border-[#e1e3e5] bg-white overflow-hidden shrink-0 flex items-center justify-center text-[10px] text-[#6d7175]">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>Item</span>
                    )}
                    <span className="absolute -top-1 -right-1 bg-[#6d7175] text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center">
                      {item.quantity}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-semibold text-[#202223] truncate">{item.name}</h4>
                    {item.variant && <p className="text-[11px] text-[#6d7175]">{item.variant}</p>}
                  </div>
                  <span className="text-xs font-medium text-[#202223]">
                    {formatAmount(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            {/* Discount Code Input Box */}
            <div className="py-4 space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Promo or discount code"
                  value={discountCode}
                  onChange={(e) => setDiscountCode(e.target.value.toUpperCase())}
                  className="flex-1 border border-[#c9cccf] rounded bg-white px-3 py-2 text-xs font-mono uppercase focus:ring-1 focus:ring-[#1a1917] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyDiscount}
                  disabled={applyingCoupon}
                  className="px-4 py-2 bg-[#f1f2f4] hover:bg-[#e4e5e7] text-[#202223] font-semibold text-xs rounded transition disabled:opacity-50"
                >
                  {applyingCoupon ? '...' : 'Apply'}
                </button>
              </div>
              {discountError && (
                <p className="text-[11px] text-[#d82c0d] flex items-center gap-1">
                  <AlertCircleIcon size={12} /> {discountError}
                </p>
              )}
              {appliedCoupon && (
                <p className="text-[11px] text-[#15803d] font-semibold flex items-center gap-1">
                  <CheckIcon size={12} /> Code {appliedCoupon.code} applied (
                  {appliedCoupon.discountType === 'free_shipping'
                    ? 'Free shipping'
                    : `-${formatAmount(discountAmount)}`}
                  )
                </p>
              )}
            </div>

            {/* Pricing Breakdown Graph */}
            <div className="pt-4 space-y-2 text-xs">
              <div className="flex justify-between text-[#6d7175]">
                <span>Subtotal</span>
                <span className="font-medium text-[#202223]">{formatAmount(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#15803d]">
                  <span>Discount</span>
                  <span>-{formatAmount(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#6d7175]">
                <span>Shipping</span>
                <span className="font-medium text-[#202223]">
                  {shippingFee === 0 ? 'FREE' : formatAmount(shippingFee)}
                </span>
              </div>
            </div>

            {/* Total Balance */}
            <div className="pt-4 flex justify-between items-baseline">
              <span className="text-sm font-bold text-[#202223]">Total</span>
              <div className="text-right">
                <span className="text-xs text-[#6d7175] mr-1.5">{currencySymbol}</span>
                <span className="text-xl font-extrabold text-[#202223]">
                  {total.toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
