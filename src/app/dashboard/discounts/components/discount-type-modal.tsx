"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight, CreditCard, ShoppingBag, Tag, Truck, X } from "lucide-react";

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
      icon: <Tag className="w-4 h-4 text-[#000000]" strokeWidth={1.5} />,
    },
    {
      title: "Buy X get Y",
      description: "Discount specific products or collections of products",
      href: "/dashboard/discounts/new/buy-x-get-y",
      icon: <ShoppingBag className="w-4 h-4 text-[#000000]" strokeWidth={1.5} />,
    },
    {
      title: "Amount off order",
      description: "Discount the total order amount",
      href: "/dashboard/discounts/new/amount-off-order",
      icon: <CreditCard className="w-4 h-4 text-[#000000]" strokeWidth={1.5} />,
    },
    {
      title: "Free shipping",
      description: "Offer free shipping on an order",
      href: "/dashboard/discounts/new/free-shipping",
      icon: <Truck className="w-4 h-4 text-[#000000]" strokeWidth={1.5} />,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#000000]/50"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[540px] bg-[#d6d1dc] rounded-xl shadow-xl border border-[#a59cb0] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#a59cb0]">
          <h2 className="text-sm font-semibold text-[#000000]">Select discount type</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-[#1f1c24] hover:text-[#000000] hover:bg-[#bbb4c4] transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Options list */}
        <div className="p-3 divide-y divide-[#a59cb0]">
          {discountTypes.map((type) => (
            <Link
              key={type.href}
              href={type.href}
              onClick={onClose}
              className="flex items-center justify-between p-3.5 rounded-lg hover:bg-[#c8c2cf] group transition-colors"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-lg bg-[#bbb4c4] border border-[#a59cb0] flex items-center justify-center shrink-0">
                  {type.icon}
                </div>
                <div>
                  <h3 className="text-sm font-medium text-[#000000]">
                    {type.title}
                  </h3>
                  <p className="text-xs text-[#1f1c24] mt-0.5 leading-relaxed">
                    {type.description}
                  </p>
                </div>
              </div>
              <ChevronRight
                className="w-4 h-4 text-[#3d3745] group-hover:text-[#000000] transition-colors shrink-0 ml-3"
                strokeWidth={1.5}
              />
            </Link>
          ))}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-[#c8c2cf] border-t border-[#a59cb0] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3.5 text-xs font-medium text-[#000000] bg-[#d6d1dc] border border-[#968da3] hover:bg-[#bbb4c4] rounded-lg transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
