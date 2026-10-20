import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { CURRENCY_SYMBOL } from "@/lib/constants";
import { StockToggleButton } from "@/components/stock-toggle-button";
import { ProductActions } from "@/components/product-actions";
import { Pagination } from "@/components/pagination";
import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { resolvePublicImageUrl } from "@/lib/storage";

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

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold">Products</h1>
        <Link
          href="/dashboard/products/new"
          className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Add product
        </Link>
      </div>

      {/* Category Navigation Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-4 scrollbar-none border-b border-border">
        <Link
          href={`/dashboard/products${
            searchParams.q ? `?q=${encodeURIComponent(searchParams.q)}` : ""
          }${searchParams.status ? `&status=${searchParams.status}` : ""}${
            searchParams.stock ? `&stock=${searchParams.stock}` : ""
          }`}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
            !searchParams.category
              ? "bg-primary text-primary-foreground shadow-sm"
              : "bg-muted text-muted-foreground hover:text-foreground hover:bg-accent"
          }`}
        >
          All Products
          <span
            className={`text-[11px] px-1.5 py-0.2 rounded-full font-semibold ${
              !searchParams.category
                ? "bg-primary-foreground/20 text-primary-foreground"
                : "bg-background text-muted-foreground"
            }`}
          >
            {totalStoreProducts}
          </span>
        </Link>

        {categories?.map((cat) => {
          const isSelected = searchParams.category === cat.id;
          const count = countsByCategory[cat.id] ?? 0;
          const href = `/dashboard/products?category=${cat.id}${
            searchParams.q ? `&q=${encodeURIComponent(searchParams.q)}` : ""
          }${searchParams.status ? `&status=${searchParams.status}` : ""}${
            searchParams.stock ? `&stock=${searchParams.stock}` : ""
          }`;

          return (
            <Link
              key={cat.id}
              href={href}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                isSelected
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted text-muted-foreground hover:text-foreground hover:bg-accent"
              }`}
            >
              {cat.name}
              <span
                className={`text-[11px] px-1.5 py-0.2 rounded-full font-semibold ${
                  isSelected
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-background text-muted-foreground"
                }`}
              >
                {count}
              </span>
            </Link>
          );
        })}

        {countsByCategory["uncategorized"] > 0 && (
          <Link
            href={`/dashboard/products?category=uncategorized${
              searchParams.q ? `&q=${encodeURIComponent(searchParams.q)}` : ""
            }${searchParams.status ? `&status=${searchParams.status}` : ""}${
              searchParams.stock ? `&stock=${searchParams.stock}` : ""
            }`}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
              searchParams.category === "uncategorized"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "bg-muted text-muted-foreground hover:text-foreground hover:bg-accent"
            }`}
          >
            Uncategorized
            <span
              className={`text-[11px] px-1.5 py-0.2 rounded-full font-semibold ${
                searchParams.category === "uncategorized"
                  ? "bg-primary-foreground/20 text-primary-foreground"
                  : "bg-background text-muted-foreground"
              }`}
            >
              {countsByCategory["uncategorized"]}
            </span>
          </Link>
        )}
      </div>

      {/* Filters */}
      <form className="flex flex-wrap gap-3 mb-6">
        <input
          type="text"
          name="q"
          defaultValue={searchParams.q ?? ""}
          placeholder="Search products..."
          className="flex-1 min-w-[200px] rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
        />
        <select
          name="category"
          defaultValue={searchParams.category ?? ""}
          className="rounded-md border border-input bg-background px-3 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary"
        >
          <option value="">All categories</option>
          {categories?.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
          {countsByCategory["uncategorized"] > 0 && (
            <option value="uncategorized">Uncategorized</option>
          )}
        </select>
        <select
          name="status"
          defaultValue={searchParams.status ?? ""}
          className="rounded-md border border-input bg-background px-3 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary"
        >
          <option value="">All status</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>
        <select
          name="stock"
          defaultValue={searchParams.stock ?? ""}
          className="rounded-md border border-input bg-background px-3 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary"
        >
          <option value="">All stock</option>
          <option value="in">In stock</option>
          <option value="low">Low stock</option>
          <option value="out">Out of stock</option>
        </select>
        <button
          type="submit"
          className="rounded-md border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-accent transition-colors"
        >
          Filter
        </button>
      </form>

      {/* Product list */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-lg border border-border p-8 text-center">
          <p className="text-muted-foreground mb-4">
            {searchParams.q || searchParams.category || searchParams.status || searchParams.stock
              ? "No products match your filters."
              : "No products yet. Add your first product to start managing your shop."}
          </p>
          {!(searchParams.q || searchParams.category || searchParams.status || searchParams.stock) && (
            <Link
              href="/dashboard/products/new"
              className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Add product
            </Link>
          )}
        </div>
      ) : (
        <div className="rounded-lg border border-border divide-y divide-border">
          {filteredProducts.map((product) => {
            const imageUrl = getImageUrl(product);
            const categoryData = product.categories as unknown as { id: string; name: string } | null;

            return (
              <div
                key={product.id}
                className="flex items-center gap-4 px-4 py-3 hover:bg-accent/30 transition-colors"
              >
                {/* Thumbnail */}
                <div className="relative h-12 w-12 flex-shrink-0 rounded-md overflow-hidden bg-muted border border-border">
                  {imageUrl ? (
                    <Image
                      src={imageUrl}
                      alt={product.name}
                      fill
                      sizes="48px"
                      className="object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-muted-foreground">
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                        <circle cx="8.5" cy="8.5" r="1.5" />
                        <polyline points="21 15 16 10 5 21" />
                      </svg>
                    </div>
                  )}
                </div>

                {/* Info */}
                <Link
                  href={`/dashboard/products/${product.id}/edit`}
                  className="flex-1 min-w-0"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium truncate">{product.name}</p>
                    {categoryData?.name ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-muted text-muted-foreground border border-border/60 shrink-0">
                        {categoryData.name}
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] text-muted-foreground/60 italic shrink-0">
                        Uncategorized
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    {CURRENCY_SYMBOL}{" "}
                    {Number(
                      product.sale_price ?? product.price
                    ).toLocaleString()}
                    {product.sale_price && (
                      <span className="line-through ml-2 text-muted-foreground/60">
                        {CURRENCY_SYMBOL}{" "}
                        {Number(product.price).toLocaleString()}
                      </span>
                    )}
                  </p>
                </Link>

                {/* Status & Stock */}
                <div className="hidden sm:flex items-center gap-3">
                  <StockToggleButton
                    productId={product.id}
                    quantity={product.stock_quantity}
                    trackingEnabled={product.stock_tracking_enabled}
                  />
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full ${
                      product.status === "published"
                        ? "bg-[#e9e9e0] text-black font-semibold"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {product.status === "published" ? "Published" : "Draft"}
                  </span>
                </div>

                {/* Actions */}
                <ProductActions
                  productId={product.id}
                  productName={product.name}
                  status={product.status}
                  stockQuantity={product.stock_quantity}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* Server-side Pagination controls */}
      <Pagination
        currentPage={page}
        pageSize={PAGE_SIZE}
        totalItems={totalCount}
      />
    </div>
  );
}

