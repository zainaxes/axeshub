import { SupabaseClient } from "@supabase/supabase-js";

export type PlacementType =
  | "product_page_related"
  | "cart_cross_sell"
  | "frequently_bought_together"
  | "post_purchase";

export type RecommendationStrategy =
  | "co_purchase"
  | "same_category"
  | "manual_curated"
  | "hybrid";

export interface RecommendationRule {
  id: string;
  store_id: string;
  title: string;
  placement_type: PlacementType;
  strategy: RecommendationStrategy;
  pinned_product_ids: string[];
  excluded_product_ids: string[];
  fallback_category_id?: string | null;
  limit_count: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface RecommendedProduct {
  id: string;
  title: string;
  price: number;
  thumbnail?: string | null;
  category_id?: string | null;
  recommendationSource: "pinned" | "co_purchase" | "same_category" | "fallback";
}

export interface MatchAnalytics {
  totalRules: number;
  activePlacements: number;
  impressions: number;
  clicks: number;
  ctr: number; // Click through rate %
}

export class MatchService {
  constructor(private supabase: SupabaseClient) {}

  /**
   * List recommendation rules
   */
  async getRules(storeId: string): Promise<RecommendationRule[]> {
    const { data, error } = await this.supabase
      .from("recommendation_rules")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return (data || []) as RecommendationRule[];
  }

  /**
   * Create recommendation rule
   */
  async createRule(
    storeId: string,
    params: {
      title: string;
      placement_type: PlacementType;
      strategy: RecommendationStrategy;
      pinned_product_ids?: string[];
      excluded_product_ids?: string[];
      fallback_category_id?: string | null;
      limit_count?: number;
      is_active?: boolean;
    }
  ): Promise<RecommendationRule> {
    const { data, error } = await this.supabase
      .from("recommendation_rules")
      .insert({
        store_id: storeId,
        title: params.title,
        placement_type: params.placement_type,
        strategy: params.strategy,
        pinned_product_ids: params.pinned_product_ids || [],
        excluded_product_ids: params.excluded_product_ids || [],
        fallback_category_id: params.fallback_category_id || null,
        limit_count: params.limit_count || 4,
        is_active: params.is_active ?? true,
      })
      .select()
      .single();

    if (error) throw error;
    return data as RecommendationRule;
  }

  /**
   * Update recommendation rule
   */
  async updateRule(
    storeId: string,
    ruleId: string,
    updates: Partial<RecommendationRule>
  ): Promise<RecommendationRule> {
    const { data, error } = await this.supabase
      .from("recommendation_rules")
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", storeId)
      .eq("id", ruleId)
      .select()
      .single();

    if (error) throw error;
    return data as RecommendationRule;
  }

  /**
   * Delete recommendation rule
   */
  async deleteRule(storeId: string, ruleId: string): Promise<void> {
    const { error } = await this.supabase
      .from("recommendation_rules")
      .delete()
      .eq("store_id", storeId)
      .eq("id", ruleId);

    if (error) throw error;
  }

  /**
   * Rebuilds the Co-Purchase Matrix ("Frequently Bought Together")
   * Scans order lines from paid orders, calculates item co-occurrences,
   * and updates public.co_purchase_pairs.
   */
  async rebuildCoPurchaseMatrix(storeId: string): Promise<{ pairsIndexed: number }> {
    // 1. Fetch completed order items grouped by order
    const { data: orderLines, error } = await this.supabase
      .from("order_items")
      .select("order_id, product_id")
      .eq("store_id", storeId);

    if (error || !orderLines || orderLines.length === 0) {
      return { pairsIndexed: 0 };
    }

    const orderGroups: Record<string, string[]> = {};
    for (const line of orderLines) {
      if (!line.product_id) continue;
      if (!orderGroups[line.order_id]) {
        orderGroups[line.order_id] = [];
      }
      if (!orderGroups[line.order_id].includes(line.product_id)) {
        orderGroups[line.order_id].push(line.product_id);
      }
    }

    // 2. Count pair occurrences
    const pairCounts: Record<string, { productA: string; productB: string; count: number }> = {};
    for (const items of Object.values(orderGroups)) {
      if (items.length < 2) continue;
      for (let i = 0; i < items.length; i++) {
        for (let j = 0; j < items.length; j++) {
          if (i === j) continue;
          const a = items[i];
          const b = items[j];
          const key = `${a}:${b}`;
          if (!pairCounts[key]) {
            pairCounts[key] = { productA: a, productB: b, count: 0 };
          }
          pairCounts[key].count += 1;
        }
      }
    }

    // 3. Upsert into co_purchase_pairs
    let indexed = 0;
    for (const pair of Object.values(pairCounts)) {
      await this.supabase.from("co_purchase_pairs").upsert({
        store_id: storeId,
        product_a_id: pair.productA,
        product_b_id: pair.productB,
        pair_count: pair.count,
        updated_at: new Date().toISOString(),
      });
      indexed++;
    }

    return { pairsIndexed: indexed };
  }

  /**
   * Server-authoritative recommendation retrieval
   */
  async getRecommendations(
    storeId: string,
    options: {
      currentProductId?: string;
      categoryId?: string;
      placementType: PlacementType;
      limit?: number;
    }
  ): Promise<RecommendedProduct[]> {
    // 1. Find active rule for placement
    const { data: rule } = await this.supabase
      .from("recommendation_rules")
      .select("*")
      .eq("store_id", storeId)
      .eq("placement_type", options.placementType)
      .eq("is_active", true)
      .maybeSingle();

    const maxLimit = options.limit || rule?.limit_count || 4;
    const excludedIds = new Set(rule?.excluded_product_ids || []);
    if (options.currentProductId) {
      excludedIds.add(options.currentProductId);
    }

    const results: RecommendedProduct[] = [];
    const addedIds = new Set<string>();

    // 2. Pinned Products first
    if (rule?.pinned_product_ids && rule.pinned_product_ids.length > 0) {
      for (const pinId of rule.pinned_product_ids) {
        if (results.length >= maxLimit) break;
        if (excludedIds.has(pinId) || addedIds.has(pinId)) continue;

        const { data: prod } = await this.supabase
          .from("products")
          .select("id, title, price, thumbnail, category_id")
          .eq("id", pinId)
          .eq("store_id", storeId)
          .maybeSingle();

        if (prod) {
          results.push({
            id: prod.id,
            title: prod.title,
            price: prod.price || 0,
            thumbnail: prod.thumbnail,
            category_id: prod.category_id,
            recommendationSource: "pinned",
          });
          addedIds.add(prod.id);
        }
      }
    }

    // 3. Strategy evaluation
    const strategy = rule?.strategy || "co_purchase";

    // 3A. Co-purchase strategy (Frequently bought together)
    if (strategy === "co_purchase" || strategy === "hybrid") {
      if (options.currentProductId && results.length < maxLimit) {
        const { data: pairs } = await this.supabase
          .from("co_purchase_pairs")
          .select(`
            product_b_id,
            product:products!product_b_id (
              id,
              title,
              price,
              thumbnail,
              category_id
            )
          `)
          .eq("store_id", storeId)
          .eq("product_a_id", options.currentProductId)
          .order("pair_count", { ascending: false })
          .limit(maxLimit * 2);

        for (const pair of pairs || []) {
          if (results.length >= maxLimit) break;
          const p = (pair as any).product;
          if (!p || excludedIds.has(p.id) || addedIds.has(p.id)) continue;

          results.push({
            id: p.id,
            title: p.title,
            price: p.price || 0,
            thumbnail: p.thumbnail,
            category_id: p.category_id,
            recommendationSource: "co_purchase",
          });
          addedIds.add(p.id);
        }
      }
    }

    // 3B. Same Category strategy
    if (
      (strategy === "same_category" || strategy === "hybrid" || results.length < maxLimit) &&
      options.categoryId
    ) {
      const { data: catProducts } = await this.supabase
        .from("products")
        .select("id, title, price, thumbnail, category_id")
        .eq("store_id", storeId)
        .eq("category_id", options.categoryId)
        .limit(maxLimit * 2);

      for (const p of catProducts || []) {
        if (results.length >= maxLimit) break;
        if (excludedIds.has(p.id) || addedIds.has(p.id)) continue;

        results.push({
          id: p.id,
          title: p.title,
          price: p.price || 0,
          thumbnail: p.thumbnail,
          category_id: p.category_id,
          recommendationSource: "same_category",
        });
        addedIds.add(p.id);
      }
    }

    // 4. Curated Fallback (General catalog if still under limit)
    if (results.length < maxLimit) {
      const { data: fallbacks } = await this.supabase
        .from("products")
        .select("id, title, price, thumbnail, category_id")
        .eq("store_id", storeId)
        .limit(maxLimit * 2);

      for (const p of fallbacks || []) {
        if (results.length >= maxLimit) break;
        if (excludedIds.has(p.id) || addedIds.has(p.id)) continue;

        results.push({
          id: p.id,
          title: p.title,
          price: p.price || 0,
          thumbnail: p.thumbnail,
          category_id: p.category_id,
          recommendationSource: "fallback",
        });
        addedIds.add(p.id);
      }
    }

    return results;
  }

  /**
   * Record recommendation telemetry event
   */
  async recordEvent(
    storeId: string,
    ruleId: string | null,
    productId: string,
    eventType: "impression" | "click" | "add_to_cart"
  ): Promise<void> {
    await this.supabase.from("recommendation_events").insert({
      store_id: storeId,
      rule_id: ruleId,
      product_id: productId,
      event_type: eventType,
    });
  }

  /**
   * Analytics summary for dashboard
   */
  async getMatchAnalytics(storeId: string): Promise<MatchAnalytics> {
    const { count: totalRules } = await this.supabase
      .from("recommendation_rules")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId);

    const { count: activePlacements } = await this.supabase
      .from("recommendation_rules")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("is_active", true);

    const { count: impressions } = await this.supabase
      .from("recommendation_events")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("event_type", "impression");

    const { count: clicks } = await this.supabase
      .from("recommendation_events")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("event_type", "click");

    const impCount = impressions || 0;
    const clickCount = clicks || 0;
    const ctr = impCount > 0 ? parseFloat(((clickCount / impCount) * 100).toFixed(1)) : 0;

    return {
      totalRules: totalRules || 0,
      activePlacements: activePlacements || 0,
      impressions: impCount,
      clicks: clickCount,
      ctr,
    };
  }
}
