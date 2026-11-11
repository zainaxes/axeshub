"use client";

import React from "react";
import { SectionInstance, GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";
import { ThemeSchemaValidator } from "@/lib/theme-engine/schema-validator";
import { HeaderSection } from "./sections/header-section";
import { HeroSection } from "./sections/hero-section";
import { MerchandisingSection } from "./sections/merchandising-section";
import { EditorialSection } from "./sections/editorial-section";
import { SocialProofSection } from "./sections/social-proof-section";
import { ContentSection } from "./sections/content-section";
import { FooterSection } from "./sections/footer-section";
import { ProductPageSection } from "./sections/product-page-section";
import { CollectionPageSection } from "./sections/collection-page-section";
import { ShopSection } from "./sections/shop-section";
import { CatalogSection } from "./sections/catalog-section";
import { CartPageSection } from "./sections/cart-page-section";
import { ContactPageSection } from "./sections/contact-page-section";
import { SearchPageSection } from "./sections/search-page-section";
import { CmsPageSection } from "./sections/cms-page-section";
import { ZedProEngine } from "./sections/zed-pro-engine";
import { CartItem } from "./cart-drawer";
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
  items?: CartItem[];
  onUpdateQuantity?: (productId: string, delta: number, variantId?: string) => void;
  onRemoveItem?: (productId: string, variantId?: string) => void;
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
  items = [],
  onUpdateQuantity,
  onRemoveItem,
}: SectionRendererProps) {
  if (section.disabled) return null;

  const rawType = section.type;
  const type = ThemeSchemaValidator.normalizeType(rawType);
  const settings = section.settings || {};
  const blocks = section.blocks || [];

  let content: React.ReactNode = null;

  // 1. Header category
  if (type === "announcement-bar" || type === "announcement" || type === "main-header" || type === "header") {
    content = (
      <HeaderSection
        sectionId={section.id}
        type={type === "announcement" || type === "announcement-bar" ? "announcement-bar" : "main-header"}
        settings={settings}
        globalSettings={globalSettings}
        commerce={commerce}
        onOpenCart={onOpenCart}
        cartCount={cartCount}
      />
    );
  }
  // 2. Hero category
  else if (type === "hero-full-bleed" || type === "hero-split" || type === "hero-banner" || type === "hero") {
    content = (
      <HeroSection
        sectionId={section.id}
        type={type === "hero-split" ? "hero-split" : "hero-full-bleed"}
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
    type === "collection-list" ||
    type === "rich-text"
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
  else if (type === "site-footer" || type === "footer") {
    content = (
      <FooterSection
        sectionId={section.id}
        type="site-footer"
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
  }
  // 10. Shop Hub Sections
  else if (type === "shop-hub-header" || type === "shop-departments") {
    content = (
      <ShopSection
        sectionId={section.id}
        type={type}
        settings={settings}
        globalSettings={globalSettings}
        commerce={commerce}
      />
    );
  }
  // 11. All-Products Catalog Sections
  else if (type === "catalog-browse" || type === "catalog-filter-bar") {
    content = (
      <CatalogSection
        sectionId={section.id}
        type={type}
        settings={settings}
        globalSettings={globalSettings}
        commerce={commerce}
        onAddToCart={onAddToCart}
      />
    );
  }
  // 12. Cart Page Template
  else if (type === "cart-page-main") {
    content = (
      <CartPageSection
        sectionId={section.id}
        type={type}
        settings={settings}
        globalSettings={globalSettings}
        commerce={commerce}
        items={items}
        onUpdateQuantity={onUpdateQuantity}
        onRemoveItem={onRemoveItem}
      />
    );
  }
  // 13. Contact Page Template
  else if (type === "contact-form-main") {
    content = (
      <ContactPageSection
        sectionId={section.id}
        type={type}
        settings={settings}
        globalSettings={globalSettings}
        commerce={commerce}
      />
    );
  }
  // 14. Search Page Template
  else if (type === "search-page-main") {
    content = (
      <SearchPageSection
        sectionId={section.id}
        type={type}
        settings={settings}
        globalSettings={globalSettings}
        commerce={commerce}
        onAddToCart={onAddToCart}
      />
    );
  }
  // 15. CMS & Policy Page Template
  else if (type === "rich-text-page") {
    content = (
      <CmsPageSection
        sectionId={section.id}
        type={type}
        settings={settings}
        globalSettings={globalSettings}
        commerce={commerce}
      />
    );
  }
  // 16. Zed Pro Flagship Interactive Engine (Axes Pro Studio Architecture)
  else if (type === "zed-pro-engine" || type === "zed-pro-interactive") {
    content = (
      <ZedProEngine
        sectionId={section.id}
        settings={settings}
        globalSettings={globalSettings}
        commerce={commerce}
        onAddToCart={onAddToCart}
        onOpenCart={onOpenCart}
        cartCount={cartCount}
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
      className={`relative group transition-shadow duration-150 cursor-pointer ${
        isSelected
          ? "ring-2 ring-[#1a1917] ring-offset-2 ring-offset-[#f7f6f2] z-20"
          : "hover:ring-1 hover:ring-[#8e887d]"
      }`}
    >
      {/* Editor Badge Handle */}
      <div
        className={`absolute top-2 left-2 z-30 px-2 py-0.5 text-[10px] font-mono font-medium rounded border transition-opacity ${
          isSelected
            ? "bg-[#161513] text-[#efe9de] border-[#3a3632] opacity-100"
            : "bg-[#161513]/90 text-[#efe9de] border-[#3a3632] opacity-0 group-hover:opacity-100"
        }`}
      >
        {section.type}
      </div>

      {content}
    </div>
  );
}
