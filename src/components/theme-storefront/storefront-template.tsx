"use client";

import React, { useState } from "react";
import { TemplateDefinition, GlobalThemeSettings } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";
import { SectionRenderer } from "./section-renderer";
import { CartDrawer, CartItem } from "./cart-drawer";
import { PublicProduct, PublicCategory } from "@/lib/types";

interface StorefrontTemplateProps {
  template: TemplateDefinition;
  globalSettings: GlobalThemeSettings;
  commerce: CommerceContext;
  product?: PublicProduct | null;
  category?: PublicCategory | null;
  isEditorMode?: boolean;
  selectedSectionId?: string | null;
  onSelectSection?: (sectionId: string) => void;
}

export function StorefrontTemplate({
  template,
  globalSettings,
  commerce,
  product,
  category,
  isEditorMode = false,
  selectedSectionId = null,
  onSelectSection,
}: StorefrontTemplateProps) {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const handleAddToCart = (item: PublicProduct, variantId?: string, quantity: number = 1) => {
    setCartItems((prev) => {
      const existingIdx = prev.findIndex(
        (ci) => ci.product.id === item.id && ci.variantId === variantId
      );
      if (existingIdx > -1) {
        const next = [...prev];
        next[existingIdx].quantity += quantity;
        return next;
      }
      const matchedVariant = item.variants?.find((v) => v.id === variantId);
      return [
        ...prev,
        {
          product: item,
          variantId,
          variantName: matchedVariant?.name,
          quantity,
        },
      ];
    });
    setIsCartOpen(true);
  };

  const handleUpdateQuantity = (productId: string, delta: number, variantId?: string) => {
    setCartItems((prev) =>
      prev
        .map((item) => {
          if (item.product.id === productId && item.variantId === variantId) {
            const nextQty = item.quantity + delta;
            return nextQty > 0 ? { ...item, quantity: nextQty } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const handleRemoveItem = (productId: string, variantId?: string) => {
    setCartItems((prev) =>
      prev.filter((i) => !(i.product.id === productId && i.variantId === variantId))
    );
  };

  const totalCartCount = cartItems.reduce((acc, i) => acc + i.quantity, 0);

  // Apply typography and colors via CSS variables
  const rootStyle: React.CSSProperties = {
    fontFamily: globalSettings.typography.bodyFont,
    color: globalSettings.colors.text,
    backgroundColor: globalSettings.colors.background,
  };

  return (
    <div className="zedot-storefront-root min-h-screen flex flex-col" style={rootStyle}>
      {/* Sections rendering sequentially */}
      <main className="flex-1 w-full flex flex-col">
        {template.sections.map((section) => (
          <SectionRenderer
            key={section.id}
            section={section}
            globalSettings={globalSettings}
            commerce={commerce}
            product={product}
            category={category}
            isEditorMode={isEditorMode}
            isSelected={selectedSectionId === section.id}
            onSelect={() => onSelectSection && onSelectSection(section.id)}
            onAddToCart={handleAddToCart}
            onOpenCart={() => setIsCartOpen(true)}
            cartCount={totalCartCount}
            items={cartItems}
            onUpdateQuantity={handleUpdateQuantity}
            onRemoveItem={handleRemoveItem}
          />
        ))}
      </main>

      {/* Slide-out Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cartItems}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        storeName={commerce.store.name}
        storeSlug={commerce.store.slug}
        storeWhatsapp={commerce.store.whatsappNumber}
        globalSettings={globalSettings}
      />
    </div>
  );
}
