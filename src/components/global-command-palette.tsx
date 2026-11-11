"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Package,
  ShoppingBag,
  Tag,
  Users,
  BarChart3,
  Store,
  Settings,
  Plus,
  ArrowRight,
  X,
  CreditCard,
} from "lucide-react";

interface GlobalCommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  storeSlug?: string;
}

export function GlobalCommandPalette({ isOpen, onClose }: GlobalCommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const quickLinks = [
    { label: "Orders", href: "/dashboard/orders", icon: ShoppingBag, category: "Navigation" },
    { label: "Products", href: "/dashboard/products", icon: Package, category: "Navigation" },
    { label: "Discounts", href: "/dashboard/discounts", icon: Tag, category: "Navigation" },
    { label: "Customers", href: "/dashboard/customers", icon: Users, category: "Navigation" },
    { label: "Analytics", href: "/dashboard/analytics", icon: BarChart3, category: "Navigation" },
    { label: "Point of sale", href: "/dashboard/pos", icon: Store, category: "Navigation" },
    { label: "Store settings", href: "/dashboard/settings", icon: Settings, category: "Navigation" },
    { label: "Add product", href: "/dashboard/products/new", icon: Plus, category: "Actions" },
    { label: "Create discount", href: "/dashboard/discounts", icon: Plus, category: "Actions" },
    { label: "Open register session", href: "/dashboard/pos/register-sessions", icon: CreditCard, category: "Actions" },
  ];

  const filtered = quickLinks.filter((item) =>
    item.label.toLowerCase().includes(query.toLowerCase())
  );

  const handleSelect = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1a1917]/40 flex items-start justify-center pt-20 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#fdfcf9] border border-[#e4e2da] rounded-2xl shadow-[0_8px_24px_rgba(26,25,23,0.12)] max-w-xl w-full overflow-hidden text-[#1a1917]"
      >
        <div className="flex items-center px-4 h-12 border-b border-[#e4e2da] gap-3">
          <Search className="w-4 h-4 text-[#68645b] stroke-[1.5] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages or actions"
            className="w-full bg-transparent text-sm text-[#1a1917] placeholder:text-[#68645b] outline-none"
            autoFocus
          />
          <button
            onClick={onClose}
            aria-label="Close palette"
            className="p-1 text-[#68645b] hover:text-[#1a1917] rounded-md hover:bg-[#efeee8] cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#68645b]">
              No matching pages or actions for &ldquo;{query}&rdquo;
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              return (
                <button
                  key={idx}
                  onClick={() => handleSelect(item.href)}
                  className="w-full flex items-center justify-between px-3 h-10 rounded-lg hover:bg-[#efeee8] text-left transition-colors group cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-4 h-4 flex items-center justify-center text-[#68645b] group-hover:text-[#1a1917]">
                      <Icon className="w-4 h-4 stroke-[1.5]" />
                    </span>
                    <span className="text-sm font-medium text-[#1a1917]">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#68645b]">{item.category}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#68645b] group-hover:text-[#1a1917] stroke-[1.5]" />
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 bg-[#efeee8] border-t border-[#e4e2da] flex items-center justify-between text-xs text-[#68645b]">
          <span>Jump to workspace route</span>
          <span>
            <kbd className="px-1.5 py-0.5 bg-[#fdfcf9] border border-[#dcd9cf] rounded font-mono text-[11px] text-[#1a1917]">
              Esc
            </kbd>{" "}
            to close
          </span>
        </div>
      </div>
    </div>
  );
}
