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
      title: "Order placed & verified",
      timestamp: "Today, 10:14 AM",
      desc: "Confirmed on ledger. Order #ZED-89240.",
      status: "completed",
    },
    {
      id: "ev-2",
      title: "Allocation & pick pack",
      timestamp: "Today, 11:30 AM",
      desc: "Warehouse Bin A-14 dispatched items to packing station.",
      status: "completed",
    },
    {
      id: "ev-3",
      title: "Courier handoff & dispatch",
      timestamp: "In progress",
      desc: "Waybill generated with Trax Express (Tracking #TRX-992182).",
      status: "current",
    },
    {
      id: "ev-4",
      title: "Out for delivery",
      timestamp: "Pending",
      desc: "Local courier route optimization pending arrival at hub.",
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
      <div className="bg-[#d6d1dc] border border-[#a59cb0] rounded-xl overflow-hidden">
        {/* Step Indicator Header */}
        <div className="border-b border-[#a59cb0] bg-[#c8c2cf] px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#005454]" strokeWidth={1.5} />
            <span className="text-xs font-semibold text-[#000000]">
              Checkout pipeline
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium">
            <button
              onClick={() => setCurrentStep("information")}
              className={`flex items-center gap-1.5 ${
                currentStep === "information"
                  ? "text-[#005454] font-semibold"
                  : "text-[#1f1c24]"
              }`}
            >
              <span className="w-5 h-5 rounded-full flex items-center justify-center border border-[#968da3] text-[10px] bg-[#d6d1dc] font-mono tabular-nums">
                1
              </span>
              Information
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-[#3d3745]" strokeWidth={1.5} />
            <button
              onClick={() => setCurrentStep("shipping")}
              className={`flex items-center gap-1.5 ${
                currentStep === "shipping"
                  ? "text-[#005454] font-semibold"
                  : "text-[#1f1c24]"
              }`}
            >
              <span className="w-5 h-5 rounded-full flex items-center justify-center border border-[#968da3] text-[10px] bg-[#d6d1dc] font-mono tabular-nums">
                2
              </span>
              Shipping
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-[#3d3745]" strokeWidth={1.5} />
            <button
              onClick={() => setCurrentStep("payment")}
              className={`flex items-center gap-1.5 ${
                currentStep === "payment" || currentStep === "confirmed"
                  ? "text-[#005454] font-semibold"
                  : "text-[#1f1c24]"
              }`}
            >
              <span className="w-5 h-5 rounded-full flex items-center justify-center border border-[#968da3] text-[10px] bg-[#d6d1dc] font-mono tabular-nums">
                3
              </span>
              Payment
            </button>
          </div>
        </div>

        {/* 2-Column Split: Form Journey (Left) + Persistent Sticky Summary (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Main Form Body */}
          <div className="lg:col-span-7 p-6 sm:p-8 border-b lg:border-b-0 lg:border-r border-[#a59cb0]">
            {currentStep === "information" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#000000]">
                    Contact & shipping address
                  </h3>
                  <span className="text-xs text-[#1f1c24]">
                    Signed in as {formData.email}
                  </span>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-[11px] font-medium text-[#1f1c24]">Email address</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full h-9 mt-1 px-3 text-xs bg-[#d6d1dc] text-[#000000] border border-[#968da3] rounded-lg focus:border-[#000000] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-medium text-[#1f1c24]">First name</label>
                      <input
                        type="text"
                        value={formData.firstName}
                        onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                      className="w-full h-9 mt-1 px-3 text-xs bg-[#d6d1dc] text-[#000000] border border-[#968da3] rounded-lg focus:border-[#000000] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-[#1f1c24]">Last name</label>
                      <input
                        type="text"
                        value={formData.lastName}
                        onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                      className="w-full h-9 mt-1 px-3 text-xs bg-[#d6d1dc] text-[#000000] border border-[#968da3] rounded-lg focus:border-[#000000] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-medium text-[#1f1c24]">Street address</label>
                    <input
                      type="text"
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      className="w-full h-9 mt-1 px-3 text-xs bg-[#d6d1dc] text-[#000000] border border-[#968da3] rounded-lg focus:border-[#000000] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] font-medium text-[#1f1c24]">City</label>
                      <input
                        type="text"
                        value={formData.city}
                        onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      className="w-full h-9 mt-1 px-3 text-xs bg-[#d6d1dc] text-[#000000] border border-[#968da3] rounded-lg focus:border-[#000000] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-[#1f1c24]">State</label>
                      <input
                        type="text"
                        value={formData.state}
                        onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                      className="w-full h-9 mt-1 px-3 text-xs bg-[#d6d1dc] text-[#000000] border border-[#968da3] rounded-lg focus:border-[#000000] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-[#1f1c24]">Postal code</label>
                      <input
                        type="text"
                        value={formData.zip}
                        onChange={(e) => setFormData({ ...formData, zip: e.target.value })}
                      className="w-full h-9 mt-1 px-3 text-xs bg-[#d6d1dc] text-[#000000] border border-[#968da3] rounded-lg focus:border-[#000000] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 flex items-center justify-end">
                  <button
                    onClick={() => setCurrentStep("shipping")}
                    className="h-9 px-5 bg-[#000000] hover:bg-[#1d1a22] text-[#e1dde7] rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors"
                  >
                    Continue to shipping
                    <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            )}

            {currentStep === "shipping" && (
              <div className="space-y-4">
                <div className="bg-[#c8c2cf] border border-[#a59cb0] rounded-lg p-3.5 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-[#1f1c24]">Ship to</span>
                    <span className="font-medium text-[#000000]">
                      {formData.address}, {formData.city} {formData.zip}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#1f1c24]">Contact</span>
                    <span className="font-medium text-[#000000]">{formData.email}</span>
                  </div>
                </div>

                <h3 className="text-sm font-semibold text-[#000000] pt-2">
                  Select shipping tier
                </h3>

                <div className="space-y-2.5">
                  <label
                    onClick={() => setFormData({ ...formData, shippingMethod: "standard" })}
                    className={`flex items-center justify-between p-3.5 rounded-lg border cursor-pointer transition-colors ${
                      formData.shippingMethod === "standard"
                        ? "border-[#15803d] bg-[#c6d4d2] ring-1 ring-[#15803d]"
                        : "border-[#a59cb0] hover:bg-[#c8c2cf]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Truck className="w-4 h-4 text-[#005454]" strokeWidth={1.5} />
                      <div>
                        <p className="text-xs font-semibold text-[#000000]">
                          Standard ground delivery
                        </p>
                        <p className="text-[11px] text-[#1f1c24]">3-5 business days</p>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-semibold text-[#000000] tabular-nums">PKR {shippingFee === 12 ? "12.00" : "12.00"}</span>
                  </label>

                  <label
                    onClick={() => setFormData({ ...formData, shippingMethod: "express" })}
                    className={`flex items-center justify-between p-3.5 rounded-lg border cursor-pointer transition-colors ${
                      formData.shippingMethod === "express"
                        ? "border-[#15803d] bg-[#c6d4d2] ring-1 ring-[#15803d]"
                        : "border-[#a59cb0] hover:bg-[#c8c2cf]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Clock className="w-4 h-4 text-[#005454]" strokeWidth={1.5} />
                      <div>
                        <p className="text-xs font-semibold text-[#000000]">
                          Trax Express priority
                        </p>
                        <p className="text-[11px] text-[#1f1c24]">Next business day delivery</p>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-semibold text-[#000000] tabular-nums">PKR 25.00</span>
                  </label>
                </div>

                <div className="pt-4 flex items-center justify-between">
                  <button
                    onClick={() => setCurrentStep("information")}
                    className="text-xs text-[#000000] font-medium flex items-center gap-1 hover:underline"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} /> Return to info
                  </button>
                  <button
                    onClick={() => setCurrentStep("payment")}
                    className="h-9 px-5 bg-[#000000] hover:bg-[#1d1a22] text-[#e1dde7] rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors"
                  >
                    Continue to payment
                    <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            )}

            {(currentStep === "payment" || currentStep === "confirmed") && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#000000]">
                    Payment gateway
                  </h3>
                  <div className="flex items-center gap-1 text-[11px] text-[#005454] font-medium">
                    <Lock className="w-3 h-3" strokeWidth={1.5} /> Encrypted session
                  </div>
                </div>

                <div className="border border-[#a59cb0] rounded-xl p-4 space-y-3 bg-[#c8c2cf]">
                  <div className="flex items-center gap-2 mb-2">
                    <CreditCard className="w-4 h-4 text-[#000000]" strokeWidth={1.5} />
                    <span className="text-xs font-medium text-[#000000]">Card payment</span>
                  </div>

                  <div>
                    <label className="text-[11px] font-medium text-[#1f1c24]">Card number</label>
                    <input
                      type="text"
                      value={formData.cardNumber}
                      readOnly
                      className="w-full h-9 mt-1 px-3 text-xs border border-[#968da3] rounded-lg bg-[#d6d1dc] text-[#000000] font-mono tabular-nums"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-medium text-[#1f1c24]">Expiration date</label>
                      <input
                        type="text"
                        value={formData.expiry}
                        readOnly
                      className="w-full h-9 mt-1 px-3 text-xs border border-[#968da3] rounded-lg bg-[#d6d1dc] text-[#000000] font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-[#1f1c24]">Security code</label>
                      <input
                        type="password"
                        value={formData.cvc}
                        readOnly
                      className="w-full h-9 mt-1 px-3 text-xs border border-[#968da3] rounded-lg bg-[#d6d1dc] text-[#000000] font-mono tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                {currentStep === "confirmed" ? (
                  <div className="p-4 bg-[#c6d4d2] border border-[#8fb3b0] rounded-xl text-center space-y-2">
                    <CheckCircle2 className="w-7 h-7 text-[#005454] mx-auto" strokeWidth={1.5} />
                    <h4 className="text-xs font-semibold text-[#005454] tabular-nums">
                      Transaction complete — Order #ZED-89240
                    </h4>
                    <p className="text-[11px] text-[#1f1c24]">
                      Confirmation receipt dispatched to {formData.email}.
                    </p>
                  </div>
                ) : (
                  <div className="pt-4 flex items-center justify-between">
                    <button
                      onClick={() => setCurrentStep("shipping")}
                    className="text-xs text-[#000000] font-medium flex items-center gap-1 hover:underline"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} /> Return to shipping
                    </button>
                    <button
                      onClick={() => setCurrentStep("confirmed")}
                      className="h-9 px-6 bg-[#000000] hover:bg-[#1d1a22] text-[#e1dde7] rounded-lg text-xs font-medium font-mono tabular-nums flex items-center gap-1.5 transition-colors"
                    >
                      Pay PKR {grandTotal.toFixed(2)}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Persistent Sticky Order Summary Card (Right) */}
          <div className="lg:col-span-5 p-6 bg-[#c8c2cf] flex flex-col justify-between">
            <div>
              <h3 className="text-xs font-semibold text-[#1f1c24] mb-4 tabular-nums">
                Order summary ({cartItems.length})
              </h3>

              {/* Items List */}
              <div className="space-y-3 divide-y divide-[#a59cb0] mb-6">
                {cartItems.map((item) => (
                  <div key={item.id} className="pt-3 first:pt-0 flex items-center gap-3">
                    <div className="relative w-12 h-12 bg-[#d6d1dc] rounded-lg border border-[#a59cb0] overflow-hidden shrink-0">
                      <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                      <span className="absolute -top-1 -right-1 bg-[#000000] text-[#e1dde7] text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-mono font-medium tabular-nums">
                        {item.quantity}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-[#000000] truncate">{item.name}</p>
                      <p className="text-[11px] text-[#1f1c24]">{item.variant}</p>
                    </div>
                    <span className="text-xs font-mono font-medium text-[#000000] tabular-nums">
                      PKR {(item.price * item.quantity).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Cost Calculations */}
              <div className="space-y-2 border-t border-[#a59cb0] pt-4 text-xs">
                <div className="flex justify-between text-[#1f1c24]">
                  <span>Subtotal</span>
                  <span className="text-[#000000] font-mono font-medium tabular-nums">PKR {subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[#1f1c24]">
                  <span>Estimated shipping</span>
                  <span className="text-[#000000] font-mono font-medium tabular-nums">PKR {shippingFee.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[#1f1c24]">
                  <span>Estimated taxes</span>
                  <span className="text-[#000000] font-mono font-medium tabular-nums">PKR {taxes.toFixed(2)}</span>
                </div>
                <div className="flex justify-between border-t border-[#a59cb0] pt-3 text-sm font-semibold text-[#000000]">
                  <span>Total</span>
                  <span className="font-mono text-[#005454] tabular-nums">PKR {grandTotal.toFixed(2)}</span>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-[#a59cb0] flex items-center gap-2 text-[11px] text-[#1f1c24]">
              <ShieldCheck className="w-4 h-4 text-[#005454]" strokeWidth={1.5} />
              <span>Protected by Axes Hub merchant settlement</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. AUTOMATED ORDER FULFILLMENT TIMELINE STEPPER */}
      <div className="bg-[#d6d1dc] border border-[#a59cb0] rounded-xl p-6">
        <div className="flex items-center justify-between mb-6 gap-4">
          <div>
                  <h3 className="text-sm font-semibold text-[#000000]">
              Fulfillment &amp; dispatch pipeline
            </h3>
            <p className="text-xs text-[#1f1c24] mt-0.5">
              Milestone tracking synced with courier telemetry.
            </p>
          </div>
          <PolarisBadge status="info" size="small">
            Live courier sync
          </PolarisBadge>
        </div>

        <div className="relative pl-6 border-l-2 border-[#a59cb0] space-y-6">
          {orderEvents.map((evt) => (
            <div key={evt.id} className="relative group">
              {/* Stepper Dot */}
              <div
                className={`absolute -left-[31px] top-0 w-4 h-4 rounded-full border-2 flex items-center justify-center transition-colors ${
                  evt.status === "completed"
                    ? "bg-[#006b6b] border-[#d6d1dc] ring-2 ring-[#006b6b]"
                    : evt.status === "current"
                    ? "bg-[#006b6b] border-[#d6d1dc] ring-2 ring-[#006b6b]"
                        : "border-[#a59cb0] hover:bg-[#c8c2cf]"
                }`}
              >
                {evt.status === "completed" && <CheckCircle2 className="w-2.5 h-2.5 text-[#e1dde7]" strokeWidth={2} />}
              </div>

              {/* Event Content */}
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#000000]">{evt.title}</span>
                  <span className="text-[11px] text-[#3d3745] font-mono tabular-nums">{evt.timestamp}</span>
                </div>
                <p className="text-xs text-[#1f1c24]">{evt.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
