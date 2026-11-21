import { SupabaseClient } from "@supabase/supabase-js";
import crypto from "crypto";

export interface Wishlist {
  id: string;
  store_id: string;
  customer_id: string | null;
  guest_token: string | null;
  title: string;
  is_default: boolean;
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

export interface WishlistItem {
  id: string;
  store_id: string;
  wishlist_id: string;
  product_id: string;
  variant_id: string | null;
  position: number;
  unit_price_cents: number;
  currency: string;
  note: string | null;
  created_at: string;
  product?: {
    id: string;
    title: string;
    handle?: string;
    thumbnail?: string;
    price?: number;
    inventory_quantity?: number;
  };
}

export interface WishlistShareToken {
  id: string;
  store_id: string;
  wishlist_id: string;
  token: string;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface WishlistAnalytics {
  totalWishlists: number;
  totalSavedItems: number;
  outOfStockDemandCount: number;
  listToCartConversions: number;
  topSavedProducts: Array<{
    productId: string;
    title: string;
    saveCount: number;
    inStock: boolean;
  }>;
}

export class KeepsService {
  constructor(private supabase: SupabaseClient) {}

  /**
   * Retrieves or initializes the default wishlist for a customer or guest session
   */
  async getOrCreateDefaultWishlist(
    storeId: string,
    identifier: { customerId?: string; guestToken?: string }
  ): Promise<Wishlist> {
    if (!identifier.customerId && !identifier.guestToken) {
      throw new Error("Must provide either customerId or guestToken");
    }

    let query = this.supabase
      .from("wishlists")
      .select("*")
      .eq("store_id", storeId)
      .eq("is_default", true);

    if (identifier.customerId) {
      query = query.eq("customer_id", identifier.customerId);
    } else {
      query = query.eq("guest_token", identifier.guestToken);
    }

    const { data: existing, error } = await query.maybeSingle();
    if (error) throw error;
    if (existing) return existing as Wishlist;

    // Create default
    const newRecord = {
      store_id: storeId,
      customer_id: identifier.customerId || null,
      guest_token: identifier.guestToken || null,
      title: "My Wishlist",
      is_default: true,
      is_public: false,
    };

    const { data: created, error: insertError } = await this.supabase
      .from("wishlists")
      .insert(newRecord)
      .select()
      .single();

    if (insertError) throw insertError;
    return created as Wishlist;
  }

  /**
   * Fetch wishlist with all nested items and product details
   */
  async getWishlistWithItems(
    storeId: string,
    wishlistId: string
  ): Promise<{ wishlist: Wishlist; items: WishlistItem[] }> {
    const { data: wishlist, error: wError } = await this.supabase
      .from("wishlists")
      .select("*")
      .eq("store_id", storeId)
      .eq("id", wishlistId)
      .single();

    if (wError) throw wError;

    const { data: items, error: iError } = await this.supabase
      .from("wishlist_items")
      .select(`
        *,
        product:products (
          id,
          title,
          thumbnail,
          price
        )
      `)
      .eq("store_id", storeId)
      .eq("wishlist_id", wishlistId)
      .order("position", { ascending: true })
      .order("created_at", { ascending: false });

    if (iError) throw iError;

    return {
      wishlist: wishlist as Wishlist,
      items: (items || []) as WishlistItem[],
    };
  }

  /**
   * Deterministically add an item to a wishlist (idempotent on duplicate clicks)
   */
  async addItem(
    storeId: string,
    params: {
      wishlistId: string;
      productId: string;
      variantId?: string | null;
      unitPriceCents?: number;
      currency?: string;
      note?: string;
      actorType: "customer" | "guest";
    }
  ): Promise<WishlistItem> {
    const { data: existing } = await this.supabase
      .from("wishlist_items")
      .select("*")
      .eq("wishlist_id", params.wishlistId)
      .eq("product_id", params.productId)
      .eq("variant_id", params.variantId || null)
      .maybeSingle();

    if (existing) {
      return existing as WishlistItem;
    }

    const { data: inserted, error } = await this.supabase
      .from("wishlist_items")
      .insert({
        store_id: storeId,
        wishlist_id: params.wishlistId,
        product_id: params.productId,
        variant_id: params.variantId || null,
        unit_price_cents: params.unitPriceCents || 0,
        currency: params.currency || "USD",
        note: params.note || null,
      })
      .select()
      .single();

    if (error) throw error;

    // Record audit event
    await this.supabase.from("wishlist_events").insert({
      store_id: storeId,
      wishlist_id: params.wishlistId,
      product_id: params.productId,
      variant_id: params.variantId || null,
      event_type: "item_added",
      actor_type: params.actorType,
    });

    return inserted as WishlistItem;
  }

  /**
   * Remove item from wishlist
   */
  async removeItem(
    storeId: string,
    params: {
      wishlistId: string;
      itemId: string;
      actorType: "customer" | "guest";
    }
  ): Promise<void> {
    const { data: item } = await this.supabase
      .from("wishlist_items")
      .select("product_id, variant_id")
      .eq("store_id", storeId)
      .eq("id", params.itemId)
      .maybeSingle();

    const { error } = await this.supabase
      .from("wishlist_items")
      .delete()
      .eq("store_id", storeId)
      .eq("id", params.itemId);

    if (error) throw error;

    if (item) {
      await this.supabase.from("wishlist_events").insert({
        store_id: storeId,
        wishlist_id: params.wishlistId,
        product_id: item.product_id,
        variant_id: item.variant_id,
        event_type: "item_removed",
        actor_type: params.actorType,
      });
    }
  }

  /**
   * Record move to cart event
   */
  async recordMoveToCart(
    storeId: string,
    params: {
      wishlistId: string;
      productId: string;
      variantId?: string | null;
      actorType: "customer" | "guest";
    }
  ): Promise<void> {
    await this.supabase.from("wishlist_events").insert({
      store_id: storeId,
      wishlist_id: params.wishlistId,
      product_id: params.productId,
      variant_id: params.variantId || null,
      event_type: "moved_to_cart",
      actor_type: params.actorType,
    });
  }

  /**
   * Generate secure high-entropy share token
   */
  async createShareToken(
    storeId: string,
    wishlistId: string,
    expiresInDays = 30
  ): Promise<WishlistShareToken> {
    const token = crypto.randomBytes(24).toString("base64url");
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + expiresInDays);

    const { data, error } = await this.supabase
      .from("wishlist_share_tokens")
      .insert({
        store_id: storeId,
        wishlist_id: wishlistId,
        token,
        expires_at: expiresAt.toISOString(),
      })
      .select()
      .single();

    if (error) throw error;

    await this.supabase.from("wishlist_events").insert({
      store_id: storeId,
      wishlist_id: wishlistId,
      event_type: "list_shared",
      actor_type: "customer",
    });

    return data as WishlistShareToken;
  }

  /**
   * Retrieve shared wishlist items without exposing owner private information
   */
  async getSharedWishlist(token: string): Promise<{
    title: string;
    items: Array<{
      id: string;
      product_id: string;
      variant_id: string | null;
      note: string | null;
    }>;
  }> {
    const { data: share, error: tokenError } = await this.supabase
      .from("wishlist_share_tokens")
      .select("wishlist_id, expires_at, revoked_at")
      .eq("token", token)
      .maybeSingle();

    if (tokenError || !share) {
      throw new Error("Invalid or expired share link");
    }

    if (share.revoked_at) {
      throw new Error("This share link has been revoked");
    }

    if (share.expires_at && new Date(share.expires_at) < new Date()) {
      throw new Error("This share link has expired");
    }

    const { data: wishlist, error: wError } = await this.supabase
      .from("wishlists")
      .select("title")
      .eq("id", share.wishlist_id)
      .single();

    if (wError) throw wError;

    const { data: items } = await this.supabase
      .from("wishlist_items")
      .select("id, product_id, variant_id, note")
      .eq("wishlist_id", share.wishlist_id);

    return {
      title: wishlist.title,
      items: items || [],
    };
  }

  /**
   * Revoke share token
   */
  async revokeShareToken(storeId: string, token: string): Promise<void> {
    const { error } = await this.supabase
      .from("wishlist_share_tokens")
      .update({ revoked_at: new Date().toISOString() })
      .eq("store_id", storeId)
      .eq("token", token);

    if (error) throw error;
  }

  /**
   * Deterministic, non-destructive Guest to Customer Wishlist Merge
   * When an unauthenticated visitor with a guest token signs into customer profile,
   * all guest items transfer into customer's default wishlist avoiding duplicates.
   */
  async mergeGuestWishlist(
    storeId: string,
    guestToken: string,
    customerId: string
  ): Promise<{ mergedCount: number }> {
    const { data: guestList } = await this.supabase
      .from("wishlists")
      .select("id")
      .eq("store_id", storeId)
      .eq("guest_token", guestToken)
      .maybeSingle();

    if (!guestList) return { mergedCount: 0 };

    const { data: guestItems } = await this.supabase
      .from("wishlist_items")
      .select("*")
      .eq("wishlist_id", guestList.id);

    if (!guestItems || guestItems.length === 0) {
      await this.supabase.from("wishlists").delete().eq("id", guestList.id);
      return { mergedCount: 0 };
    }

    const customerDefaultList = await this.getOrCreateDefaultWishlist(storeId, {
      customerId,
    });

    let mergedCount = 0;
    for (const item of guestItems) {
      // Check duplicate
      const { data: existing } = await this.supabase
        .from("wishlist_items")
        .select("id")
        .eq("wishlist_id", customerDefaultList.id)
        .eq("product_id", item.product_id)
        .eq("variant_id", item.variant_id || null)
        .maybeSingle();

      if (!existing) {
        await this.supabase.from("wishlist_items").insert({
          store_id: storeId,
          wishlist_id: customerDefaultList.id,
          product_id: item.product_id,
          variant_id: item.variant_id,
          unit_price_cents: item.unit_price_cents,
          currency: item.currency,
          note: item.note,
        });
        mergedCount++;
      }
    }

    // Clean up guest list
    await this.supabase.from("wishlists").delete().eq("id", guestList.id);

    return { mergedCount };
  }

  /**
   * Aggregate Wishlist Analytics for Dashboard
   */
  async getWishlistAnalytics(storeId: string): Promise<WishlistAnalytics> {
    const { count: totalWishlists } = await this.supabase
      .from("wishlists")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId);

    const { data: items } = await this.supabase
      .from("wishlist_items")
      .select("product_id, products(id, title)")
      .eq("store_id", storeId);

    const { count: listToCartConversions } = await this.supabase
      .from("wishlist_events")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("event_type", "moved_to_cart");

    // Aggregate saves per product
    const productCounts: Record<string, { title: string; count: number }> = {};
    for (const item of items || []) {
      const pId = item.product_id;
      const title = (item as any).products?.title || "Product " + pId.slice(0, 8);
      if (!productCounts[pId]) {
        productCounts[pId] = { title, count: 0 };
      }
      productCounts[pId].count += 1;
    }

    const topSavedProducts = Object.entries(productCounts)
      .map(([productId, data]) => ({
        productId,
        title: data.title,
        saveCount: data.count,
        inStock: true,
      }))
      .sort((a, b) => b.saveCount - a.saveCount)
      .slice(0, 10);

    return {
      totalWishlists: totalWishlists || 0,
      totalSavedItems: items?.length || 0,
      outOfStockDemandCount: 0,
      listToCartConversions: listToCartConversions || 0,
      topSavedProducts,
    };
  }
}
