"use client";

export interface StorefrontCartItem {
  id: string;
  productId: string;
  variantId?: string;
  name: string;
  variant?: string;
  price: number;
  quantity: number;
  imageUrl?: string;
}

export function getCartStorageKey(storeSlug: string): string {
  return `axeshub_cart_${storeSlug}`;
}

export function getStorefrontCart(storeSlug: string): StorefrontCartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(getCartStorageKey(storeSlug));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error("Failed to read cart from localStorage:", err);
    return [];
  }
}

export function saveStorefrontCart(storeSlug: string, items: StorefrontCartItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getCartStorageKey(storeSlug), JSON.stringify(items));
    window.dispatchEvent(
      new CustomEvent("axes_cart_updated", {
        detail: { storeSlug, items, count: items.reduce((sum, i) => sum + i.quantity, 0) },
      })
    );
  } catch (err) {
    console.error("Failed to save cart to localStorage:", err);
  }
}

export function addToStorefrontCart(
  storeSlug: string,
  item: Omit<StorefrontCartItem, "quantity" | "id"> & { id?: string; quantity?: number }
): void {
  const current = getStorefrontCart(storeSlug);
  const qty = Math.max(1, item.quantity || 1);
  const existingIdx = current.findIndex(
    (i) => i.productId === item.productId && i.variantId === item.variantId
  );

  if (existingIdx >= 0) {
    current[existingIdx].quantity += qty;
  } else {
    current.push({
      id: item.id || `${item.productId}_${item.variantId || "default"}`,
      productId: item.productId,
      variantId: item.variantId,
      name: item.name,
      variant: item.variant,
      price: item.price,
      quantity: qty,
      imageUrl: item.imageUrl,
    });
  }

  saveStorefrontCart(storeSlug, current);
}

export function updateStorefrontCartQuantity(
  storeSlug: string,
  itemId: string,
  delta: number
): void {
  const current = getStorefrontCart(storeSlug);
  const target = current.find((i) => i.id === itemId);
  if (!target) return;

  const nextQty = target.quantity + delta;
  if (nextQty <= 0) {
    const filtered = current.filter((i) => i.id !== itemId);
    saveStorefrontCart(storeSlug, filtered);
  } else {
    target.quantity = nextQty;
    saveStorefrontCart(storeSlug, current);
  }
}

export function removeFromStorefrontCart(storeSlug: string, itemId: string): void {
  const current = getStorefrontCart(storeSlug);
  const filtered = current.filter((i) => i.id !== itemId);
  saveStorefrontCart(storeSlug, filtered);
}
