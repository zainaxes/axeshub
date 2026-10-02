import { medusa, medusaConfig } from "../client";
import { MedusaProduct, MedusaProductVariant, MedusaProductCategory } from "../types";
import { createClient } from "@/lib/supabase/server";

/**
 * Medusa 2 Product Module Service
 * Handles Products, Variants, Options, Categories, and Tiered Pricing.
 * Interoperates with live Medusa 2 server or Supabase store isolation.
 */
export class MedusaProductService {
  /**
   * List products filtered by store/channel and category
   */
  static async listProducts(options: {
    storeId?: string;
    storeSlug?: string;
    categoryId?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ products: MedusaProduct[]; count: number }> {
    if (medusaConfig.isLiveServerConfigured) {
      try {
        const response = await medusa.store.product.list({
          limit: options.limit || 20,
          offset: options.offset || 0,
          category_id: options.categoryId ? [options.categoryId] : undefined,
        });
        return {
          products: (response.products as unknown as MedusaProduct[]) || [],
          count: response.count || 0,
        };
      } catch (err) {
        console.warn("[Medusa 2] Fallback to store adapter:", err);
      }
    }

    // Hybrid Store Adapter (Multi-Tenant Isolation)
    const supabase = await createClient();
    let query = supabase.from("products").select("*, categories(*)", { count: "exact" });

    if (options.storeId) {
      query = query.eq("store_id", options.storeId);
    } else if (options.storeSlug) {
      const { data: store } = await supabase
        .from("stores")
        .select("id")
        .eq("slug", options.storeSlug)
        .maybeSingle();
      if (store) {
        query = query.eq("store_id", store.id);
      }
    }

    if (options.categoryId) {
      query = query.eq("category_id", options.categoryId);
    }

    query = query
      .order("created_at", { ascending: false })
      .range(options.offset || 0, (options.offset || 0) + (options.limit || 50) - 1);

    const { data, count, error } = await query;
    if (error || !data) return { products: [], count: 0 };

    const products: MedusaProduct[] = data.map((item) => this.mapToMedusaProduct(item));
    return { products, count: count || products.length };
  }

  /**
   * Retrieve a single product by ID or handle
   */
  static async getProduct(idOrHandle: string): Promise<MedusaProduct | null> {
    if (medusaConfig.isLiveServerConfigured) {
      try {
        const response = await medusa.store.product.retrieve(idOrHandle);
        return (response.product as unknown as MedusaProduct) || null;
      } catch (err) {
        console.warn("[Medusa 2] Fallback to store adapter:", err);
      }
    }

    const supabase = await createClient();
    const { data } = await supabase
      .from("products")
      .select("*, categories(*)")
      .or(`id.eq.${idOrHandle},handle.eq.${idOrHandle}`)
      .maybeSingle();

    return data ? this.mapToMedusaProduct(data) : null;
  }

  /**
   * Create a new product with variants and options (Admin)
   */
  static async createProduct(
    productData: Partial<MedusaProduct> & { store_id?: string }
  ): Promise<MedusaProduct> {
    if (medusaConfig.isLiveServerConfigured) {
      try {
        const response = await medusa.admin.product.create(productData as never);
        return response.product as unknown as MedusaProduct;
      } catch (err) {
        console.warn("[Medusa 2 Admin] Fallback to store adapter:", err);
      }
    }

    const supabase = await createClient();
    const defaultVariant = productData.variants?.[0];
    const price = defaultVariant?.prices?.[0]?.amount || 0;

    const { data, error } = await supabase
      .from("products")
      .insert({
        store_id: productData.store_id,
        name: productData.title,
        description: productData.description || "",
        price: price,
        stock_quantity: defaultVariant?.inventory_quantity || 10,
        images: productData.images?.map((img) => img.url) || [],
        status: productData.status || "published",
        is_published: productData.status === "published",
        sizes: productData.options?.find((o) => o.title.toLowerCase() === "size")?.values?.map((v) => v.value) || [],
        metadata: productData.metadata || {},
      })
      .select("*, categories(*)")
      .single();

    if (error) throw error;
    return this.mapToMedusaProduct(data);
  }

  /**
   * Update product inventory/stock quantity
   */
  static async updateStock(productId: string, delta: number): Promise<{ newStock: number }> {
    const supabase = await createClient();
    const { data: current } = await supabase
      .from("products")
      .select("stock_quantity")
      .eq("id", productId)
      .single();

    const newStock = Math.max(0, (current?.stock_quantity || 0) + delta);
    await supabase.from("products").update({ stock_quantity: newStock }).eq("id", productId);

    return { newStock };
  }

  /**
   * Map raw database record to standard Medusa 2 Product schema
   */
  private static mapToMedusaProduct(item: Record<string, unknown>): MedusaProduct {
    const price = Number(item.price || 0);
    const salePrice = item.sale_price ? Number(item.sale_price) : undefined;
    const stock = Number(item.stock_quantity ?? item.stock ?? 0);
    const sizes = Array.isArray(item.sizes) ? item.sizes : [];

    const options = sizes.length > 0
      ? [
          {
            id: `opt_size_${item.id}`,
            title: "Size",
            product_id: String(item.id),
            values: sizes.map((s, idx) => ({ id: `val_${idx}`, value: String(s) })),
          },
        ]
      : [];

    const variants: MedusaProductVariant[] = sizes.length > 0
      ? sizes.map((s, idx) => ({
          id: `var_${item.id}_${idx}`,
          title: String(s),
          sku: `${item.sku || "SKU"}-${s}`,
          product_id: String(item.id),
          prices: [
            {
              id: `price_${item.id}_${idx}`,
              currency_code: "pkr",
              amount: salePrice || price,
            },
          ],
          options: [{ option_id: `opt_size_${item.id}`, value: String(s) }],
          inventory_quantity: Math.max(0, Math.floor(stock / sizes.length)),
          manage_inventory: true,
          allow_backorder: false,
        }))
      : [
          {
            id: `var_${item.id}_default`,
            title: "Default Variant",
            sku: String(item.sku || `SKU-${item.id}`),
            product_id: String(item.id),
            prices: [
              {
                id: `price_${item.id}`,
                currency_code: "pkr",
                amount: salePrice || price,
              },
            ],
            options: [],
            inventory_quantity: stock,
            manage_inventory: true,
            allow_backorder: false,
          },
        ];

    const imagesList = Array.isArray(item.images)
      ? (item.images as string[]).map((url, i) => ({ id: `img_${i}`, url }))
      : item.image_url
      ? [{ id: "img_0", url: String(item.image_url) }]
      : [];

    return {
      id: String(item.id),
      title: String(item.name || item.title || "Untitled Product"),
      description: String(item.description || ""),
      handle: String(item.handle || item.slug || (item.name ? String(item.name).toLowerCase().replace(/\s+/g, "-") : item.id)),
      status: (item.is_published ?? item.status === "published") ? "published" : "draft",
      thumbnail: imagesList[0]?.url,
      images: imagesList,
      options,
      variants,
      categories: item.categories
        ? [
            {
              id: String((item.categories as Record<string, unknown>).id),
              name: String((item.categories as Record<string, unknown>).name),
              handle: String((item.categories as Record<string, unknown>).slug || ""),
            },
          ]
        : [],
      metadata: (item.metadata as Record<string, unknown>) || {},
      created_at: String(item.created_at || new Date().toISOString()),
      updated_at: String(item.updated_at || new Date().toISOString()),
    };
  }
}
