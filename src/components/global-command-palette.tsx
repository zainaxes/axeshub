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
      className="fixed inset-0 z-50 bg-[#000000]/40 flex items-start justify-center pt-20 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#d6d1dc] border border-[#a59cb0] rounded-2xl shadow-[0_8px_24px_rgba(0,0,0,0.12)] max-w-xl w-full overflow-hidden text-[#000000]"
      >
        <div className="flex items-center px-4 h-12 border-b border-[#a59cb0] gap-3">
          <Search className="w-4 h-4 text-[#3d3745] stroke-[1.5] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages or actions"
            className="w-full bg-transparent text-sm text-[#000000] placeholder:text-[#3d3745] outline-none"
            autoFocus
          />
          <button
            onClick={onClose}
            aria-label="Close palette"
            className="p-1 text-[#3d3745] hover:text-[#000000] rounded-md hover:bg-[#bbb4c4] cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#3d3745]">
              No matching pages or actions for &ldquo;{query}&rdquo;
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              return (
                <button
                  key={idx}
                  onClick={() => handleSelect(item.href)}
                  className="w-full flex items-center justify-between px-3 h-10 rounded-lg hover:bg-[#bbb4c4] text-left transition-colors group cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-4 h-4 flex items-center justify-center text-[#3d3745] group-hover:text-[#000000]">
                      <Icon className="w-4 h-4 stroke-[1.5]" />
                    </span>
                    <span className="text-sm font-medium text-[#000000]">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#3d3745]">{item.category}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#3d3745] group-hover:text-[#000000] stroke-[1.5]" />
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 bg-[#bbb4c4] border-t border-[#a59cb0] flex items-center justify-between text-xs text-[#3d3745]">
          <span>Jump to workspace route</span>
          <span>
            <kbd className="px-1.5 py-0.5 bg-[#d6d1dc] border border-[#968da3] rounded font-mono text-[11px] text-[#000000]">
              Esc
            </kbd>{" "}
            to close
          </span>
        </div>
      </div>
    </div>
  );
}
