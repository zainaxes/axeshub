import type { SupabaseClient } from "@supabase/supabase-js";
import type { ZedAmbiguousEntity } from "./types";

export interface ResolvedEntityMatch {
  id: string;
  name: string;
  details?: string;
  raw?: any;
}

export type EntityResolutionResult =
  | { status: "found"; entity: ResolvedEntityMatch }
  | { status: "not_found" }
  | { status: "ambiguous"; ambiguous: ZedAmbiguousEntity };

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class ZedEntityResolver {
  constructor(private client: SupabaseClient, private storeId: string) {}

  /**
   * Resolves a product by ID, SKU, barcode, slug, or title.
   */
  async resolveProduct(identifier: string): Promise<EntityResolutionResult> {
    const trimmed = identifier.trim();
    if (!trimmed) return { status: "not_found" };

    // 1. Check UUID
    if (UUID_REGEX.test(trimmed)) {
      const { data } = await this.client
        .from("products")
        .select("id, name, price, stock_quantity, status")
        .eq("store_id", this.storeId)
        .eq("id", trimmed)
        .maybeSingle();

      if (data) {
        return {
          status: "found",
          entity: {
            id: data.id,
            name: data.name,
            details: `Price: Rs. ${data.price.toLocaleString()} | Stock: ${data.stock_quantity} | Status: ${data.status}`,
            raw: data,
          },
        };
      }
    }

    // 2. Exact match on SKU or Barcode
    const { data: skuMatch } = await this.client
      .from("products")
      .select("id, name, price, stock_quantity, status, sku, barcode")
      .eq("store_id", this.storeId)
      .or(`sku.eq.${trimmed},barcode.eq.${trimmed}`)
      .limit(2);

    if (skuMatch && skuMatch.length === 1) {
      const p = skuMatch[0];
      return {
        status: "found",
        entity: {
          id: p.id,
          name: p.name,
          details: `SKU: ${p.sku || p.barcode} | Rs. ${p.price.toLocaleString()} | Stock: ${p.stock_quantity}`,
          raw: p,
        },
      };
    }

    // 3. Search by name (case-insensitive substring)
    const { data: nameMatches } = await this.client
      .from("products")
      .select("id, name, price, stock_quantity, status")
      .eq("store_id", this.storeId)
      .ilike("name", `%${trimmed}%`)
      .limit(6);

    if (!nameMatches || nameMatches.length === 0) {
      return { status: "not_found" };
    }

    // Exact match prioritizing
    const exact = nameMatches.find(
      (p) => p.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (exact && nameMatches.length === 1) {
      return {
        status: "found",
        entity: {
          id: exact.id,
          name: exact.name,
          details: `Rs. ${exact.price.toLocaleString()} | Stock: ${exact.stock_quantity} | ${exact.status}`,
          raw: exact,
        },
      };
    }

    if (nameMatches.length === 1) {
      const single = nameMatches[0];
      return {
        status: "found",
        entity: {
          id: single.id,
          name: single.name,
          details: `Rs. ${single.price.toLocaleString()} | Stock: ${single.stock_quantity} | ${single.status}`,
          raw: single,
        },
      };
    }

    // Ambiguous multiple matches
    return {
      status: "ambiguous",
      ambiguous: {
        entityType: "product",
        searchTerm: trimmed,
        matches: nameMatches.map((p) => ({
          id: p.id,
          name: p.name,
          details: `Rs. ${p.price.toLocaleString()} (Stock: ${p.stock_quantity})`,
        })),
      },
    };
  }

  /**
   * Resolves an order by order code (ZH-1001), order number (1001), or ID.
   */
  async resolveOrder(identifier: string): Promise<EntityResolutionResult> {
    const trimmed = identifier.trim().toUpperCase();
    if (!trimmed) return { status: "not_found" };

    if (UUID_REGEX.test(identifier.trim())) {
      const { data } = await this.client
        .from("orders")
        .select("id, order_number, order_code, customer_name, total_price, payment_status, fulfillment_status")
        .eq("store_id", this.storeId)
        .eq("id", identifier.trim())
        .maybeSingle();

      if (data) {
        return {
          status: "found",
          entity: {
            id: data.id,
            name: `Order ${data.order_code}`,
            details: `${data.customer_name} | Rs. ${data.total_price.toLocaleString()} | ${data.fulfillment_status}`,
            raw: data,
          },
        };
      }
    }

    // Match code (ZH-1001) or extract number
    const codeMatch = trimmed.startsWith("ZH-") ? trimmed : `ZH-${trimmed}`;
    const numOnly = trimmed.replace(/\D/g, "");

    let query = this.client
      .from("orders")
      .select("id, order_number, order_code, customer_name, total_price, payment_status, fulfillment_status")
      .eq("store_id", this.storeId);

    if (numOnly) {
      query = query.or(`order_code.eq.${trimmed},order_code.eq.${codeMatch},order_number.eq.${numOnly}`);
    } else {
      query = query.eq("order_code", codeMatch);
    }

    const { data: orders } = await query.limit(4);

    if (!orders || orders.length === 0) {
      return { status: "not_found" };
    }

    if (orders.length === 1) {
      const o = orders[0];
      return {
        status: "found",
        entity: {
          id: o.id,
          name: `Order ${o.order_code}`,
          details: `${o.customer_name} | Rs. ${Number(o.total_price).toLocaleString()} | Pay: ${o.payment_status} | Fulfilled: ${o.fulfillment_status}`,
          raw: o,
        },
      };
    }

    return {
      status: "ambiguous",
      ambiguous: {
        entityType: "order",
        searchTerm: identifier,
        matches: orders.map((o) => ({
          id: o.id,
          name: `Order ${o.order_code}`,
          details: `${o.customer_name} - Rs. ${Number(o.total_price).toLocaleString()}`,
        })),
      },
    };
  }

  /**
   * Resolves a customer by name, email, or phone.
   */
  async resolveCustomer(identifier: string): Promise<EntityResolutionResult> {
    const trimmed = identifier.trim();
    if (!trimmed) return { status: "not_found" };

    if (UUID_REGEX.test(trimmed)) {
      const { data } = await this.client
        .from("customer_profiles")
        .select("id, name, email, phone")
        .eq("store_id", this.storeId)
        .eq("id", trimmed)
        .maybeSingle();

      if (data) {
        return {
          status: "found",
          entity: {
            id: data.id,
            name: data.name,
            details: `${data.phone || data.email || "No contact info"}`,
            raw: data,
          },
        };
      }
    }

    const { data: matches } = await this.client
      .from("customer_profiles")
      .select("id, name, email, phone")
      .eq("store_id", this.storeId)
      .or(`name.ilike.%${trimmed}%,email.ilike.%${trimmed}%,phone.ilike.%${trimmed}%`)
      .limit(5);

    if (!matches || matches.length === 0) {
      return { status: "not_found" };
    }

    if (matches.length === 1) {
      const c = matches[0];
      return {
        status: "found",
        entity: {
          id: c.id,
          name: c.name,
          details: `${c.phone || c.email || "No contact info"}`,
          raw: c,
        },
      };
    }

    return {
      status: "ambiguous",
      ambiguous: {
        entityType: "customer",
        searchTerm: trimmed,
        matches: matches.map((c) => ({
          id: c.id,
          name: c.name,
          details: `${c.phone || c.email || "No contact info"}`,
        })),
      },
    };
  }

  /**
   * Resolves a discount by code or title.
   */
  async resolveDiscount(identifier: string): Promise<EntityResolutionResult> {
    const trimmed = identifier.trim().toUpperCase();
    if (!trimmed) return { status: "not_found" };

    let matches: { id: string; name: string; details: string; raw: any }[] = [];

    const { data: discounts } = await this.client
      .from("discounts")
      .select("id, title, code, discount_type, value, is_active")
      .eq("store_id", this.storeId)
      .or(`code.ilike.%${trimmed}%,title.ilike.%${trimmed}%`)
      .limit(4);

    if (discounts && discounts.length > 0) {
      matches = discounts.map((d) => ({
        id: d.id,
        name: d.title || d.code || "Discount",
        details: `Code: ${d.code || "Automatic"} | Value: ${d.value} | Active: ${d.is_active}`,
        raw: d,
      }));
    } else {
      // Fallback to coupons table if discounts migration is pending
      const { data: coupons } = await this.client
        .from("coupons")
        .select("id, code, discount_type, discount_value, is_active")
        .eq("store_id", this.storeId)
        .ilike("code", `%${trimmed}%`)
        .limit(4);

      if (coupons && coupons.length > 0) {
        matches = coupons.map((c) => ({
          id: c.id,
          name: c.code,
          details: `Code: ${c.code} | Value: ${c.discount_value} (${c.discount_type}) | Active: ${c.is_active}`,
          raw: c,
        }));
      }
    }

    if (matches.length === 0) {
      return { status: "not_found" };
    }

    if (matches.length === 1) {
      return {
        status: "found",
        entity: matches[0],
      };
    }

    return {
      status: "ambiguous",
      ambiguous: {
        entityType: "discount",
        searchTerm: identifier,
        matches: matches.map((m) => ({
          id: m.id,
          name: m.name,
          details: m.details,
        })),
      },
    };
  }
}
