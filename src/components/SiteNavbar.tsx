"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";

const navLinks = [
  { label: "Features", href: "/features" },
  { label: "Architecture", href: "/architecture" },
  { label: "Pricing", href: "/pricing" },
  { label: "About", href: "/about" },
  { label: "Blog", href: "/blog" },
  { label: "Contact", href: "/contact" },
];

export default function SiteNavbar() {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  const shouldHide =
    pathname?.startsWith("/dashboard") ||
    pathname?.startsWith("/builder") ||
    pathname?.startsWith("/login") ||
    pathname?.startsWith("/create-store") ||
    pathname?.startsWith("/s/");

  useEffect(() => {
    if (shouldHide) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setIsOpen(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [shouldHide]);

  useEffect(() => {
    if (shouldHide) return;
    document.body.style.overflow = isOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen, shouldHide]);

  if (shouldHide) {
    return null;
  }

  return (
    <header className="sticky top-0 z-40 w-full bg-[#f7f6f2] border-b border-[#e4e2da]">
      <div className="max-w-[1280px] mx-auto px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Brand */}
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-[#1a1917] hover:opacity-80 transition-opacity"
        >
          <span className="w-7 h-7 rounded-md overflow-hidden border border-[#e4e2da] bg-[#fdfcf9] shrink-0">
            <img
              src="/axes-hub-logo.png"
              alt="Axes Hub"
              className="w-full h-full object-cover"
            />
          </span>
          <span className="text-[16px] font-medium tracking-[-0.01em] text-[#1a1917]">
            Axes Hub
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-6">
          {navLinks.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`text-sm transition-colors ${
                  active
                    ? "font-medium text-[#1a1917]"
                    : "font-normal text-[#5c5952] hover:text-[#1a1917]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="hidden md:flex items-center gap-4">
          <Link
            href="/login"
            className="text-sm font-normal text-[#5c5952] hover:text-[#1a1917] transition-colors"
          >
            Sign in
          </Link>
          <Link
            href="/create-store"
            className="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-[#1a1917] hover:bg-[#2e2c28] text-[#fdfcf9] text-sm font-medium transition-colors duration-150"
          >
            Start a store
          </Link>
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          aria-label={isOpen ? "Close menu" : "Open menu"}
          aria-expanded={isOpen}
          className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917]"
        >
          {isOpen ? (
            <X className="w-4 h-4 stroke-[1.5]" />
          ) : (
            <Menu className="w-4 h-4 stroke-[1.5]" />
          )}
        </button>
      </div>

      {/* Mobile Drawer */}
      {isOpen && (
        <div className="md:hidden border-t border-[#e4e2da] bg-[#f7f6f2] px-6 py-4 space-y-1">
          {navLinks.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsOpen(false)}
                className={`flex items-center h-10 px-3 rounded-lg text-sm ${
                  active
                    ? "bg-[#efeee8] font-medium text-[#1a1917]"
                    : "text-[#5c5952] hover:bg-[#efeee8] hover:text-[#1a1917]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <div className="pt-3 mt-3 border-t border-[#e4e2da] flex flex-col gap-2">
            <Link
              href="/login"
              onClick={() => setIsOpen(false)}
              className="flex items-center justify-center h-10 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-sm font-medium text-[#1a1917]"
            >
              Sign in
            </Link>
            <Link
              href="/create-store"
              onClick={() => setIsOpen(false)}
              className="flex items-center justify-center h-10 rounded-lg bg-[#1a1917] text-sm font-medium text-[#fdfcf9]"
            >
              Start a store
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
