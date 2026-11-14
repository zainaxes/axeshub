"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";

interface StoreProductSummary {
  id: string;
  name: string;
  slug: string;
  price: number;
  sale_price?: number | null;
  product_images?: { url: string }[];
  image_url?: string | null;
  categories?: { name: string } | null;
}

interface NavigationLink {
  label: string;
  href: string;
}

interface GrapesStorefrontPageProps {
  storeName: string;
  storeSlug: string;
  html: string;
  css: string;
  products: StoreProductSummary[];
  externalLibraries?: string[];
  navLinks?: NavigationLink[];
  footerLinks?: NavigationLink[];
}

export function GrapesStorefrontPage({
  storeName,
  storeSlug,
  html,
  css,
  products,
  externalLibraries = [],
  navLinks,
  footerLinks,
}: GrapesStorefrontPageProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Store-isolated external library loader & interactive/3D inline script runner
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const injectedNodes: HTMLElement[] = [];

    // 1. Load per-store external CSS/JS libraries (strictly scoped to this store's page lifecycle)
    for (const rawUrl of externalLibraries) {
      const url = String(rawUrl || "").trim();
      if (!url || (!url.startsWith("https://") && !url.startsWith("http://"))) continue;
      if (url.endsWith(".css") || url.includes("fonts.googleapis")) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = url;
        link.dataset.axesStoreLib = storeSlug;
        document.head.appendChild(link);
        injectedNodes.push(link);
      } else {
        const script = document.createElement("script");
        script.src = url;
        script.async = true;
        script.dataset.axesStoreLib = storeSlug;
        document.body.appendChild(script);
        injectedNodes.push(script);
      }
    }

    // 2. Execute inline <script> / <script type="module"> tags inside generated 3D/interactive HTML
    const inlineScripts = Array.from(root.querySelectorAll("script"));
    for (const oldScript of inlineScripts) {
      const newScript = document.createElement("script");
      Array.from(oldScript.attributes).forEach((attr) => {
        newScript.setAttribute(attr.name, attr.value);
      });
      newScript.textContent = oldScript.textContent;
      oldScript.parentNode?.replaceChild(newScript, oldScript);
      injectedNodes.push(newScript);
    }

    return () => {
      for (const node of injectedNodes) {
        if (node.parentNode) node.parentNode.removeChild(node);
      }
    };
  }, [html, externalLibraries, storeSlug]);

  // Hydrate dynamic [data-axes-product-grid] elements with live store products
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const grids = root.querySelectorAll<HTMLElement>("[data-axes-product-grid]");
    grids.forEach((gridEl) => {
      const limit = Number(gridEl.dataset.limit || "8");
      const list = products.slice(0, limit);
      if (list.length === 0) return;

      gridEl.innerHTML = list
        .map((p) => {
          const img = p.product_images?.[0]?.url || p.image_url || "";
          const hasSale = p.sale_price != null && p.sale_price < p.price;
          const displayPrice = hasSale ? p.sale_price! : p.price;
          const imgHtml = img
            ? `<img src="${img}" alt="${escapeHtml(p.name)}" class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />`
            : `<div class="w-full h-full flex items-center justify-center bg-neutral-100 text-neutral-400 text-xs uppercase tracking-widest">No Image</div>`;

          return `
            <a href="/s/${encodeURIComponent(storeSlug)}/products/${encodeURIComponent(p.slug)}" class="group block text-left">
              <div class="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-neutral-100 mb-3">
                ${imgHtml}
                ${hasSale ? `<span class="absolute top-3 left-3 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider bg-black text-white rounded-full">Sale</span>` : ""}
              </div>
              <div class="flex items-start justify-between gap-2">
                <div>
                  ${p.categories?.name ? `<p class="text-[11px] uppercase tracking-wider text-neutral-500 mb-0.5">${escapeHtml(p.categories.name)}</p>` : ""}
                  <h3 class="text-sm font-medium text-neutral-900 group-hover:underline">${escapeHtml(p.name)}</h3>
                </div>
                <div class="text-right shrink-0">
                  <span class="text-sm font-semibold text-neutral-900">$${Number(displayPrice).toLocaleString()}</span>
                  ${hasSale ? `<span class="block text-xs text-neutral-400 line-through">$${Number(p.price).toLocaleString()}</span>` : ""}
                </div>
              </div>
            </a>
          `;
        })
        .join("");
    });
  }, [products, storeSlug]);

  // Replace placeholder storefront links like #shop or /shop with live tenant routes
  const resolvedHtml = html
    .replace(/href=["']#shop["']/gi, `href="/s/${storeSlug}/shop"`)
    .replace(/href=["']#cart["']/gi, `href="/s/${storeSlug}/cart"`)
    .replace(/href=["']#account["']/gi, `href="/s/${storeSlug}/account"`)
    .replace(/href=["']\/shop["']/gi, `href="/s/${storeSlug}/shop"`)
    .replace(/href=["']\/cart["']/gi, `href="/s/${storeSlug}/cart"`);

  return (
    <div className="min-h-screen flex flex-col bg-white text-neutral-900">
      {/* Google Fonts & Tailwind Runtime for unconstrained custom-styled pages */}
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=DM+Sans:wght@400;500;700&family=Inter:wght@300;400;500;600;700&family=Outfit:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&family=Syne:wght@500;600;700;800&display=swap"
      />
      <script src="https://cdn.tailwindcss.com" async={false} />

      {/* Single Source of Truth Navigation Header */}
      <nav className="w-full border-b border-black/10 bg-white/95 backdrop-blur-md px-4 sm:px-8 h-16 flex items-center justify-between text-xs font-medium text-neutral-900 sticky top-0 z-40">
        <Link href={`/s/${storeSlug}`} className="font-semibold tracking-tight text-base text-neutral-900">
          {storeName}
        </Link>
        <div className="flex items-center gap-6">
          {(navLinks && navLinks.length > 0 ? navLinks : [
            { label: "Home", href: `/s/${storeSlug}` },
            { label: "Shop", href: `/s/${storeSlug}/shop` },
            { label: "Collections", href: `/s/${storeSlug}#collections` },
            { label: "Cart", href: `/s/${storeSlug}/cart` },
            { label: "Account", href: `/s/${storeSlug}/account` },
          ]).map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="hover:opacity-70 transition-opacity font-medium"
            >
              {link.label}
            </Link>
          ))}
        </div>
      </nav>

      {css ? <style dangerouslySetInnerHTML={{ __html: css }} /> : null}
      <div
        ref={containerRef}
        className="flex-1 w-full"
        dangerouslySetInnerHTML={{ __html: resolvedHtml }}
      />

      {/* Single Source of Truth Global Footer */}
      <footer className="w-full border-t border-neutral-200 bg-neutral-50 px-6 sm:px-12 py-12 text-xs text-neutral-600 mt-auto">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <span className="font-semibold text-sm text-neutral-900 block mb-1">{storeName}</span>
            <p className="text-neutral-500 text-[11px]">Powered by Appify Unified Commerce Engine</p>
          </div>
          <div className="flex items-center flex-wrap gap-5">
            {(footerLinks && footerLinks.length > 0 ? footerLinks : [
              { label: "About Us", href: `/s/${storeSlug}/pages/about` },
              { label: "Contact", href: `/s/${storeSlug}/pages/contact` },
              { label: "FAQ", href: `/s/${storeSlug}/pages/faq` },
              { label: "Terms & Conditions", href: `/s/${storeSlug}/pages/terms-and-conditions` },
              { label: "Privacy Policy", href: `/s/${storeSlug}/pages/privacy-policy` },
              { label: "Refund Policy", href: `/s/${storeSlug}/pages/refund-policy` },
              { label: "Shipping Policy", href: `/s/${storeSlug}/pages/shipping-policy` },
            ]).map((l) => (
              <Link key={l.href} href={l.href} className="hover:text-neutral-900 transition-colors">
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
