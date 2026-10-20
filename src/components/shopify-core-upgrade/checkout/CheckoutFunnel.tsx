'use client';

import React, { useState } from 'react';
import { CheckIcon, AlertCircleIcon } from '../icons/PolarisIcons';
import { OrderTimelineStepper } from './OrderTimelineStepper';

interface CartItem {
  id: string;
  name: string;
  variant: string;
  price: number;
  quantity: number;
  imageUrl: string;
}

export const CheckoutFunnel: React.FC = () => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Form State
  const [email, setEmail] = useState('merchant.test@shopify.com');
  const [firstName, setFirstName] = useState('Alex');
  const [lastName, setLastName] = useState('Vance');
  const [address, setAddress] = useState('742 Evergreen Terrace');
  const [city, setCity] = useState('Springfield');
  const [postalCode, setPostalCode] = useState('97477');
  const [shippingMethod, setShippingMethod] = useState<'standard' | 'express'>('standard');
  const [discountCode, setDiscountCode] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<number>(0);
  const [discountError, setDiscountError] = useState('');

  const cartItems: CartItem[] = [
    {
      id: 'c1',
      name: 'Classic Crewneck T-Shirt',
      variant: 'Medium / Black',
      price: 34.0,
      quantity: 2,
      imageUrl:
        'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=200&auto=format&fit=crop&q=60',
    },
    {
      id: 'c2',
      name: 'Everyday Chino Pant',
      variant: '32W x 30L / Khaki',
      price: 68.0,
      quantity: 1,
      imageUrl:
        'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=200&auto=format&fit=crop&q=60',
    },
  ];

  const subtotal = cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const shippingFee = shippingMethod === 'express' ? 15.0 : 5.0;
  const taxRate = 0.08; // 8% sales tax
  const discountAmount = appliedDiscount;
  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const taxes = taxableAmount * taxRate;
  const total = taxableAmount + shippingFee + taxes;

  const handleApplyDiscount = () => {
    setDiscountError('');
    if (discountCode.trim().toUpperCase() === 'POLARIS20') {
      setAppliedDiscount(20.0);
    } else {
      setDiscountError('Enter a valid discount code (Try: POLARIS20)');
    }
  };

  return (
    <div className="min-h-screen bg-[#ffffff] font-sans">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 min-h-screen">
        {/* Left Column: 7 Cols - Progressive Step Funnel */}
        <div className="lg:col-span-7 p-6 sm:p-10 lg:pr-12 flex flex-col justify-between">
          <div className="space-y-8">
            {/* Logo / Header */}
            <div className="flex items-center gap-2">
              <span className="text-lg font-black tracking-widest text-[#202223]">
                STORE CHECKOUT
              </span>
            </div>

            {/* Breadcrumb Steps */}
            {step < 4 && (
              <div className="flex items-center gap-2 text-xs text-[#6d7175]">
                <span
                  onClick={() => setStep(1)}
                  className={`cursor-pointer ${
                    step >= 1 ? 'font-semibold text-[#008060]' : ''
                  }`}
                >
                  Information
                </span>
                <span>&gt;</span>
                <span
                  onClick={() => step > 1 && setStep(2)}
                  className={`cursor-pointer ${
                    step >= 2 ? 'font-semibold text-[#008060]' : ''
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
                  <input
                    type="email"
                    placeholder="Email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full border border-[#c9cccf] rounded p-2.5 text-xs focus:ring-2 focus:ring-[#458fff] focus:outline-none"
                  />
                </div>

                <div className="space-y-3">
                  <h2 className="text-base font-semibold text-[#202223]">Shipping Address</h2>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder="First name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="border border-[#c9cccf] rounded p-2.5 text-xs focus:ring-2 focus:ring-[#458fff] focus:outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Last name"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="border border-[#c9cccf] rounded p-2.5 text-xs focus:ring-2 focus:ring-[#458fff] focus:outline-none"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full border border-[#c9cccf] rounded p-2.5 text-xs focus:ring-2 focus:ring-[#458fff] focus:outline-none"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder="City"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="border border-[#c9cccf] rounded p-2.5 text-xs focus:ring-2 focus:ring-[#458fff] focus:outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Postal code"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      className="border border-[#c9cccf] rounded p-2.5 text-xs focus:ring-2 focus:ring-[#458fff] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="pt-4 flex justify-between items-center">
                  <span className="text-xs text-[#008060] font-medium cursor-pointer hover:underline">
                    &lt; Return to cart
                  </span>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="px-5 py-3 bg-[#008060] hover:bg-[#006e52] text-white text-xs font-semibold rounded shadow-sm transition"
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
                  <div className="p-3 flex justify-between">
                    <span className="text-[#6d7175]">Ship to:</span>
                    <span className="text-[#202223] font-medium">{address}, {city}</span>
                    <button onClick={() => setStep(1)} className="text-[#008060] font-semibold hover:underline">
                      Change
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <h2 className="text-base font-semibold text-[#202223]">Shipping Method</h2>
                  <div className="border border-[#e1e3e5] rounded-md divide-y divide-[#e1e3e5]">
                    <label
                      onClick={() => setShippingMethod('standard')}
                      className={`p-4 flex items-center justify-between cursor-pointer text-xs ${
                        shippingMethod === 'standard' ? 'bg-[#f6f6f7]' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="shipping"
                          checked={shippingMethod === 'standard'}
                          onChange={() => setShippingMethod('standard')}
                        />
                        <div>
                          <div className="font-semibold text-[#202223]">Standard Ground Delivery</div>
                          <div className="text-[#6d7175]">3 to 5 business days</div>
                        </div>
                      </div>
                      <span className="font-semibold text-[#202223]">$5.00</span>
                    </label>

                    <label
                      onClick={() => setShippingMethod('express')}
                      className={`p-4 flex items-center justify-between cursor-pointer text-xs ${
                        shippingMethod === 'express' ? 'bg-[#f6f6f7]' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="shipping"
                          checked={shippingMethod === 'express'}
                          onChange={() => setShippingMethod('express')}
                        />
                        <div>
                          <div className="font-semibold text-[#202223]">Express Priority Air</div>
                          <div className="text-[#6d7175]">1 to 2 business days</div>
                        </div>
                      </div>
                      <span className="font-semibold text-[#202223]">$15.00</span>
                    </label>
                  </div>
                </div>

                <div className="pt-4 flex justify-between items-center">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-xs text-[#008060] font-medium hover:underline"
                  >
                    &lt; Return to information
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="px-5 py-3 bg-[#008060] hover:bg-[#006e52] text-white text-xs font-semibold rounded shadow-sm transition"
                  >
                    Continue to payment
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Secure Payment Matrix */}
            {step === 3 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-base font-semibold text-[#202223] mb-1">Payment</h2>
                  <p className="text-xs text-[#6d7175] mb-4">
                    All transactions are secure and encrypted with 256-bit SSL.
                  </p>

                  <div className="border border-[#e1e3e5] rounded-md p-4 bg-[#fcfcfd] space-y-3">
                    <input
                      type="text"
                      placeholder="Card number"
                      defaultValue="4242 •••• •••• 4242"
                      className="w-full border border-[#c9cccf] rounded p-2.5 text-xs bg-white focus:ring-2 focus:ring-[#458fff] focus:outline-none"
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="text"
                        placeholder="Expiration (MM/YY)"
                        defaultValue="12/28"
                        className="border border-[#c9cccf] rounded p-2.5 text-xs bg-white focus:ring-2 focus:ring-[#458fff] focus:outline-none"
                      />
                      <input
                        type="password"
                        placeholder="Security code (CVV)"
                        defaultValue="123"
                        className="border border-[#c9cccf] rounded p-2.5 text-xs bg-white focus:ring-2 focus:ring-[#458fff] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 flex justify-between items-center">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="text-xs text-[#008060] font-medium hover:underline"
                  >
                    &lt; Return to shipping
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="px-6 py-3.5 bg-[#008060] hover:bg-[#006e52] text-white text-sm font-bold rounded shadow-md transition"
                  >
                    Pay ${total.toFixed(2)}
                  </button>
                </div>
              </div>
            )}

            {/* Step 4: Post-Purchase Order Confirmation */}
            {step === 4 && (
              <div className="space-y-6 animate-in fade-in duration-300">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#aee9d1] flex items-center justify-center text-[#005e46]">
                    <CheckIcon size={24} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-[#202223]">Order #ZH-94821 Confirmed</h2>
                    <p className="text-xs text-[#6d7175]">
                      Thank you, {firstName}! We sent a confirmation receipt to {email}.
                    </p>
                  </div>
                </div>

                {/* 4-State Interactive Fulfillment Timeline */}
                <OrderTimelineStepper currentStage="payment_verified" />

                <div className="border border-[#e1e3e5] rounded-lg p-5 bg-[#f6f6f7] text-xs space-y-2">
                  <div className="font-semibold text-[#202223]">Delivery Details:</div>
                  <div className="text-[#6d7175]">
                    {firstName} {lastName}
                    <br />
                    {address}, {city}, {postalCode}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2 border border-[#c9cccf] rounded text-xs font-semibold text-[#202223] hover:bg-[#f6f6f7]"
                >
                  Restart Checkout Demo
                </button>
              </div>
            )}
          </div>

          <div className="border-t border-[#e1e3e5] pt-6 mt-8 text-[11px] text-[#8c9196]">
            Refund policy • Shipping policy • Privacy policy • Terms of service
          </div>
        </div>

        {/* Right Column: 5 Cols - Sticky Shaded Cart Summary */}
        <div className="lg:col-span-5 bg-[#f6f6f7] border-l border-[#e1e3e5] p-6 sm:p-10 sticky top-0 h-fit space-y-6">
          <div className="divide-y divide-[#e1e3e5]">
            {/* Cart Items List */}
            <div className="pb-6 space-y-4">
              {cartItems.map((item) => (
                <div key={item.id} className="flex items-center gap-4">
                  <div className="relative w-16 h-16 rounded border border-[#e1e3e5] bg-white overflow-hidden shrink-0">
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute -top-1 -right-1 bg-[#6d7175] text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center">
                      {item.quantity}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-semibold text-[#202223] truncate">{item.name}</h4>
                    <p className="text-[11px] text-[#6d7175]">{item.variant}</p>
                  </div>
                  <span className="text-xs font-medium text-[#202223]">
                    ${(item.price * item.quantity).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>

            {/* Discount Code Input Box */}
            <div className="py-4 space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Discount code or gift card"
                  value={discountCode}
                  onChange={(e) => setDiscountCode(e.target.value)}
                  className="flex-1 border border-[#c9cccf] rounded bg-white px-3 py-2 text-xs focus:ring-1 focus:ring-[#458fff] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyDiscount}
                  className="px-4 py-2 bg-[#f1f2f4] hover:bg-[#e4e5e7] text-[#202223] font-semibold text-xs rounded transition"
                >
                  Apply
                </button>
              </div>
              {discountError && (
                <p className="text-[11px] text-[#d82c0d] flex items-center gap-1">
                  <AlertCircleIcon size={12} /> {discountError}
                </p>
              )}
              {appliedDiscount > 0 && (
                <p className="text-[11px] text-[#008060] font-semibold flex items-center gap-1">
                  <CheckIcon size={12} /> Code POLARIS20 applied (-${appliedDiscount.toFixed(2)})
                </p>
              )}
            </div>

            {/* Pricing Breakdown Graph */}
            <div className="pt-4 space-y-2 text-xs">
              <div className="flex justify-between text-[#6d7175]">
                <span>Subtotal</span>
                <span className="font-medium text-[#202223]">${subtotal.toFixed(2)}</span>
              </div>
              {appliedDiscount > 0 && (
                <div className="flex justify-between text-[#008060]">
                  <span>Discount</span>
                  <span>-${appliedDiscount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#6d7175]">
                <span>Shipping</span>
                <span className="font-medium text-[#202223]">${shippingFee.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-[#6d7175]">
                <span>Estimated taxes</span>
                <span className="font-medium text-[#202223]">${taxes.toFixed(2)}</span>
              </div>
            </div>

            {/* Total Balance */}
            <div className="pt-4 flex justify-between items-baseline">
              <span className="text-sm font-bold text-[#202223]">Total</span>
              <div className="text-right">
                <span className="text-xs text-[#6d7175] mr-1.5">USD</span>
                <span className="text-xl font-extrabold text-[#202223]">
                  ${total.toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
