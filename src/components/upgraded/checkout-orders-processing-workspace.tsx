"use client";

import React, { useState } from "react";
import { 
  CheckCircle2, 
  Clock, 
  Truck, 
  CreditCard, 
  ShieldCheck, 
  Package, 
  ChevronRight, 
  Lock,
  ArrowLeft,
  ShoppingBag
} from "lucide-react";
import { PolarisBadge } from "./polaris-core-elements";

export type CheckoutStep = "information" | "shipping" | "payment" | "confirmed";

export function CheckoutOrdersProcessingWorkspace() {
  const [currentStep, setCurrentStep] = useState<CheckoutStep>("information");
  
  // Checkout form data state
  const [formData, setFormData] = useState({
    email: "customer@vanguard.com",
    firstName: "Elena",
    lastName: "Rostova",
    address: "742 Evergreen Terrace, Suite 4B",
    city: "San Francisco",
    state: "CA",
    zip: "94107",
    shippingMethod: "standard", // standard | express
    cardNumber: "•••• •••• •••• 4242",
    expiry: "12/28",
    cvc: "888",
  });

  // Timeline events for order fulfillment
  const [orderEvents, setOrderEvents] = useState([
    {
      id: "ev-1",
      title: "Order Placed & Verified",
      timestamp: "Today, 10:14 AM",
      desc: "Authorized via Stripe 3DS2 protocol. Order #ZED-89240.",
      status: "completed",
    },
    {
      id: "ev-2",
      title: "Allocation & Pick Pack",
      timestamp: "Today, 11:30 AM",
      desc: "Warehouse Bin A-14 dispatched items to packing station.",
      status: "completed",
    },
    {
      id: "ev-3",
      title: "Courier Handoff & Dispatch",
      timestamp: "In Progress",
      desc: "Waybill generated with DHL Express Priority (Tracking #DHL-992182).",
      status: "current",
    },
    {
      id: "ev-4",
      title: "Out for Delivery",
      timestamp: "Pending",
      desc: "Local courier route optimization pending arrival at SF Hub.",
      status: "upcoming",
    },
  ]);

  const cartItems = [
    {
      id: "c-1",
      name: "Arc Thermal Parka",
      variant: "Midnight Navy / M",
      price: 280.0,
      quantity: 1,
      image: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=150&auto=format&fit=crop&q=60",
    },
    {
      id: "c-2",
      name: "Zero Modular Hood",
      variant: "Bone White / Universal",
      price: 95.0,
      quantity: 1,
      image: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=150&auto=format&fit=crop&q=60",
    },
  ];

  const subtotal = cartItems.reduce((acc, it) => acc + it.price * it.quantity, 0);
  const shippingFee = formData.shippingMethod === "express" ? 25.0 : 12.0;
  const taxes = subtotal * 0.0825;
  const grandTotal = subtotal + shippingFee + taxes;

  return (
    <div className="space-y-8">
      {/* 1. EXPRESSIVE 3-STEP CHECKOUT + STICKY SUMMARY */}
      <div className="bg-white border border-[#e1e3e5] rounded-xl shadow-xs overflow-hidden">
        {/* Step Indicator Header */}
        <div className="border-b border-[#e1e3e5] bg-[#fafbfc] px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#008060]" />
            <span className="text-xs font-bold uppercase tracking-wider text-[#202223]">
              Expressive Checkout Pipeline
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium">
            <button
              onClick={() => setCurrentStep("information")}
              className={`flex items-center gap-1 ${
                currentStep === "information"
                  ? "text-[#008060] font-semibold"
                  : "text-[#6d7175]"
              }`}
            >
              <span className="w-5 h-5 rounded-full flex items-center justify-center border text-[10px] bg-white">
                1
              </span>
              Information
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-[#8c9196]" />
            <button
              onClick={() => setCurrentStep("shipping")}
              className={`flex items-center gap-1 ${
                currentStep === "shipping"
                  ? "text-[#008060] font-semibold"
                  : "text-[#6d7175]"
              }`}
            >
              <span className="w-5 h-5 rounded-full flex items-center justify-center border text-[10px] bg-white">
                2
              </span>
              Shipping
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-[#8c9196]" />
            <button
              onClick={() => setCurrentStep("payment")}
              className={`flex items-center gap-1 ${
                currentStep === "payment" || currentStep === "confirmed"
                  ? "text-[#008060] font-semibold"
                  : "text-[#6d7175]"
              }`}
            >
              <span className="w-5 h-5 rounded-full flex items-center justify-center border text-[10px] bg-white">
                3
              </span>
              Payment
            </button>
          </div>
        </div>

        {/* 2-Column Split: Form Journey (Left) + Persistent Sticky Summary (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Main Form Body */}
          <div className="lg:col-span-7 p-6 sm:p-8 border-b lg:border-b-0 lg:border-r border-[#e1e3e5]">
            {currentStep === "information" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#202223]">
                    Contact & Shipping Address
                  </h3>
                  <span className="text-xs text-[#6d7175]">
                    Logged in as {formData.email}
                  </span>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-[11px] font-medium text-[#6d7175]">Email Address</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full mt-1 px-3 py-2 text-xs border border-[#e1e3e5] rounded-md focus:border-[#008060] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-medium text-[#6d7175]">First Name</label>
                      <input
                        type="text"
                        value={formData.firstName}
                        onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                        className="w-full mt-1 px-3 py-2 text-xs border border-[#e1e3e5] rounded-md focus:border-[#008060] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-[#6d7175]">Last Name</label>
                      <input
                        type="text"
                        value={formData.lastName}
                        onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                        className="w-full mt-1 px-3 py-2 text-xs border border-[#e1e3e5] rounded-md focus:border-[#008060] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-medium text-[#6d7175]">Street Address</label>
                    <input
                      type="text"
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      className="w-full mt-1 px-3 py-2 text-xs border border-[#e1e3e5] rounded-md focus:border-[#008060] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] font-medium text-[#6d7175]">City</label>
                      <input
                        type="text"
                        value={formData.city}
                        onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                        className="w-full mt-1 px-3 py-2 text-xs border border-[#e1e3e5] rounded-md focus:border-[#008060] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-[#6d7175]">State</label>
                      <input
                        type="text"
                        value={formData.state}
                        onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                        className="w-full mt-1 px-3 py-2 text-xs border border-[#e1e3e5] rounded-md focus:border-[#008060] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-[#6d7175]">Postal Code</label>
                      <input
                        type="text"
                        value={formData.zip}
                        onChange={(e) => setFormData({ ...formData, zip: e.target.value })}
                        className="w-full mt-1 px-3 py-2 text-xs border border-[#e1e3e5] rounded-md focus:border-[#008060] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 flex items-center justify-end">
                  <button
                    onClick={() => setCurrentStep("shipping")}
                    className="px-5 py-2.5 bg-[#008060] hover:bg-[#006e52] text-white rounded-lg text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-colors"
                  >
                    Continue to Shipping
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {currentStep === "shipping" && (
              <div className="space-y-4">
                <div className="bg-[#fafbfc] border border-[#e1e3e5] rounded-lg p-3 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-[#6d7175]">Ship to:</span>
                    <span className="font-medium text-[#202223]">
                      {formData.address}, {formData.city} {formData.zip}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6d7175]">Contact:</span>
                    <span className="font-medium text-[#202223]">{formData.email}</span>
                  </div>
                </div>

                <h3 className="text-sm font-semibold text-[#202223] pt-2">
                  Select Shipping Tier
                </h3>

                <div className="space-y-2.5">
                  <label
                    onClick={() => setFormData({ ...formData, shippingMethod: "standard" })}
                    className={`flex items-center justify-between p-3.5 rounded-lg border cursor-pointer transition-all ${
                      formData.shippingMethod === "standard"
                        ? "border-[#008060] bg-[#f0f9f6] ring-1 ring-[#008060]"
                        : "border-[#e1e3e5] hover:bg-gray-50"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Truck className="w-4 h-4 text-[#008060]" />
                      <div>
                        <p className="text-xs font-semibold text-[#202223]">
                          Standard Ground Delivery
                        </p>
                        <p className="text-[11px] text-[#6d7175]">3-5 Business Days</p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#202223]">$12.00</span>
                  </label>

                  <label
                    onClick={() => setFormData({ ...formData, shippingMethod: "express" })}
                    className={`flex items-center justify-between p-3.5 rounded-lg border cursor-pointer transition-all ${
                      formData.shippingMethod === "express"
                        ? "border-[#008060] bg-[#f0f9f6] ring-1 ring-[#008060]"
                        : "border-[#e1e3e5] hover:bg-gray-50"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Clock className="w-4 h-4 text-[#008060]" />
                      <div>
                        <p className="text-xs font-semibold text-[#202223]">
                          DHL Express Air Priority
                        </p>
                        <p className="text-[11px] text-[#6d7175]">Next Business Day Delivery</p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#202223]">$25.00</span>
                  </label>
                </div>

                <div className="pt-4 flex items-center justify-between">
                  <button
                    onClick={() => setCurrentStep("information")}
                    className="text-xs text-[#008060] font-medium flex items-center gap-1 hover:underline"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Return to info
                  </button>
                  <button
                    onClick={() => setCurrentStep("payment")}
                    className="px-5 py-2.5 bg-[#008060] hover:bg-[#006e52] text-white rounded-lg text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-colors"
                  >
                    Continue to Payment
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {(currentStep === "payment" || currentStep === "confirmed") && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#202223]">
                    Payment Gateway
                  </h3>
                  <div className="flex items-center gap-1 text-[11px] text-[#008060] font-medium">
                    <Lock className="w-3 h-3" /> 256-bit Encrypted
                  </div>
                </div>

                <div className="border border-[#e1e3e5] rounded-lg p-4 space-y-3 bg-[#fafbfc]">
                  <div className="flex items-center gap-2 mb-2">
                    <CreditCard className="w-4 h-4 text-[#202223]" />
                    <span className="text-xs font-semibold text-[#202223]">Credit Card</span>
                  </div>

                  <div>
                    <label className="text-[11px] font-medium text-[#6d7175]">Card Number</label>
                    <input
                      type="text"
                      value={formData.cardNumber}
                      readOnly
                      className="w-full mt-1 px-3 py-2 text-xs border border-[#e1e3e5] rounded-md bg-white font-mono"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-medium text-[#6d7175]">Expiration Date</label>
                      <input
                        type="text"
                        value={formData.expiry}
                        readOnly
                        className="w-full mt-1 px-3 py-2 text-xs border border-[#e1e3e5] rounded-md bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-[#6d7175]">Security Code</label>
                      <input
                        type="password"
                        value={formData.cvc}
                        readOnly
                        className="w-full mt-1 px-3 py-2 text-xs border border-[#e1e3e5] rounded-md bg-white font-mono"
                      />
                    </div>
                  </div>
                </div>

                {currentStep === "confirmed" ? (
                  <div className="p-4 bg-[#e3f1df] border border-[#aee9d1] rounded-lg text-center space-y-2">
                    <CheckCircle2 className="w-8 h-8 text-[#008060] mx-auto" />
                    <h4 className="text-xs font-bold text-[#008060]">
                      Transaction Complete! Order #ZED-89240
                    </h4>
                    <p className="text-[11px] text-[#202223]">
                      Confirmation receipt dispatched to {formData.email}.
                    </p>
                  </div>
                ) : (
                  <div className="pt-4 flex items-center justify-between">
                    <button
                      onClick={() => setCurrentStep("shipping")}
                      className="text-xs text-[#008060] font-medium flex items-center gap-1 hover:underline"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Return to shipping
                    </button>
                    <button
                      onClick={() => setCurrentStep("confirmed")}
                      className="px-6 py-2.5 bg-[#008060] hover:bg-[#006e52] text-white rounded-lg text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-colors"
                    >
                      Pay ${grandTotal.toFixed(2)}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Persistent Sticky Order Summary Card (Right) */}
          <div className="lg:col-span-5 p-6 bg-[#fafbfc] flex flex-col justify-between">
            <div>
              <h3 className="text-xs font-bold text-[#6d7175] uppercase tracking-wider mb-4">
                Order Summary ({cartItems.length})
              </h3>

              {/* Items List */}
              <div className="space-y-3 divide-y divide-[#ebebeb] mb-6">
                {cartItems.map((item) => (
                  <div key={item.id} className="pt-3 first:pt-0 flex items-center gap-3">
                    <div className="relative w-12 h-12 bg-white rounded-lg border border-[#e1e3e5] overflow-hidden flex-shrink-0">
                      <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                      <span className="absolute -top-1 -right-1 bg-gray-600 text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center font-bold">
                        {item.quantity}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[#202223] truncate">{item.name}</p>
                      <p className="text-[10px] text-[#6d7175]">{item.variant}</p>
                    </div>
                    <span className="text-xs font-medium text-[#202223]">
                      ${(item.price * item.quantity).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Cost Calculations */}
              <div className="space-y-2 border-t border-[#e1e3e5] pt-4 text-xs">
                <div className="flex justify-between text-[#6d7175]">
                  <span>Subtotal</span>
                  <span className="text-[#202223] font-medium">${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[#6d7175]">
                  <span>Estimated Shipping</span>
                  <span className="text-[#202223] font-medium">${shippingFee.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[#6d7175]">
                  <span>Estimated Taxes (CA 8.25%)</span>
                  <span className="text-[#202223] font-medium">${taxes.toFixed(2)}</span>
                </div>
                <div className="flex justify-between border-t border-[#e1e3e5] pt-3 text-sm font-bold text-[#202223]">
                  <span>Total</span>
                  <span className="text-[#008060]">${grandTotal.toFixed(2)}</span>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-[#e1e3e5] flex items-center gap-2 text-[11px] text-[#6d7175]">
              <ShieldCheck className="w-4 h-4 text-[#008060]" />
              <span>Covered by Polaris Guaranteed Merchant Escrow</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. AUTOMATED ORDER FULFILLMENT TIMELINE STEPPER */}
      <div className="bg-white border border-[#e1e3e5] rounded-xl p-6 shadow-xs">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-sm font-semibold text-[#202223]">
              Fulfillment & Dispatch Pipeline
            </h3>
            <p className="text-xs text-[#6d7175]">
              Real-time milestone tracking synced with carrier telemetry.
            </p>
          </div>
          <PolarisBadge status="info" size="small">
            Live Courier Sync
          </PolarisBadge>
        </div>

        <div className="relative pl-6 border-l-2 border-[#e1e3e5] space-y-6">
          {orderEvents.map((evt, idx) => (
            <div key={evt.id} className="relative group">
              {/* Stepper Dot */}
              <div
                className={`absolute -left-[31px] top-0 w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all ${
                  evt.status === "completed"
                    ? "bg-[#008060] border-white ring-2 ring-[#008060]"
                    : evt.status === "current"
                    ? "bg-white border-[#008060] ring-2 ring-[#008060] animate-pulse"
                    : "bg-gray-100 border-gray-300"
                }`}
              >
                {evt.status === "completed" && <CheckCircle2 className="w-2.5 h-2.5 text-white" />}
              </div>

              {/* Event Content */}
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#202223]">{evt.title}</span>
                  <span className="text-[10px] text-[#8c9196] font-mono">{evt.timestamp}</span>
                </div>
                <p className="text-xs text-[#6d7175]">{evt.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
