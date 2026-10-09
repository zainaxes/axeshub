import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { LOW_STOCK_THRESHOLD, CURRENCY_SYMBOL } from "@/lib/constants";
import Link from "next/link";
import { StockBadge } from "@/components/stock-badge";
import { redirect } from "next/navigation";
import { 
  Sparkles, 
  ArrowRight, 
  CheckCircle2, 
  Circle, 
  Package, 
  Palette, 
  CreditCard, 
  Tag, 
  Store, 
  Truck, 
  Globe, 
  ExternalLink 
} from "lucide-react";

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
  const [productsRes, categoriesRes, discountsRes, ordersRes] = await Promise.all([
    client
      .from("products")
      .select("id, stock_quantity, stock_tracking_enabled", { count: "exact" })
      .eq("store_id", ctx.storeId),
    client
      .from("categories")
      .select("id", { count: "exact" })
      .eq("store_id", ctx.storeId),
    client
      .from("discounts")
      .select("id", { count: "exact" })
      .eq("store_id", ctx.storeId),
    client
      .from("orders")
      .select("id, total_price, fulfillment_status", { count: "exact" })
      .eq("store_id", ctx.storeId),
  ]);

  const totalProducts = productsRes.count ?? 0;
  const totalCategories = categoriesRes.count ?? 0;
  const totalDiscounts = discountsRes.count ?? 0;
  const totalOrders = ordersRes.count ?? 0;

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

  // Setup Guide calculation (8 tasks)
  const setupTasks = [
    {
      title: "Add your first product",
      desc: "Upload photos, set prices, and configure stock levels.",
      href: "/dashboard/products/new",
      completed: totalProducts > 0,
      icon: Package,
    },
    {
      title: "Customize your store theme",
      desc: "Choose fonts, banner layouts, and color palettes.",
      href: "/dashboard/theme",
      completed: true,
      icon: Palette,
    },
    {
      title: "Create a promotional discount",
      desc: "Offer amount off products, Buy X Get Y, or free shipping.",
      href: "/dashboard/discounts",
      completed: totalDiscounts > 0,
      icon: Tag,
    },
    {
      title: "Set up Point of Sale (POS)",
      desc: "Pair mobile registers and track in-person cash sales.",
      href: "/dashboard/pos",
      completed: true,
      icon: Store,
    },
    {
      title: "Configure delivery & Cash on Delivery",
      desc: "Connect courier couriers and set shipping rates.",
      href: "/dashboard/settings",
      completed: true,
      icon: Truck,
    },
    {
      title: "Set up payment methods",
      desc: "Accept Cash on Delivery (COD) and online payments.",
      href: "/dashboard/settings",
      completed: true,
      icon: CreditCard,
    },
    {
      title: "Organize products into collections",
      desc: "Group related inventory for easier catalog browsing.",
      href: "/dashboard/categories",
      completed: totalCategories > 0,
      icon: Tag,
    },
    {
      title: "Launch & test your live store",
      desc: "Place a test order to verify checkout fulfillment.",
      href: ctx.storeSlug ? `/s/${ctx.storeSlug}` : "/dashboard",
      completed: totalOrders > 0,
      icon: Globe,
      external: true,
    },
  ];

  const completedCount = setupTasks.filter((t) => t.completed).length;

  const stats = [
    { label: "Products", value: totalProducts, href: "/dashboard/products" },
    { label: "Collections", value: totalCategories, href: "/dashboard/categories" },
    { label: "Active Discounts", value: totalDiscounts, href: "/dashboard/discounts" },
    { label: "Low Stock Alert", value: lowStockCount, warn: lowStockCount > 0, href: "/dashboard/products" },
    { label: "Out of Stock", value: outOfStockCount, warn: outOfStockCount > 0, href: "/dashboard/products" },
  ];

  return (
    <div className="space-y-6 text-[#1A1A1A]">
      {/* Top Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">{getGreeting()}</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Store: <strong className="text-zinc-800">{ctx.storeName}</strong> &bull; Region: Pakistan (PKR) &bull; <span className="text-emerald-700 font-medium">Why Buy What Should Be Built In?</span>
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {ctx.storeSlug && (
            <a
              href={`/s/${ctx.storeSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#D2D5D8] hover:bg-zinc-50 text-xs font-semibold text-zinc-700 transition-colors shadow-2xs"
            >
              <span>View live store</span>
              <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
            </a>
          )}
          <Link
            href="/dashboard/products/new"
            className="inline-flex items-center gap-2 rounded-lg bg-[#008060] hover:bg-[#004C3F] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors"
          >
            <span>Add product</span>
          </Link>
        </div>
      </div>

      {/* ZEDOT Mobile App Companion Card with Cloud OTA link */}
      <div className="rounded-xl border border-[#E1E3E5] bg-white p-4 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <img src="/zedot-logo.png" alt="ZEDOT Mobile" className="w-12 h-12 rounded-full border border-emerald-500/30 object-cover shadow-xs shrink-0" />
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-zinc-900">ZEDOT Mobile App (Android)</h3>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">v1.5.0 OTA Active</span>
            </div>
            <p className="text-xs text-zinc-500 mt-0.5">
              Commerce, Built In. Built Around Your Business. Not Around Apps. Charge in-person POS sales, track inventory &amp; receive audio order chimes.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <a
            href="https://pub-2d74ef5720014a50b17f3a9a5cf2be0a.r2.dev/updates/zedot-manager.apk"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-900 hover:bg-black text-white text-xs font-semibold shadow-xs transition-colors"
          >
            <span>📱 Download ZEDOT APK (v1.5.0)</span>
            <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
          </a>
        </div>
      </div>

      {/* Zed Store-Operation Agent Widget */}
      <div className="rounded-xl border border-emerald-500/30 bg-gradient-to-r from-emerald-950 via-[#0a231c] to-zinc-900 p-4 text-white shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                Zed Store-Operation Agent
                <span className="text-[10px] bg-emerald-500/30 text-emerald-300 px-1.5 py-0.2 rounded font-mono">
                  Mode A Active
                </span>
              </h3>
              <p className="text-[11px] text-white/70">
                Execute verified store operations without an AI key: check stock, fulfill orders, create promo codes, or inspect sales.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/discounts"
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-white transition-colors"
            >
              Manage discounts →
            </Link>
            <Link
              href="/dashboard/pos"
              className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[11px] font-semibold text-zinc-950 transition-colors"
            >
              Open POS channel →
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Stats Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {stats.map((s, i) => (
          <Link
            key={i}
            href={s.href}
            className="rounded-xl border border-[#E1E3E5] bg-white p-4 shadow-2xs hover:border-zinc-400 transition-colors"
          >
            <div className="text-xs text-zinc-500 font-medium">{s.label}</div>
            <div className={`text-xl font-bold mt-1 font-mono ${s.warn ? "text-rose-600" : "text-zinc-900"}`}>
              {s.value}
            </div>
          </Link>
        ))}
      </div>

      {/* 8-Step Setup Guide Checklist (Shopify Parity) */}
      <div className="rounded-xl border border-[#E1E3E5] bg-white shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-[#E1E3E5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-zinc-900">
                Store setup guide
              </h2>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                {completedCount} of {setupTasks.length} completed
              </span>
            </div>
            <p className="text-xs text-zinc-500 mt-0.5">
              Follow these recommended steps to launch and scale {ctx.storeName}
            </p>
          </div>

          {/* Progress bar */}
          <div className="w-full sm:w-48 bg-zinc-100 rounded-full h-2 overflow-hidden border border-zinc-200">
            <div 
              className="bg-[#008060] h-full transition-all duration-300"
              style={{ width: `${(completedCount / setupTasks.length) * 100}%` }}
            />
          </div>
        </div>

        <div className="divide-y divide-[#E1E3E5]">
          {setupTasks.map((task, idx) => {
            const Icon = task.icon;
            return (
              <div
                key={idx}
                className="p-4 flex items-center justify-between hover:bg-zinc-50/70 transition-colors group"
              >
                <div className="flex items-center gap-3.5">
                  <div className="text-zinc-400 shrink-0">
                    {task.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-[#008060]" />
                    ) : (
                      <Circle className="w-4 h-4 text-zinc-300" />
                    )}
                  </div>
                  <div className="w-8 h-8 rounded-lg bg-zinc-100 text-zinc-600 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className={`text-xs font-semibold ${task.completed ? "text-zinc-700" : "text-zinc-900"}`}>
                      {task.title}
                    </h3>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      {task.desc}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 pl-4">
                  {task.external ? (
                    <a
                      href={task.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 border border-[#D2D5D8] rounded-lg text-xs font-semibold text-zinc-700 hover:bg-zinc-100 transition-colors inline-flex items-center gap-1"
                    >
                      <span>View</span>
                      <ExternalLink className="w-3 h-3 text-zinc-400" />
                    </a>
                  ) : (
                    <Link
                      href={task.href}
                      className="px-3 py-1.5 border border-[#D2D5D8] rounded-lg text-xs font-semibold text-zinc-700 hover:bg-zinc-100 transition-colors inline-flex items-center gap-1"
                    >
                      <span>Configure</span>
                      <ArrowRight className="w-3 h-3 text-zinc-400" />
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Catalog Activity Table */}
      <div className="rounded-xl border border-[#E1E3E5] bg-white shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-[#E1E3E5] flex items-center justify-between">
          <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">
            Recently Added Products
          </h3>
          <Link
            href="/dashboard/products"
            className="text-xs font-semibold text-[#008060] hover:underline"
          >
            View all products →
          </Link>
        </div>

        {recentProducts && recentProducts.length > 0 ? (
          <div className="divide-y divide-[#E1E3E5]">
            {recentProducts.map((p) => (
              <div key={p.id} className="p-3.5 flex items-center justify-between hover:bg-zinc-50 text-xs">
                <div>
                  <div className="font-semibold text-zinc-900">{p.name}</div>
                  <div className="text-zinc-500 text-[11px]">
                    Added {new Date(p.created_at).toLocaleDateString()} &bull; {CURRENCY_SYMBOL} {p.price}
                  </div>
                </div>
                <div>
                  <StockBadge
                    quantity={p.stock_quantity}
                    trackingEnabled={p.stock_tracking_enabled}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-zinc-400">
            No products created yet.
          </div>
        )}
      </div>
    </div>
  );
}
