import type { StoreBusinessProfile } from "../types";
import type { CommerceBusinessModelId } from "./ontology";

async function safeCount(queryPromise: Promise<{ count?: number | null; data?: any[] | null; error?: any }>): Promise<{ count: number; rows: any[] }> {
  try {
    const res = await queryPromise;
    if (res.error) return { count: 0, rows: [] };
    return {
      count: res.count ?? (Array.isArray(res.data) ? res.data.length : 0),
      rows: Array.isArray(res.data) ? res.data : [],
    };
  } catch {
    return { count: 0, rows: [] };
  }
}

/**
 * Automatically inspects a tenant's actual database records (`stores`, `products`,
 * `inventory_locations`, `markets`, `b2b_companies`, `pos_devices`, `discounts`,
 * `store_payment_gateways`) to detect enabled commerce models, features, currency,
 * and jurisdictions strictly scoped by `storeId`.
 */
export async function detectStoreBusinessProfile(params: {
  client: any;
  storeId: string;
}): Promise<StoreBusinessProfile> {
  const { client, storeId } = params;

  const { data: storeRow } = await client
    .from("stores")
    .select("id, name, slug, currency, theme_config")
    .eq("id", storeId)
    .maybeSingle();

  const [
    locationsRes,
    marketsRes,
    b2bRes,
    posRes,
    discountsRes,
    gatewaysRes,
    loyaltyRes,
    productsRes,
  ] = await Promise.all([
    safeCount(
      client
        .from("inventory_locations")
        .select("id, is_active", { count: "exact" })
        .eq("store_id", storeId)
        .eq("is_active", true)
    ),
    safeCount(
      client
        .from("markets")
        .select("id, currency, countries", { count: "exact" })
        .eq("store_id", storeId)
    ),
    safeCount(
      client
        .from("b2b_companies")
        .select("id", { count: "exact", head: true })
        .eq("store_id", storeId)
    ),
    safeCount(
      client
        .from("pos_devices")
        .select("id", { count: "exact", head: true })
        .eq("store_id", storeId)
    ),
    safeCount(
      client
        .from("discounts")
        .select("id", { count: "exact", head: true })
        .eq("store_id", storeId)
    ),
    safeCount(
      client
        .from("store_payment_gateways")
        .select("id, provider, is_enabled")
        .eq("store_id", storeId)
        .eq("is_enabled", true)
    ),
    safeCount(
      client
        .from("loyalty_accounts")
        .select("id", { count: "exact", head: true })
        .eq("store_id", storeId)
    ),
    safeCount(
      client
        .from("products")
        .select("id, is_digital, custom_options, tags")
        .eq("store_id", storeId)
        .limit(100)
    ),
  ]);

  const models = new Set<CommerceBusinessModelId>(["b2c_ecommerce"]);
  const features = new Set<string>(["storefront", "catalog", "orders", "checkout"]);

  if (b2bRes.count > 0) {
    models.add("b2b_ecommerce");
    models.add("wholesale");
    features.add("b2b_wholesale");
  }

  if (posRes.count > 0) {
    models.add("retail_pos");
    features.add("pos_retail");
  }

  if (locationsRes.count > 1 || (locationsRes.count >= 1 && posRes.count > 0)) {
    models.add("omnichannel");
    features.add("multi_location_inventory");
  }

  const jurisdictions = new Set<string>();
  if (marketsRes.count > 0) {
    models.add("cross_border");
    features.add("markets_multi_currency");
    for (const m of marketsRes.rows) {
      if (Array.isArray(m.countries)) {
        for (const c of m.countries) {
          if (typeof c === "string" && c.trim()) {
            jurisdictions.add(c.trim().toUpperCase());
          }
        }
      }
    }
  }

  if (discountsRes.count > 0) features.add("discounts_bogo");
  if (gatewaysRes.count > 0) features.add("online_payment_gateways");
  if (loyaltyRes.count > 0) features.add("loyalty_program");

  // Inspect sampled product signals for digital, custom, pre-order, or subscription models
  for (const p of productsRes.rows) {
    if (p.is_digital === true) {
      models.add("digital_products");
      models.add("downloadable_products");
      features.add("digital_delivery");
    }
    if (Array.isArray(p.custom_options) && p.custom_options.length > 0) {
      models.add("custom_made_to_order");
      features.add("custom_product_options");
    }
    const tagStr = Array.isArray(p.tags) ? p.tags.join(" ").toLowerCase() : "";
    if (/\bpre[-\s]?order\b/.test(tagStr)) {
      models.add("pre_orders");
    }
    if (/\bsubscription|subscribe\b/.test(tagStr)) {
      models.add("subscription_commerce");
    }
  }

  // Flag hybrid if store operates 2+ distinct operational modes
  if (models.size >= 3) {
    models.add("hybrid");
  }

  const primaryCurrency =
    storeRow?.currency ||
    storeRow?.theme_config?.currency ||
    "PKR";

  return {
    storeId,
    storeName: storeRow?.name || "Store",
    storeSlug: storeRow?.slug || "",
    businessModels: Array.from(models),
    enabledFeatures: Array.from(features).sort(),
    primaryCurrency,
    jurisdictions: Array.from(jurisdictions).sort(),
    updatedAt: new Date().toISOString(),
  };
}
