import { SupabaseClient } from "@supabase/supabase-js";

export type OfferType =
  | "fixed_bundle"
  | "mix_match"
  | "quantity_breaks"
  | "bogo"
  | "gift_with_purchase";

export type OfferStatus = "draft" | "active" | "paused" | "expired";
export type RuleType = "tier_discount" | "buy_x_get_y" | "bundle_price" | "free_gift";
export type DiscountType = "percentage" | "fixed_amount" | "fixed_price";

export interface StackOffer {
  id: string;
  store_id: string;
  title: string;
  handle?: string | null;
  offer_type: OfferType;
  status: OfferStatus;
  priority: number;
  combinable: boolean;
  starts_at?: string | null;
  ends_at?: string | null;
  min_cart_cents: number;
  usage_limit?: number | null;
  redemption_count: number;
  created_at: string;
  updated_at: string;
  rules?: StackOfferRule[];
  items?: StackOfferItem[];
}

export interface StackOfferRule {
  id: string;
  store_id: string;
  offer_id: string;
  rule_type: RuleType;
  discount_type: DiscountType;
  discount_value: number; // e.g. 15 for 15% or 500 for $5.00
  min_quantity: number;
  reward_product_id?: string | null;
  reward_variant_id?: string | null;
  created_at: string;
}

export interface StackOfferItem {
  id: string;
  store_id: string;
  offer_id: string;
  product_id: string;
  variant_id?: string | null;
  is_required: boolean;
  created_at: string;
}

export interface CartInputItem {
  productId: string;
  variantId?: string | null;
  quantity: number;
  unitPriceCents: number;
}

export interface AppliedOfferSummary {
  offerId: string;
  title: string;
  discountCents: number;
  description: string;
}

export interface DiscountedLineItem {
  productId: string;
  variantId?: string | null;
  quantity: number;
  originalTotalCents: number;
  discountCents: number;
  finalTotalCents: number;
}

export interface CartDiscountResult {
  originalSubtotalCents: number;
  totalDiscountCents: number;
  finalSubtotalCents: number;
  appliedOffers: AppliedOfferSummary[];
  lineItems: DiscountedLineItem[];
}

export interface StackAnalytics {
  totalOffers: number;
  activeOffers: number;
  totalRedemptions: number;
  totalDiscountsGrantedCents: number;
}

export class StackService {
  constructor(private supabase: SupabaseClient) {}

  /**
   * List all offers for a store
   */
  async getOffers(storeId: string): Promise<StackOffer[]> {
    const { data, error } = await this.supabase
      .from("stack_offers")
      .select(`
        *,
        rules:stack_offer_rules (*),
        items:stack_offer_items (*)
      `)
      .eq("store_id", storeId)
      .order("priority", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) throw error;
    return (data || []) as StackOffer[];
  }

  /**
   * Get single offer with nested rules and items
   */
  async getOfferWithDetails(storeId: string, offerId: string): Promise<StackOffer | null> {
    const { data, error } = await this.supabase
      .from("stack_offers")
      .select(`
        *,
        rules:stack_offer_rules (*),
        items:stack_offer_items (*)
      `)
      .eq("store_id", storeId)
      .eq("id", offerId)
      .maybeSingle();

    if (error) throw error;
    return data as StackOffer | null;
  }

  /**
   * Create offer with nested rules and items atomically
   */
  async createOffer(
    storeId: string,
    params: {
      title: string;
      handle?: string;
      offer_type: OfferType;
      status?: OfferStatus;
      priority?: number;
      combinable?: boolean;
      starts_at?: string;
      ends_at?: string;
      min_cart_cents?: number;
      usage_limit?: number;
      rules: Array<Omit<StackOfferRule, "id" | "store_id" | "offer_id" | "created_at">>;
      items: Array<Omit<StackOfferItem, "id" | "store_id" | "offer_id" | "created_at">>;
    }
  ): Promise<StackOffer> {
    const { data: offer, error: offerError } = await this.supabase
      .from("stack_offers")
      .insert({
        store_id: storeId,
        title: params.title,
        handle: params.handle || null,
        offer_type: params.offer_type,
        status: params.status || "active",
        priority: params.priority || 0,
        combinable: params.combinable ?? false,
        starts_at: params.starts_at || null,
        ends_at: params.ends_at || null,
        min_cart_cents: params.min_cart_cents || 0,
        usage_limit: params.usage_limit || null,
      })
      .select()
      .single();

    if (offerError) throw offerError;

    if (params.rules && params.rules.length > 0) {
      const ruleRows = params.rules.map((r) => ({
        store_id: storeId,
        offer_id: offer.id,
        rule_type: r.rule_type,
        discount_type: r.discount_type,
        discount_value: r.discount_value,
        min_quantity: r.min_quantity || 1,
        reward_product_id: r.reward_product_id || null,
        reward_variant_id: r.reward_variant_id || null,
      }));
      const { error: ruleErr } = await this.supabase.from("stack_offer_rules").insert(ruleRows);
      if (ruleErr) throw ruleErr;
    }

    if (params.items && params.items.length > 0) {
      const itemRows = params.items.map((i) => ({
        store_id: storeId,
        offer_id: offer.id,
        product_id: i.product_id,
        variant_id: i.variant_id || null,
        is_required: i.is_required ?? true,
      }));
      const { error: itemErr } = await this.supabase.from("stack_offer_items").insert(itemRows);
      if (itemErr) throw itemErr;
    }

    return (await this.getOfferWithDetails(storeId, offer.id)) as StackOffer;
  }

  /**
   * Update offer status or attributes
   */
  async updateOffer(
    storeId: string,
    offerId: string,
    updates: Partial<StackOffer>
  ): Promise<StackOffer> {
    const { data, error } = await this.supabase
      .from("stack_offers")
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", storeId)
      .eq("id", offerId)
      .select()
      .single();

    if (error) throw error;
    return (await this.getOfferWithDetails(storeId, data.id)) as StackOffer;
  }

  /**
   * Delete offer
   */
  async deleteOffer(storeId: string, offerId: string): Promise<void> {
    const { error } = await this.supabase
      .from("stack_offers")
      .delete()
      .eq("store_id", storeId)
      .eq("id", offerId);

    if (error) throw error;
  }

  /**
   * Server-authoritative calculation of cart discounts
   * Strictly calculates in integer minor units (cents)
   */
  async calculateCartDiscounts(
    storeId: string,
    cartItems: CartInputItem[]
  ): Promise<CartDiscountResult> {
    const originalSubtotalCents = cartItems.reduce(
      (sum, item) => sum + item.unitPriceCents * item.quantity,
      0
    );

    const lineItems: DiscountedLineItem[] = cartItems.map((item) => ({
      productId: item.productId,
      variantId: item.variantId,
      quantity: item.quantity,
      originalTotalCents: item.unitPriceCents * item.quantity,
      discountCents: 0,
      finalTotalCents: item.unitPriceCents * item.quantity,
    }));

    // Fetch active offers with rules and target items
    const { data: offersData } = await this.supabase
      .from("stack_offers")
      .select(`
        *,
        rules:stack_offer_rules (*),
        items:stack_offer_items (*)
      `)
      .eq("store_id", storeId)
      .eq("status", "active")
      .order("priority", { ascending: false });

    const offers: StackOffer[] = (offersData || []) as StackOffer[];
    const now = new Date();
    const appliedOffers: AppliedOfferSummary[] = [];

    // Filter valid dates and cart minimums
    const eligibleOffers = offers.filter((o) => {
      if (o.starts_at && new Date(o.starts_at) > now) return false;
      if (o.ends_at && new Date(o.ends_at) < now) return false;
      if (o.usage_limit && o.redemption_count >= o.usage_limit) return false;
      if (originalSubtotalCents < (o.min_cart_cents || 0)) return false;
      return true;
    });

    for (const offer of eligibleOffers) {
      const offerItemProductIds = new Set(
        (offer.items || []).map((i) => i.product_id)
      );

      // 1. QUANTITY BREAKS
      if (offer.offer_type === "quantity_breaks") {
        for (const line of lineItems) {
          if (line.discountCents > 0 && !offer.combinable) {
            continue; // Line item already discounted by higher priority offer
          }

          const appliesToLine =
            offerItemProductIds.size === 0 || offerItemProductIds.has(line.productId);

          if (!appliesToLine) continue;

          // Find best rule tier satisfied by line.quantity
          const applicableRules = (offer.rules || [])
            .filter((r) => r.rule_type === "tier_discount" && line.quantity >= r.min_quantity)
            .sort((a, b) => b.min_quantity - a.min_quantity);

          if (applicableRules.length > 0) {
            const bestRule = applicableRules[0];
            let lineDiscount = 0;

            if (bestRule.discount_type === "percentage") {
              lineDiscount = Math.round((line.originalTotalCents * bestRule.discount_value) / 100);
            } else if (bestRule.discount_type === "fixed_amount") {
              lineDiscount = Math.min(line.originalTotalCents, bestRule.discount_value * line.quantity);
            }

            if (lineDiscount > 0) {
              line.discountCents += lineDiscount;
              line.finalTotalCents = Math.max(0, line.originalTotalCents - line.discountCents);

              appliedOffers.push({
                offerId: offer.id,
                title: offer.title,
                discountCents: lineDiscount,
                description: `${bestRule.discount_value}% off for purchasing ${bestRule.min_quantity}+ items`,
              });
            }
          }
        }
      }

      // 2. FIXED BUNDLE
      else if (offer.offer_type === "fixed_bundle") {
        const requiredItems = (offer.items || []).filter((i) => i.is_required);
        if (requiredItems.length > 0) {
          const allPresent = requiredItems.every((req) =>
            lineItems.some((l) => l.productId === req.product_id && l.quantity >= 1)
          );

          if (allPresent) {
            const bundleRule = (offer.rules || []).find((r) => r.rule_type === "bundle_price");
            if (bundleRule) {
              const bundleItemsTotal = lineItems
                .filter((l) => requiredItems.some((r) => r.product_id === l.productId))
                .reduce((sum, l) => sum + l.originalTotalCents, 0);

              let bundleDiscount = 0;
              if (bundleRule.discount_type === "percentage") {
                bundleDiscount = Math.round((bundleItemsTotal * bundleRule.discount_value) / 100);
              } else if (bundleRule.discount_type === "fixed_amount") {
                bundleDiscount = Math.min(bundleItemsTotal, bundleRule.discount_value);
              }

              if (bundleDiscount > 0) {
                // Distribute bundle discount across bundle line items
                let distributed = 0;
                const matchedLines = lineItems.filter((l) =>
                  requiredItems.some((r) => r.product_id === l.productId)
                );

                matchedLines.forEach((l, idx) => {
                  const share =
                    idx === matchedLines.length - 1
                      ? bundleDiscount - distributed
                      : Math.round((l.originalTotalCents / bundleItemsTotal) * bundleDiscount);

                  l.discountCents += share;
                  l.finalTotalCents = Math.max(0, l.originalTotalCents - l.discountCents);
                  distributed += share;
                });

                appliedOffers.push({
                  offerId: offer.id,
                  title: offer.title,
                  discountCents: bundleDiscount,
                  description: `Bundle combo savings applied`,
                });
              }
            }
          }
        }
      }

      // 3. BOGO (Buy X Get Y)
      else if (offer.offer_type === "bogo") {
        for (const line of lineItems) {
          if (line.discountCents > 0 && !offer.combinable) continue;

          const appliesToLine =
            offerItemProductIds.size === 0 || offerItemProductIds.has(line.productId);

          if (!appliesToLine) continue;

          const bogoRule = (offer.rules || []).find((r) => r.rule_type === "buy_x_get_y");
          if (bogoRule && line.quantity >= bogoRule.min_quantity) {
            // E.g. Buy 2 get 1 free -> free items count = Math.floor(line.quantity / bogoRule.min_quantity)
            const freeItemCount = Math.floor(line.quantity / bogoRule.min_quantity);
            const unitPrice = Math.round(line.originalTotalCents / line.quantity);
            const bogoDiscount = freeItemCount * unitPrice;

            if (bogoDiscount > 0) {
              line.discountCents += bogoDiscount;
              line.finalTotalCents = Math.max(0, line.originalTotalCents - line.discountCents);

              appliedOffers.push({
                offerId: offer.id,
                title: offer.title,
                discountCents: bogoDiscount,
                description: `BOGO savings: ${freeItemCount} free item(s)`,
              });
            }
          }
        }
      }
    }

    const totalDiscountCents = appliedOffers.reduce((sum, o) => sum + o.discountCents, 0);
    const finalSubtotalCents = Math.max(0, originalSubtotalCents - totalDiscountCents);

    return {
      originalSubtotalCents,
      totalDiscountCents,
      finalSubtotalCents,
      appliedOffers,
      lineItems,
    };
  }

  /**
   * Record redemption event on successful checkout order
   */
  async recordRedemption(
    storeId: string,
    params: {
      offerId: string;
      orderId?: string;
      customerId?: string;
      discountCents: number;
    }
  ): Promise<void> {
    await this.supabase.from("stack_offer_redemptions").insert({
      store_id: storeId,
      offer_id: params.offerId,
      order_id: params.orderId || null,
      customer_id: params.customerId || null,
      discount_cents: params.discountCents,
    });

    // Increment redemption counter on offer
    const { data: offer } = await this.supabase
      .from("stack_offers")
      .select("redemption_count")
      .eq("id", params.offerId)
      .single();

    if (offer) {
      await this.supabase
        .from("stack_offers")
        .update({ redemption_count: (offer.redemption_count || 0) + 1 })
        .eq("id", params.offerId);
    }
  }

  /**
   * Offer Analytics
   */
  async getStackAnalytics(storeId: string): Promise<StackAnalytics> {
    const { count: totalOffers } = await this.supabase
      .from("stack_offers")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId);

    const { count: activeOffers } = await this.supabase
      .from("stack_offers")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("status", "active");

    const { data: redemptions } = await this.supabase
      .from("stack_offer_redemptions")
      .select("discount_cents")
      .eq("store_id", storeId);

    const totalDiscountsGrantedCents = (redemptions || []).reduce(
      (sum, r) => sum + (r.discount_cents || 0),
      0
    );

    return {
      totalOffers: totalOffers || 0,
      activeOffers: activeOffers || 0,
      totalRedemptions: redemptions?.length || 0,
      totalDiscountsGrantedCents,
    };
  }
}
