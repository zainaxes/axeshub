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
  CreditCard
} from "lucide-react";

interface GlobalCommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  storeSlug?: string;
}

export function GlobalCommandPalette({ isOpen, onClose, storeSlug }: GlobalCommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        if (isOpen) {
          onClose();
        } else {
          // Trigger open
        }
      }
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
    { label: "Discounts & Promotions", href: "/dashboard/discounts", icon: Tag, category: "Navigation" },
    { label: "Customers", href: "/dashboard/customers", icon: Users, category: "Navigation" },
    { label: "Analytics & Reports", href: "/dashboard/analytics", icon: BarChart3, category: "Navigation" },
    { label: "Point of Sale (POS)", href: "/dashboard/pos", icon: Store, category: "Navigation" },
    { label: "Store Settings", href: "/dashboard/settings", icon: Settings, category: "Navigation" },
    { label: "Create Product", href: "/dashboard/products/new", icon: Plus, category: "Actions" },
    { label: "Create Discount Code", href: "/dashboard/discounts", icon: Plus, category: "Actions" },
    { label: "Open POS Register Session", href: "/dashboard/pos/register-sessions", icon: CreditCard, category: "Actions" },
  ];

  const filtered = quickLinks.filter((item) =>
    item.label.toLowerCase().includes(query.toLowerCase())
  );

  const handleSelect = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-2xs flex items-start justify-center pt-20 p-4">
      <div className="bg-[#1C1C1E] border border-white/10 rounded-2xl shadow-2xl max-w-xl w-full overflow-hidden text-white animate-in fade-in zoom-in-95 duration-150">
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-white/10 gap-3">
          <Search className="w-4 h-4 text-white/40 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command, page, or search query..."
            className="w-full bg-transparent text-sm text-white placeholder:text-white/40 outline-none"
            autoFocus
          />
          <button 
            onClick={onClose}
            className="p-1 text-white/40 hover:text-white rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results List */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-white/40">
              No matching pages or actions found for &ldquo;{query}&rdquo;
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              return (
                <button
                  key={idx}
                  onClick={() => handleSelect(item.href)}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-white/10 text-left transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-md bg-white/5 border border-white/10 flex items-center justify-center text-emerald-400 group-hover:bg-emerald-500/20 group-hover:border-emerald-500/40 transition-colors">
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="text-xs font-medium text-white/90 group-hover:text-white">
                        {item.label}
                      </div>
                      <div className="text-[10px] text-white/40">
                        {item.category}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-white/20 group-hover:text-white/60 transition-colors" />
                </button>
              );
            })
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="px-4 py-2 bg-white/5 border-t border-white/10 flex items-center justify-between text-[11px] text-white/40">
          <div className="flex items-center gap-2">
            <span>Navigation shortcuts</span>
          </div>
          <div className="flex items-center gap-3">
            <span><kbd className="px-1.5 py-0.5 bg-white/10 rounded font-mono text-[9px]">ESC</kbd> to close</span>
          </div>
        </div>
      </div>
    </div>
  );
}
