import { AppMarketService } from "../service";

export interface SearchSynonymRecord {
  id: string;
  store_id: string;
  terms: string[];
  created_at: string;
  updated_at: string;
}

export interface SearchRuleRecord {
  id: string;
  store_id: string;
  query_term: string;
  rule_type: "pin" | "hide" | "redirect";
  target_id: string;
  created_at: string;
  updated_at: string;
}

export interface SearchEventRecord {
  id: string;
  store_id: string;
  query: string;
  results_count: number;
  clicked_product_id?: string | null;
  created_at: string;
}

export interface SearchFacetCategory {
  category: string;
  count: number;
}

export interface SearchExecutionResult {
  query: string;
  redirectUrl?: string;
  products: any[];
  totalCount: number;
  facets: {
    categories: SearchFacetCategory[];
    minPrice: number;
    maxPrice: number;
  };
}

export class FindAppService {
  private client: any;
  private appMarket: AppMarketService;

  constructor(client: any) {
    this.client = client;
    this.appMarket = new AppMarketService(client);
  }

  async assertInstalled(storeId: string): Promise<void> {
    const isInstalled = await this.appMarket.isAppInstalled(storeId, "find");
    if (!isInstalled) {
      throw new Error("Find application is not installed for this store. Please install it in the App Market.");
    }
  }

  /**
   * Executes a storefront search with synonyms, pin/hide merchandising rules, and facet calculations.
   */
  async executeSearch(
    storeId: string,
    query: string,
    filters?: {
      category?: string;
      minPrice?: number;
      maxPrice?: number;
      sortBy?: "relevance" | "price_asc" | "price_desc" | "newest";
    }
  ): Promise<SearchExecutionResult> {
    await this.assertInstalled(storeId);

    const cleanQuery = (query || "").trim().toLowerCase();
    if (!cleanQuery) {
      return {
        query: "",
        products: [],
        totalCount: 0,
        facets: { categories: [], minPrice: 0, maxPrice: 0 },
      };
    }

    // 1. Check for query redirect rule
    const { data: redirectRule } = await this.client
      .from("search_rules")
      .select("target_id")
      .eq("store_id", storeId)
      .eq("query_term", cleanQuery)
      .eq("rule_type", "redirect")
      .maybeSingle();

    if (redirectRule?.target_id) {
      return {
        query: cleanQuery,
        redirectUrl: redirectRule.target_id,
        products: [],
        totalCount: 0,
        facets: { categories: [], minPrice: 0, maxPrice: 0 },
      };
    }

    // 2. Resolve synonyms
    const { data: synonymGroups } = await this.client
      .from("search_synonyms")
      .select("terms")
      .eq("store_id", storeId);

    const searchTokens = new Set<string>([cleanQuery]);
    (synonymGroups || []).forEach((group: any) => {
      const terms: string[] = group.terms || [];
      if (terms.some((t) => t.toLowerCase() === cleanQuery || cleanQuery.includes(t.toLowerCase()))) {
        terms.forEach((t) => searchTokens.add(t.toLowerCase()));
      }
    });

    // 3. Query all published products for the store
    const { data: rawProducts } = await this.client
      .from("products")
      .select("id, name, slug, description, sale_price, image_url, created_at, categories(name, slug)")
      .eq("store_id", storeId);

    const allProducts = rawProducts || [];

    // 4. Resolve merchandising pin/hide rules for this query
    const { data: rules } = await this.client
      .from("search_rules")
      .select("rule_type, target_id")
      .eq("store_id", storeId)
      .eq("query_term", cleanQuery);

    const pinnedIds = new Set<string>();
    const hiddenIds = new Set<string>();

    (rules || []).forEach((r: any) => {
      if (r.rule_type === "pin") pinnedIds.add(r.target_id);
      if (r.rule_type === "hide") hiddenIds.add(r.target_id);
    });

    // 5. Match and filter products
    const tokenList = Array.from(searchTokens);
    let matched = allProducts.filter((p: any) => {
      if (hiddenIds.has(p.id)) return false;
      if (pinnedIds.has(p.id)) return true;

      const name = (p.name || "").toLowerCase();
      const desc = (p.description || "").toLowerCase();
      const cat = (p.categories?.name || "").toLowerCase();

      return tokenList.some((tok) => name.includes(tok) || desc.includes(tok) || cat.includes(tok));
    });

    // 6. Apply secondary filters (category, price range)
    if (filters?.category) {
      matched = matched.filter((p: any) => p.categories?.slug === filters.category);
    }
    if (filters?.minPrice !== undefined) {
      matched = matched.filter((p: any) => (p.sale_price || 0) >= (filters.minPrice || 0));
    }
    if (filters?.maxPrice !== undefined) {
      matched = matched.filter((p: any) => (p.sale_price || 0) <= (filters.maxPrice || 0));
    }

    // 7. Sort (Pinned items always come first)
    matched.sort((a: any, b: any) => {
      const aPinned = pinnedIds.has(a.id) ? 1 : 0;
      const bPinned = pinnedIds.has(b.id) ? 1 : 0;
      if (aPinned !== bPinned) return bPinned - aPinned;

      if (filters?.sortBy === "price_asc") {
        return (a.sale_price || 0) - (b.sale_price || 0);
      }
      if (filters?.sortBy === "price_desc") {
        return (b.sale_price || 0) - (a.sale_price || 0);
      }
      if (filters?.sortBy === "newest") {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      return 0; // relevance default
    });

    // 8. Compute facets
    const categoryCounts: Record<string, number> = {};
    let minPrice = Infinity;
    let maxPrice = 0;

    matched.forEach((p: any) => {
      const cat = p.categories?.name || "Uncategorized";
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;

      const price = p.sale_price || 0;
      if (price < minPrice) minPrice = price;
      if (price > maxPrice) maxPrice = price;
    });

    const categoryFacets: SearchFacetCategory[] = Object.entries(categoryCounts).map(([category, count]) => ({
      category,
      count,
    }));

    // 9. Log search event asynchronously
    this.client
      .from("search_events")
      .insert({
        store_id: storeId,
        query: cleanQuery,
        results_count: matched.length,
        created_at: new Date().toISOString(),
      })
      .then(() => {})
      .catch(() => {});

    return {
      query: cleanQuery,
      products: matched,
      totalCount: matched.length,
      facets: {
        categories: categoryFacets,
        minPrice: minPrice === Infinity ? 0 : minPrice,
        maxPrice,
      },
    };
  }

  /**
   * Lists synonyms for the store.
   */
  async listSynonyms(storeId: string): Promise<SearchSynonymRecord[]> {
    await this.assertInstalled(storeId);

    const { data } = await this.client
      .from("search_synonyms")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });

    return (data || []) as SearchSynonymRecord[];
  }

  /**
   * Saves a synonym group (e.g. ['sneakers', 'kicks', 'trainers']).
   */
  async saveSynonymGroup(storeId: string, terms: string[]): Promise<SearchSynonymRecord> {
    await this.assertInstalled(storeId);

    const cleanTerms = terms.map((t) => t.trim().toLowerCase()).filter(Boolean);
    if (cleanTerms.length < 2) {
      throw new Error("A synonym group must contain at least 2 terms.");
    }

    const { data, error } = await this.client
      .from("search_synonyms")
      .insert({
        store_id: storeId,
        terms: cleanTerms,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(`Failed to save synonym group: ${error?.message}`);
    }

    return data as SearchSynonymRecord;
  }

  /**
   * Deletes a synonym group.
   */
  async deleteSynonymGroup(storeId: string, id: string): Promise<void> {
    await this.assertInstalled(storeId);

    const { error } = await this.client
      .from("search_synonyms")
      .delete()
      .eq("id", id)
      .eq("store_id", storeId);

    if (error) {
      throw new Error(`Failed to delete synonym group: ${error.message}`);
    }
  }

  /**
   * Lists merchandising rules for the store.
   */
  async listRules(storeId: string): Promise<SearchRuleRecord[]> {
    await this.assertInstalled(storeId);

    const { data } = await this.client
      .from("search_rules")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });

    return (data || []) as SearchRuleRecord[];
  }

  /**
   * Saves a merchandising rule (pin, hide, redirect).
   */
  async saveRule(
    storeId: string,
    params: { queryTerm: string; ruleType: "pin" | "hide" | "redirect"; targetId: string }
  ): Promise<SearchRuleRecord> {
    await this.assertInstalled(storeId);

    const cleanTerm = params.queryTerm.trim().toLowerCase();
    const cleanTarget = params.targetId.trim();

    if (!cleanTerm || !cleanTarget) {
      throw new Error("Query term and target must not be empty.");
    }

    const { data, error } = await this.client
      .from("search_rules")
      .upsert(
        {
          store_id: storeId,
          query_term: cleanTerm,
          rule_type: params.ruleType,
          target_id: cleanTarget,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "store_id, query_term, rule_type, target_id" }
      )
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(`Failed to save search rule: ${error?.message}`);
    }

    return data as SearchRuleRecord;
  }

  /**
   * Deletes a search rule.
   */
  async deleteRule(storeId: string, id: string): Promise<void> {
    await this.assertInstalled(storeId);

    const { error } = await this.client
      .from("search_rules")
      .delete()
      .eq("id", id)
      .eq("store_id", storeId);

    if (error) {
      throw new Error(`Failed to delete search rule: ${error.message}`);
    }
  }

  /**
   * Fetches search analytics: top search terms, total volume, and zero-result queries.
   */
  async getSearchAnalytics(storeId: string): Promise<{
    totalSearches: number;
    zeroResultCount: number;
    topTerms: Array<{ query: string; count: number; lastSearched: string }>;
    zeroResultTerms: Array<{ query: string; count: number; lastSearched: string }>;
  }> {
    await this.assertInstalled(storeId);

    const { data: events } = await this.client
      .from("search_events")
      .select("query, results_count, created_at")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false })
      .limit(500);

    const allEvents = events || [];
    const totalSearches = allEvents.length;

    const termCounts: Record<string, { count: number; lastSearched: string }> = {};
    const zeroCounts: Record<string, { count: number; lastSearched: string }> = {};

    let zeroResultCount = 0;

    allEvents.forEach((e: any) => {
      const q = (e.query || "").trim().toLowerCase();
      if (!q) return;

      if (!termCounts[q]) termCounts[q] = { count: 0, lastSearched: e.created_at };
      termCounts[q].count++;

      if (e.results_count === 0) {
        zeroResultCount++;
        if (!zeroCounts[q]) zeroCounts[q] = { count: 0, lastSearched: e.created_at };
        zeroCounts[q].count++;
      }
    });

    const topTerms = Object.entries(termCounts)
      .map(([query, val]) => ({ query, count: val.count, lastSearched: val.lastSearched }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const zeroResultTerms = Object.entries(zeroCounts)
      .map(([query, val]) => ({ query, count: val.count, lastSearched: val.lastSearched }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      totalSearches,
      zeroResultCount,
      topTerms,
      zeroResultTerms,
    };
  }
}
