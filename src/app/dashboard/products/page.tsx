import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { resolvePublicImageUrl } from "@/lib/storage";
import { PolarisProductIndexTable } from "@/components/shopify-core-upgrade";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Products",
  description: "Manage catalog products, variants, pricing, and inventory.",
};

export const dynamic = "force-dynamic";

interface SearchParams {
  q?: string;
  category?: string;
  status?: string;
  stock?: string;
  page?: string;
}

const PAGE_SIZE = 25;

export default async function ProductsPage(props: {
  searchParams: Promise<SearchParams>;
}) {
  const searchParams = await props.searchParams;
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  const storeId = ctx.storeId;
  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Fetch categories with product counts in a single query
  const { data: categoriesData } = await supabase
    .from("categories")
    .select("id, name, products(count)")
    .eq("store_id", storeId)
    .order("sort_order");

  const categories = categoriesData ?? [];

  // Total store products and uncategorized products counts
  const [
    { count: totalStoreProductsCount },
    { count: uncategorizedCount }
  ] = await Promise.all([
    supabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeId),
    supabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeId)
      .is("category_id", null),
  ]);

  const totalStoreProducts = totalStoreProductsCount ?? 0;

  const countsByCategory: Record<string, number> = {
    uncategorized: uncategorizedCount ?? 0,
  };
  for (const cat of categories) {
    const pCount = (cat.products as unknown as { count: number }[])?.[0]?.count ?? 0;
    countsByCategory[cat.id] = pCount;
  }

  // Server-side pagination calculation
  const page = Math.max(1, parseInt(searchParams.page || "1", 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  // Build product query with exact count
  let query = supabase
    .from("products")
    .select(
      "id, name, slug, price, sale_price, stock_quantity, stock_tracking_enabled, status, created_at, category_id, categories(id, name), product_images(id, storage_path, sort_order)",
      { count: "exact" }
    )
    .eq("store_id", storeId)
    .order("created_at", { ascending: false });

  // Server-side search by name (sanitize ILIKE wildcards)
  if (searchParams.q) {
    const sanitizedQ = searchParams.q.slice(0, 200).replace(/%/g, "\\%").replace(/_/g, "\\_");
    query = query.ilike("name", `%${sanitizedQ}%`);
  }

  // Server-side category filter
  if (searchParams.category) {
    if (searchParams.category === "uncategorized") {
      query = query.is("category_id", null);
    } else {
      query = query.eq("category_id", searchParams.category);
    }
  }

  // Server-side status filter
  if (searchParams.status && ["published", "draft"].includes(searchParams.status)) {
    query = query.eq("status", searchParams.status);
  }

  // Server-side stock filter (never filters 5,000 products in memory!)
  if (searchParams.stock === "out") {
    query = query.eq("stock_tracking_enabled", true).eq("stock_quantity", 0);
  } else if (searchParams.stock === "low") {
    query = query
      .eq("stock_tracking_enabled", true)
      .gt("stock_quantity", 0)
      .lte("stock_quantity", 5);
  } else if (searchParams.stock === "in") {
    query = query.or("stock_tracking_enabled.eq.false,stock_quantity.gt.5");
  }

  // Limit to current page
  query = query.range(from, to);

  const { data: products, count: totalProductsCount } = await query;
  const totalCount = totalProductsCount ?? 0;
  const filteredProducts = products ?? [];

  // Get first image URL for each product
  function getImageUrl(product: (typeof filteredProducts)[0]) {
    const imgs = product.product_images as
      | { id: string; storage_path: string; sort_order: number }[]
      | null;
    if (!imgs || imgs.length === 0) return null;
    const sorted = [...imgs].sort((a, b) => a.sort_order - b.sort_order);
    return resolvePublicImageUrl(sorted[0].storage_path, supabase);
  }

  const formattedProducts = filteredProducts.map((product) => {
    const categoryData = product.categories as unknown as { id: string; name: string } | null;
    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      price: product.price,
      sale_price: product.sale_price,
      stock_quantity: product.stock_quantity,
      stock_tracking_enabled: product.stock_tracking_enabled,
      status: product.status,
      created_at: product.created_at,
      category_id: product.category_id,
      category_name: categoryData?.name || null,
      image_url: getImageUrl(product),
    };
  });

  return (
    <PolarisProductIndexTable
      products={formattedProducts}
      totalCount={totalCount}
      categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      currentPage={page}
      pageSize={PAGE_SIZE}
    />
  );
}


