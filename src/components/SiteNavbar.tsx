"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function SiteNavbar() {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  // NEVER render marketing navbar on merchant dashboard or app routes
  if (
    pathname?.startsWith("/dashboard") ||
    pathname?.startsWith("/builder") ||
    pathname?.startsWith("/login") ||
    pathname?.startsWith("/create-store") ||
    pathname?.startsWith("/s/")
  ) {
    return null;
  }

  // Close on ESC
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setIsOpen(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Prevent background scrolling when menu is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  return (
    <>
      <header
        className="fixed top-0 left-0 right-0 z-[9999] pointer-events-none flex justify-center"
        style={{ fontFamily: "'Montserrat', sans-serif" }}
      >
        {/* The Native Cyrclo Notch Container */}
        <div
          onClick={() => setIsOpen(!isOpen)}
          className="pointer-events-auto cursor-pointer relative flex items-center justify-center transition-all duration-300 hover:brightness-125"
          style={{
            width: "14rem",
            height: "2.5rem",
            backgroundImage: "url('/6995302bd78651f6cf0f7066/699f30f4a518914938ab61f2_notch.svg')",
            backgroundPosition: "50% 0",
            backgroundRepeat: "no-repeat",
            backgroundSize: "contain",
          }}
          aria-label="Toggle navigation menu"
          role="button"
          tabIndex={0}
        >
          {/* 3 Animated Menu Lines */}
          <div className="flex flex-col items-center justify-center gap-1 w-5 h-4 select-none">
            <span
              className={`block w-full h-[1.5px] bg-black transition-all duration-300 origin-center ${
                isOpen ? "translate-y-[5.5px] rotate-45" : ""
              }`}
            />
            <span
              className={`block w-full h-[1.5px] bg-black transition-all duration-300 ${
                isOpen ? "opacity-0" : ""
              }`}
            />
            <span
              className={`block w-full h-[1.5px] bg-black transition-all duration-300 origin-center ${
                isOpen ? "-translate-y-[5.5px] -rotate-45" : ""
              }`}
            />
          </div>
        </div>
      </header>

      {/* Full-Screen Glassmorphic Menu Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-black/80 backdrop-blur-2xl transition-all duration-300 animate-fadeIn"
          onClick={() => setIsOpen(false)}
          style={{ fontFamily: "'Montserrat', sans-serif" }}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#0a0a0a]/95 p-8 shadow-2xl relative overflow-hidden flex flex-col items-center text-center animate-scaleUp"
            onClick={(e) => e.stopPropagation()}
            style={{
              boxShadow: "0 20px 60px rgba(0,0,0,0.9)",
            }}
          >
            {/* Logo and Tagline */}
            <div className="mb-6 flex flex-col items-center">
              <span className="text-xl font-bold tracking-tight text-white flex items-center gap-1">
                ZEDOT
              </span>
              <span className="text-[10px] tracking-widest uppercase text-emerald-400 font-semibold mt-1">
                Commerce, Built In.
              </span>
            </div>

            {/* Menu Links */}
            <nav className="w-full flex flex-col items-center gap-2 mb-6">
              {[
                { label: "Home", href: "/" },
                { label: "Features", href: "/features.html" },
                { label: "Pricing", href: "/pricing.html" },
                { label: "Merchants", href: "/case-studies.html" },
                { label: "About", href: "/about.html" },
                { label: "Blog", href: "/blog.html" },
                { label: "Contact", href: "/contact.html" },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                  className="w-full py-1.5 text-sm font-medium text-white/80 hover:text-white hover:tracking-wider transition-all duration-200"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="w-full h-px bg-white/10 mb-6" />

            {/* Action Buttons */}
            <div className="w-full flex flex-col gap-2.5">
              <Link
                href="/login"
                onClick={() => setIsOpen(false)}
                className="w-full py-2.5 rounded-full border border-white/20 bg-white/5 hover:bg-white/10 text-xs font-semibold text-white tracking-wide transition-all duration-200"
              >
                Sign In
              </Link>
              <Link
                href="/create-store"
                onClick={() => setIsOpen(false)}
                className="w-full py-2.5 rounded-full bg-white hover:bg-neutral-200 text-xs font-bold text-black tracking-wide shadow-md transition-all duration-200"
              >
                Create Store
              </Link>
            </div>

            {/* Social Icons */}
            <div className="mt-6 flex items-center justify-center gap-4">
              {/* WhatsApp */}
              <a
                href="https://wa.me/923215925249"
                target="_blank"
                rel="noreferrer"
                aria-label="WhatsApp"
                className="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center text-white/60 hover:text-emerald-400 hover:border-emerald-500/40 transition-colors"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12.001 2C6.477 2 2 6.477 2 12c0 1.891.526 3.662 1.442 5.177L2 22l4.982-1.411A9.957 9.957 0 0012 22c5.524 0 10-4.477 10-10s-4.476-10-10-10zm5.419 14.167c-.226.634-1.312 1.218-1.808 1.272-.496.054-1.127.079-3.488-.9-2.844-1.179-4.66-4.088-4.802-4.276-.142-.188-1.151-1.534-1.151-2.926 0-1.392.73-2.076.988-2.36.258-.284.563-.355.75-.355.188 0 .375.002.539.01.175.008.411-.067.643.491.24.577.82 2.003.892 2.148.072.145.12.316.024.508-.096.192-.144.312-.288.484-.144.172-.303.384-.433.516-.144.144-.294.3-.127.587.168.288.745 1.229 1.6 1.99 1.102.981 2.03 1.285 2.318 1.429.288.144.456.12.624-.072.168-.192.72-841.912-1.129.192-.288.384-.24.648-.144.264.096 1.68.792 1.968.936.288.144.48.216.552.336.072.12.072.696-.154 1.33z" />
                </svg>
              </a>

              {/* Instagram */}
              <a
                href="https://www.instagram.com/zedwix"
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
                className="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center text-white/60 hover:text-emerald-400 hover:border-emerald-500/40 transition-colors"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12.001 9C10.344 9 9 10.343 9 12c0 1.657 1.344 3 3.001 3 1.658 0 3-1.343 3-3 0-1.657-1.342-3-3-3zm0 4.8c-.994 0-1.8-.806-1.8-1.8 0-.994.806-1.8 1.8-1.8.994 0 1.8.806 1.8 1.8 0 .994-.806 1.8-1.8 1.8zm5.25-5.051a.7.7 0 11-1.4 0 .7.7 0 011.4 0zM12.001 2C14.718 2 15.057 2.01 16.124 2.06c1.064.05 1.79.218 2.428.465.659.254 1.216.598 1.771 1.153.556.556.899 1.114 1.154 1.772.247.637.415 1.363.465 2.427.047 1.067.06 1.406.06 4.123s-.01 3.056-.06 4.123c-.05 1.064-.218 1.79-.465 2.428-.255.659-.598 1.216-1.154 1.772-.555.555-1.112.898-1.771 1.153-.638.247-1.364.416-2.428.465-1.067.048-1.406.06-4.123.06s-3.057-.01-4.124-.06c-1.064-.05-1.789-.218-2.427-.465-.659-.255-1.216-.598-1.772-1.153-.556-.556-.898-1.113-1.153-1.772-.248-.638-.415-1.364-.465-2.428C2.013 15.056 2 14.717 2 12s.01-3.056.06-4.123c.05-1.064.217-1.79.465-2.427.255-.658.597-1.216 1.153-1.772.556-.555 1.113-.899 1.772-1.153.638-.247 1.363-.415 2.427-.465C8.944 2.013 9.283 2 12.001 2z" />
                </svg>
              </a>

              {/* LinkedIn */}
              <a
                href="https://www.linkedin.com/in/zedwix"
                target="_blank"
                rel="noreferrer"
                aria-label="LinkedIn"
                className="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center text-white/60 hover:text-emerald-400 hover:border-emerald-500/40 transition-colors"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                </svg>
              </a>

              {/* Facebook */}
              <a
                href="https://www.facebook.com/zedwix"
                target="_blank"
                rel="noreferrer"
                aria-label="Facebook"
                className="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center text-white/60 hover:text-emerald-400 hover:border-emerald-500/40 transition-colors"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M14 13.5h2.5l1-4H14v-2c0-1.03.97-2 2-2h1.5V2.14c-.32-.04-1.55-.14-2.85-.14-2.71 0-4.65 1.66-4.65 4.7v2.8H7v4h3v8.5h4v-8.5z" />
                </svg>
              </a>
            </div>

            {/* Footer Credits */}
            <p className="mt-5 text-[10px] text-white/40">
              Brought to you by <strong className="text-white/70">ZEDOT</strong> • Created by <strong className="text-white/70">Zain ul Abidin</strong>
            </p>
          </div>
        </div>
      )}
    </>
  );
}
