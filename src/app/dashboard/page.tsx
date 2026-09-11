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
