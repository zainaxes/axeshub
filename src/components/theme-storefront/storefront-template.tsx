"use client";

import React, { useState, useEffect } from "react";
import { TemplateDefinition, GlobalThemeSettings, SectionInstance } from "@/lib/theme-engine/types";
import { CommerceContext } from "@/lib/theme-engine/bindings";
import { SectionRenderer } from "./section-renderer";
import { CartDrawer, CartItem } from "./cart-drawer";
import { LivePreviewListener } from "./LivePreviewListener";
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
  const cartStorageKey = `axeshub_cart_${commerce.store.slug}`;
  const [localSections, setLocalSections] = useState<SectionInstance[]>(template.sections);
  const [localGlobalSettings, setLocalGlobalSettings] = useState<GlobalThemeSettings>(globalSettings);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Hydrate persisted storefront cart across page navigations (/ -> /shop -> /cart -> /checkout)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(cartStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setCartItems(parsed);
        }
      }
    } catch {
      // Ignore storage read errors
    } finally {
      setCartHydrated(true);
    }

    const onStorageSync = (e: StorageEvent) => {
      if (e.key === cartStorageKey && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setCartItems(parsed);
        } catch {}
      }
    };
    window.addEventListener("storage", onStorageSync);
    return () => window.removeEventListener("storage", onStorageSync);
  }, [cartStorageKey]);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      window.localStorage.setItem(cartStorageKey, JSON.stringify(cartItems));
    } catch {
      // Ignore quota errors
    }
  }, [cartItems, cartHydrated, cartStorageKey]);

  // Sync when template prop changes
  useEffect(() => {
    setLocalSections(template.sections);
  }, [template.sections]);

  useEffect(() => {
    setLocalGlobalSettings(globalSettings);
  }, [globalSettings]);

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
    fontFamily: localGlobalSettings.typography.bodyFont,
    color: localGlobalSettings.colors.text,
    backgroundColor: localGlobalSettings.colors.background,
  };

  return (
    <div className="zedot-storefront-root min-h-screen flex flex-col" style={rootStyle}>
      {/* Live Visual Customizer Hydration Listener (Zero Iframe Reloads) */}
      <LivePreviewListener
        onSectionUpdate={(sectionId, newSettings) => {
          setLocalSections((prev) =>
            prev.map((s) => (s.id === sectionId ? { ...s, settings: { ...s.settings, ...newSettings } } : s))
          );
        }}
        onSectionReorder={(newOrder) => {
          setLocalSections((prev) => {
            const sectionMap = new Map(prev.map((s) => [s.id, s]));
            const ordered = newOrder.map((id) => sectionMap.get(id)).filter(Boolean) as SectionInstance[];
            const remaining = prev.filter((s) => !newOrder.includes(s.id));
            return [...ordered, ...remaining];
          });
        }}
        onSettingsUpdate={(newSettings) => {
          setLocalGlobalSettings((prev) => ({
            ...prev,
            colors: {
              ...prev.colors,
              primary: newSettings.primary || prev.colors.primary,
              accent: newSettings.accent || prev.colors.accent,
              background: newSettings.background || prev.colors.background,
              text: newSettings.text || prev.colors.text,
            },
          }));
        }}
      />

      {/* Sections rendering sequentially */}
      <main className="flex-1 w-full flex flex-col">
        {localSections.map((section) => (
          <div
            key={section.id}
            data-zedot-section-id={section.id}
            className="zedot-section-container"
          >
            <SectionRenderer
              section={section}
              globalSettings={localGlobalSettings}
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
          </div>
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
        currency={commerce.store.currency}
        freeShippingThreshold={
          commerce.store.shipping.freeShippingEnabled
            ? commerce.store.shipping.freeShippingThreshold
            : null
        }
        storeWhatsapp={commerce.store.whatsappNumber}
        globalSettings={localGlobalSettings}
      />
    </div>
  );
}
