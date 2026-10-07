"use client";

import React from "react";
import { SectionInstance, GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";
import { HeaderSection } from "./sections/header-section";
import { HeroSection } from "./sections/hero-section";
import { MerchandisingSection } from "./sections/merchandising-section";
import { EditorialSection } from "./sections/editorial-section";
import { SocialProofSection } from "./sections/social-proof-section";
import { ContentSection } from "./sections/content-section";
import { FooterSection } from "./sections/footer-section";
import { ProductPageSection } from "./sections/product-page-section";
import { CollectionPageSection } from "./sections/collection-page-section";
import { PublicProduct, PublicCategory } from "@/lib/types";

interface SectionRendererProps {
  section: SectionInstance;
  globalSettings: GlobalThemeSettings;
  commerce: CommerceContext;
  product?: PublicProduct | null;
  category?: PublicCategory | null;
  isEditorMode?: boolean;
  isSelected?: boolean;
  onSelect?: () => void;
  onAddToCart?: (product: PublicProduct, variantId?: string, quantity?: number) => void;
  onOpenCart?: () => void;
  cartCount?: number;
}

export function SectionRenderer({
  section,
  globalSettings,
  commerce,
  product,
  category,
  isEditorMode = false,
  isSelected = false,
  onSelect,
  onAddToCart,
  onOpenCart,
  cartCount = 0,
}: SectionRendererProps) {
  if (section.disabled) return null;

  const type = section.type;
  const settings = section.settings || {};
  const blocks = section.blocks || [];

  let content: React.ReactNode = null;

  // 1. Header category
  if (type === "announcement-bar" || type === "main-header") {
    content = (
      <HeaderSection
        sectionId={section.id}
        type={type}
        settings={settings}
        globalSettings={globalSettings}
        commerce={commerce}
        onOpenCart={onOpenCart}
        cartCount={cartCount}
      />
    );
  }
  // 2. Hero category
  else if (type === "hero-full-bleed" || type === "hero-split") {
    content = (
      <HeroSection
        sectionId={section.id}
        type={type}
        settings={settings}
        globalSettings={globalSettings}
        commerce={commerce}
      />
    );
  }
  // 3. Merchandising category
  else if (
    type === "featured-collection" ||
    type === "product-spotlight" ||
    type === "new-drops-section"
  ) {
    content = (
      <MerchandisingSection
        sectionId={section.id}
        type={type}
        settings={settings}
        globalSettings={globalSettings}
        commerce={commerce}
        onAddToCart={onAddToCart}
      />
    );
  }
  // 4. Editorial category
  else if (
    type === "image-with-text" ||
    type === "quote-banner" ||
    type === "collection-list"
  ) {
    content = (
      <EditorialSection
        sectionId={section.id}
        type={type}
        settings={settings}
        globalSettings={globalSettings}
        commerce={commerce}
      />
    );
  }
  // 5. Social Proof
  else if (type === "trust-features-strip" || type === "testimonials-grid") {
    content = (
      <SocialProofSection
        sectionId={section.id}
        type={type}
        settings={settings}
        globalSettings={globalSettings}
        commerce={commerce}
        blocks={blocks}
      />
    );
  }
  // 6. Content
  else if (
    type === "faq-accordion" ||
    type === "newsletter-signup" ||
    type === "promo-countdown"
  ) {
    content = (
      <ContentSection
        sectionId={section.id}
        type={type}
        settings={settings}
        globalSettings={globalSettings}
        commerce={commerce}
        blocks={blocks}
      />
    );
  }
  // 7. Footer
  else if (type === "site-footer") {
    content = (
      <FooterSection
        sectionId={section.id}
        type={type}
        settings={settings}
        globalSettings={globalSettings}
        commerce={commerce}
      />
    );
  }
  // 8. Product Page Template Sections
  else if (type === "product-main" || type === "product-recommendations") {
    content = (
      <ProductPageSection
        sectionId={section.id}
        type={type}
        settings={settings}
        globalSettings={globalSettings}
        commerce={commerce}
        product={product}
        onAddToCart={onAddToCart}
      />
    );
  }
  // 9. Collection Page Template Sections
  else if (type === "collection-hero" || type === "collection-grid") {
    content = (
      <CollectionPageSection
        sectionId={section.id}
        type={type}
        settings={settings}
        globalSettings={globalSettings}
        commerce={commerce}
        category={category}
        onAddToCart={onAddToCart}
      />
    );
  } else {
    // Graceful fallback for unknown section
    content = null;
  }

  if (!isEditorMode) {
    return <div id={section.id}>{content}</div>;
  }

  // In Editor Mode, wrap with click-to-select inspector handle
  return (
    <div
      id={section.id}
      onClick={(e) => {
        e.stopPropagation();
        if (onSelect) onSelect();
      }}
      className={`relative group transition-all duration-150 cursor-pointer ${
        isSelected
          ? "ring-2 ring-emerald-500 ring-offset-2 z-20"
          : "hover:ring-1 hover:ring-emerald-400/50"
      }`}
    >
      {/* Editor Badge Handle */}
      <div
        className={`absolute top-2 left-2 z-30 px-2 py-0.5 text-[10px] font-mono font-bold tracking-wider rounded uppercase transition-opacity ${
          isSelected
            ? "bg-emerald-600 text-white opacity-100 shadow-md"
            : "bg-black/75 text-white/90 opacity-0 group-hover:opacity-100 backdrop-blur-xs"
        }`}
      >
        {section.type}
      </div>

      {content}
    </div>
  );
}
