import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { LOW_STOCK_THRESHOLD, CURRENCY_SYMBOL } from "@/lib/constants";
import Link from "next/link";
import { StockBadge } from "@/components/stock-badge";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default async function DashboardPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  // Super Admin lands directly on Master Control Panel unless managing a store
  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  const client = await getScopedClient(ctx.isSuperAdmin);

  // Fetch stats for active store
  const [productsRes, categoriesRes] = await Promise.all([
    client
      .from("products")
      .select("id, stock_quantity, stock_tracking_enabled", { count: "exact" })
      .eq("store_id", ctx.storeId),
    client
      .from("categories")
      .select("id", { count: "exact" })
      .eq("store_id", ctx.storeId),
  ]);

  const totalProducts = productsRes.count ?? 0;
  const totalCategories = categoriesRes.count ?? 0;

  const products = productsRes.data ?? [];
  const outOfStockCount = products.filter(
    (p) => p.stock_tracking_enabled && p.stock_quantity === 0
  ).length;
  const lowStockCount = products.filter(
    (p) =>
      p.stock_tracking_enabled &&
      p.stock_quantity > 0 &&
      p.stock_quantity <= LOW_STOCK_THRESHOLD
  ).length;

  // Recent products
  const { data: recentProducts } = await client
    .from("products")
    .select("id, name, price, sale_price, stock_quantity, stock_tracking_enabled, status, created_at")
    .eq("store_id", ctx.storeId)
    .order("created_at", { ascending: false })
    .limit(5);

  const stats = [
    { label: "Products", value: totalProducts },
    { label: "Categories", value: totalCategories },
    { label: "Low stock", value: lowStockCount, warn: lowStockCount > 0 },
    { label: "Out of stock", value: outOfStockCount, warn: outOfStockCount > 0 },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold">{getGreeting()}</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Store: <strong className="text-foreground">{ctx.storeName}</strong>
          </p>
        </div>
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

      {/* Shopify-Style Setup Guide */}
      <div className="mb-8 rounded-2xl border border-neutral-200/90 bg-[#fafaf7] p-5 sm:p-6 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-4 border-b border-neutral-200/80">
          <div>
            <h2 className="text-base font-bold text-neutral-900 tracking-tight">
              Let&apos;s set up {ctx.storeName}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Complete these core steps to get your store live and ready for customer orders.
            </p>
          </div>
          {ctx.storeSlug && (
            <a
              href={`/s/${ctx.storeSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 text-white text-xs font-semibold hover:bg-neutral-800 transition-colors shadow-xs"
            >
              <span>View live store</span>
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="7" y1="17" x2="17" y2="7" />
                <polyline points="7 7 17 7 17 17" />
              </svg>
            </a>
          )}
        </div>

        {/* 4 Interactive Setup Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* Card 1: Add First Product */}
          <Link
            href="/dashboard/products/new"
            className="group relative rounded-xl border border-neutral-200 bg-white p-4 hover:border-neutral-400 hover:shadow-xs transition-all flex flex-col justify-between"
          >
            <div>
              <div className="w-9 h-9 rounded-lg bg-neutral-100 flex items-center justify-center text-neutral-800 mb-3 group-hover:bg-neutral-900 group-hover:text-white transition-colors">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
              </div>
              <h3 className="text-xs font-bold text-neutral-900 mb-1">Add your products</h3>
              <p className="text-[11px] text-neutral-500 leading-relaxed">
                Add titles, photos, PKR pricing, and inventory to start selling.
              </p>
            </div>
            <div className="mt-4 pt-2 border-t border-neutral-100 flex items-center justify-between text-[11px] font-semibold text-neutral-800 group-hover:text-neutral-950">
              <span>{totalProducts > 0 ? `${totalProducts} products added` : "Add product"}</span>
              <span>→</span>
            </div>
          </Link>

          {/* Card 2: Choose Store Design */}
          <Link
            href="/dashboard/theme"
            className="group relative rounded-xl border border-neutral-200 bg-white p-4 hover:border-neutral-400 hover:shadow-xs transition-all flex flex-col justify-between"
          >
            <div>
              <div className="w-9 h-9 rounded-lg bg-neutral-100 flex items-center justify-center text-neutral-800 mb-3 group-hover:bg-neutral-900 group-hover:text-white transition-colors">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <line x1="3" y1="9" x2="21" y2="9" />
                  <line x1="9" y1="21" x2="9" y2="9" />
                </svg>
              </div>
              <h3 className="text-xs font-bold text-neutral-900 mb-1">Choose store design</h3>
              <p className="text-[11px] text-neutral-500 leading-relaxed">
                Select your theme layout, colors, and promotional banners.
              </p>
            </div>
            <div className="mt-4 pt-2 border-t border-neutral-100 flex items-center justify-between text-[11px] font-semibold text-neutral-800 group-hover:text-neutral-950">
              <span>Customize design</span>
              <span>→</span>
            </div>
          </Link>

          {/* Card 3: COD & Courier Dispatch */}
          <Link
            href="/dashboard/settings"
            className="group relative rounded-xl border border-neutral-200 bg-white p-4 hover:border-neutral-400 hover:shadow-xs transition-all flex flex-col justify-between"
          >
            <div>
              <div className="w-9 h-9 rounded-lg bg-neutral-100 flex items-center justify-center text-neutral-800 mb-3 group-hover:bg-neutral-900 group-hover:text-white transition-colors">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="1" y="3" width="15" height="13" />
                  <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
                  <circle cx="5.5" cy="18.5" r="2.5" />
                  <circle cx="18.5" cy="18.5" r="2.5" />
                </svg>
              </div>
              <h3 className="text-xs font-bold text-neutral-900 mb-1">Set up delivery &amp; COD</h3>
              <p className="text-[11px] text-neutral-500 leading-relaxed">
                Connect Trax, Leopards, or PostEx for one-click consignment slips.
              </p>
            </div>
            <div className="mt-4 pt-2 border-t border-neutral-100 flex items-center justify-between text-[11px] font-semibold text-neutral-800 group-hover:text-neutral-950">
              <span>Configure shipping</span>
              <span>→</span>
            </div>
          </Link>

          {/* Card 4: Store URL & WhatsApp Share */}
          <div className="relative rounded-xl border border-neutral-200 bg-white p-4 flex flex-col justify-between">
            <div>
              <div className="w-9 h-9 rounded-lg bg-neutral-100 flex items-center justify-center text-neutral-800 mb-3">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                </svg>
              </div>
              <h3 className="text-xs font-bold text-neutral-900 mb-1">Your store address</h3>
              <p className="text-[11px] text-neutral-500 leading-relaxed truncate font-mono bg-neutral-50 p-1 rounded border border-neutral-150">
                /s/{ctx.storeSlug}
              </p>
            </div>
            <div className="mt-4 pt-2 border-t border-neutral-100 flex items-center justify-between">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`Check out our new online store: https://zedwix-engine.vercel.app/s/${ctx.storeSlug}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1"
              >
                Share on WhatsApp ↗
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 mb-8">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-lg border border-border p-4"
          >
            <p className="text-sm text-muted-foreground">{stat.label}</p>
            <p
              className={`text-2xl font-semibold mt-1 ${
                stat.warn ? "text-warning" : ""
              }`}
            >
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Recent products */}
      <div>
        <h2 className="text-base font-medium mb-4">Recent products</h2>
        {!recentProducts || recentProducts.length === 0 ? (
          <div className="rounded-lg border border-border p-8 text-center">
            <p className="text-muted-foreground mb-4">
              No products yet. Add your first product to start managing this shop.
            </p>
            <Link
              href="/dashboard/products/new"
              className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Add product
            </Link>
          </div>
        ) : (
          <div className="rounded-lg border border-border divide-y divide-border">
            {recentProducts.map((product) => (
              <Link
                key={product.id}
                href={`/dashboard/products/${product.id}/edit`}
                className="flex items-center justify-between px-4 py-3 hover:bg-accent/50 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{product.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {CURRENCY_SYMBOL}{" "}
                    {Number(product.sale_price ?? product.price).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-3 ml-4">
                  <StockBadge
                    quantity={product.stock_quantity}
                    trackingEnabled={product.stock_tracking_enabled}
                  />
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full ${
                      product.status === "published"
                        ? "bg-green-50 text-green-700"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {product.status === "published" ? "Published" : "Draft"}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
