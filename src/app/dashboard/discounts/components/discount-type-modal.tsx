"use client";

import React from "react";
import Link from "next/link";

interface DiscountTypeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function DiscountTypeModal({ isOpen, onClose }: DiscountTypeModalProps) {
  if (!isOpen) return null;

  const discountTypes = [
    {
      title: "Amount off products",
      description: "Discount specific products or collections of products",
      href: "/dashboard/discounts/new/amount-off-product",
      icon: (
        <svg className="w-5 h-5 text-neutral-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
          <circle cx="7.5" cy="7.5" r="1.5" />
        </svg>
      ),
    },
    {
      title: "Buy X get Y",
      description: "Discount specific products or collections of products",
      href: "/dashboard/discounts/new/buy-x-get-y",
      icon: (
        <svg className="w-5 h-5 text-neutral-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
          <line x1="3" y1="6" x2="21" y2="6" />
          <path d="M16 10a4 4 0 0 1-8 0" />
        </svg>
      ),
    },
    {
      title: "Amount off order",
      description: "Discount the total order amount",
      href: "/dashboard/discounts/new/amount-off-order",
      icon: (
        <svg className="w-5 h-5 text-neutral-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <line x1="2" y1="10" x2="22" y2="10" />
        </svg>
      ),
    },
    {
      title: "Free shipping",
      description: "Offer free shipping on an order",
      href: "/dashboard/discounts/new/free-shipping",
      icon: (
        <svg className="w-5 h-5 text-neutral-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <rect x="1" y="3" width="15" height="13" />
          <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
          <circle cx="5.5" cy="18.5" r="2.5" />
          <circle cx="18.5" cy="18.5" r="2.5" />
        </svg>
      ),
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div 
        className="w-full max-w-[560px] bg-white rounded-2xl shadow-2xl border border-neutral-200 overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100">
          <h2 className="text-base font-semibold text-neutral-900 tracking-tight">Select discount type</h2>
          <button 
            onClick={onClose}
            className="p-1 rounded-lg text-neutral-600 hover:text-neutral-700 hover:bg-neutral-100 transition-colors"
            aria-label="Close modal"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Options List */}
        <div className="p-3 divide-y divide-neutral-100">
          {discountTypes.map((type) => (
            <Link
              key={type.href}
              href={type.href}
              onClick={onClose}
              className="flex items-center justify-between p-4 rounded-xl hover:bg-neutral-50 group transition-all"
            >
              <div className="flex items-start gap-4">
                <div className="p-2.5 rounded-xl bg-neutral-100 text-neutral-700 group-hover:bg-neutral-200/80 transition-colors shrink-0">
                  {type.icon}
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-neutral-900 group-hover:text-emerald-700 transition-colors">
                    {type.title}
                  </h3>
                  <p className="text-xs text-neutral-500 mt-0.5 leading-relaxed">
                    {type.description}
                  </p>
                </div>
              </div>
              <svg 
                className="w-4 h-4 text-neutral-600 group-hover:text-neutral-700 group-hover:translate-x-0.5 transition-all shrink-0 ml-3" 
                viewBox="0 0 24 24" 
                fill="none" 
                stroke="currentColor" 
                strokeWidth="2"
              >
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </Link>
          ))}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-neutral-50 border-t border-neutral-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-neutral-700 bg-white border border-neutral-200 hover:bg-neutral-100 rounded-lg transition-colors shadow-2xs"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
