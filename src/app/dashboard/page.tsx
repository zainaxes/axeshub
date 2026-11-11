import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { LOW_STOCK_THRESHOLD, CURRENCY_SYMBOL } from "@/lib/constants";
import Link from "next/link";
import { StockBadge } from "@/components/stock-badge";
import { redirect } from "next/navigation";
import {
  Terminal,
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
  ExternalLink,
} from "lucide-react";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Operational overview, sales channels, and store metrics.",
};

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  const client = await getScopedClient(ctx.isSuperAdmin);

  const [productsRes, categoriesRes, discountsRes, ordersRes, storeRes, posRes] = await Promise.all([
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
    client
      .from("stores")
      .select("currency, theme_config")
      .eq("id", ctx.storeId)
      .maybeSingle(),
    client
      .from("pos_devices")
      .select("id", { count: "exact", head: true })
      .eq("store_id", ctx.storeId),
  ]);

  const totalProducts = productsRes.count ?? 0;
  const totalCategories = categoriesRes.count ?? 0;
  const totalDiscounts = discountsRes.count ?? 0;
  const totalOrders = ordersRes.count ?? 0;
  const tc = (storeRes.data?.theme_config as Record<string, any>) || {};
  const storeCurrency = storeRes.data?.currency || "PKR";
  const themeCustomized = Boolean(
    tc.theme_id || tc.colors || tc.typography || tc.sections?.length || tc.updated_at
  );
  const posConfigured = Boolean((posRes.count ?? 0) > 0 || tc.pos_settings?.enabled);
  const shippingConfigured = Boolean(
    tc.shipping?.deliveryFee !== undefined ||
      tc.shipping?.flatRate !== undefined ||
      tc.courier_settings ||
      tc.checkout_settings?.shippingConfigured
  );
  const paymentConfigured = Boolean(
    tc.payment_settings ||
      tc.checkout_payment?.manualMethods?.length ||
      tc.checkout_payment?.codEnabled !== undefined
  );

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

  const { data: recentProducts } = await client
    .from("products")
    .select("id, name, price, sale_price, stock_quantity, stock_tracking_enabled, status, created_at")
    .eq("store_id", ctx.storeId)
    .order("created_at", { ascending: false })
    .limit(5);

  const setupTasks = [
    {
      title: "Add your first product",
      desc: "Upload photos, set prices, and configure stock levels.",
      href: "/dashboard/products/new",
      completed: totalProducts > 0,
      icon: Package,
    },
    {
      title: "Organize products into collections",
      desc: "Group related inventory for catalog browsing.",
      href: "/dashboard/categories",
      completed: totalCategories > 0,
      icon: Tag,
    },
    {
      title: "Create a promotional discount",
      desc: "Offer amount off products, Buy X Get Y, or free shipping.",
      href: "/dashboard/discounts",
      completed: totalDiscounts > 0,
      icon: Tag,
    },
    {
      title: "Customize your store theme",
      desc: "Configure fonts, sections, and storefront layout.",
      href: "/dashboard/theme",
      completed: themeCustomized,
      icon: Palette,
    },
    {
      title: "Set up Point of Sale (POS)",
      desc: "Pair retail registers and track in-person cash sales.",
      href: "/dashboard/pos",
      completed: posConfigured,
      icon: Store,
    },
    {
      title: "Configure delivery and Cash on Delivery",
      desc: "Connect courier providers and set shipping rates.",
      href: "/dashboard/settings",
      completed: shippingConfigured,
      icon: Truck,
    },
    {
      title: "Set up payment methods",
      desc: "Enable Cash on Delivery and online payment gateways.",
      href: "/dashboard/settings/payments",
      completed: paymentConfigured,
      icon: CreditCard,
    },
    {
      title: "Launch and verify live storefront",
      desc: "Place a test order to verify checkout and dispatch.",
      href: ctx.storeSlug ? `/s/${ctx.storeSlug}` : "/dashboard",
      completed: totalOrders > 0,
      icon: Globe,
      external: true,
    },
  ];

  const completedCount = setupTasks.filter((t) => t.completed).length;

  const stats = [
    { label: "Products", value: totalProducts, href: "/dashboard/products", warn: false },
    { label: "Collections", value: totalCategories, href: "/dashboard/categories", warn: false },
    { label: "Active discounts", value: totalDiscounts, href: "/dashboard/discounts", warn: false },
    { label: "Low stock", value: lowStockCount, warn: lowStockCount > 0, href: "/dashboard/products" },
    { label: "Out of stock", value: outOfStockCount, warn: outOfStockCount > 0, href: "/dashboard/products" },
  ];

  return (
    <div className="space-y-8 text-[#101214]">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-black/10">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.02em] leading-[1.15] text-[#101214]">
            {ctx.storeName}
          </h1>
          <p className="text-xs text-[#65626a] mt-1 font-mono tabular-nums">
            Store overview · {storeCurrency}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {ctx.storeSlug && (
            <a
              href={`/s/${ctx.storeSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#ffffff] border border-black/15 hover:bg-[#f3f3f3] text-xs font-medium text-[#101214] transition-colors"
            >
              <span>View live store</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#65626a] stroke-[1.5]" />
            </a>
          )}
          <Link
            href="/dashboard/products/new"
            className="inline-flex items-center gap-1.5 h-9 rounded-lg bg-[#101214] hover:bg-[#000000] px-4 text-xs font-medium text-[#ffffff] transition-colors"
          >
            <span>Add product</span>
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="rounded-xl border border-black/10 bg-[#f3f3f3] hover:bg-[#c8c2cf]/35 p-4 transition-colors"
          >
            <div className="text-xs text-[#65626a]">{s.label}</div>
            <div
              className={`text-2xl font-medium mt-2 font-mono tabular-nums ${
                s.warn ? "text-[#b91c1c]" : "text-[#101214]"
              }`}
            >
              {s.value}
            </div>
          </Link>
        ))}
      </div>

      {/* Axes Agent Operations Bar */}
      <div className="rounded-xl border border-black/15 bg-[#101214] p-5 text-[#ffffff]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#1b1e22] border border-white/10 flex items-center justify-center text-[#ffffff] shrink-0">
              <Terminal className="w-4 h-4 stroke-[1.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-medium text-[#ffffff]">
                  Axes Agent
                </h2>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[#c8c2cf] font-mono">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#006b6b]" />
                  Ready
                </span>
              </div>
              <p className="text-xs text-[#9b989f] mt-1">
                Floating autonomous agent for store operations and builder edits.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/dashboard/axes-agent/settings"
              className="inline-flex items-center h-8 px-3 rounded-lg bg-[#1b1e22] hover:bg-[#23272c] border border-white/15 text-xs font-medium text-[#ffffff] transition-colors"
            >
              Agent settings
            </Link>
            <Link
              href="/dashboard/pos"
              className="inline-flex items-center h-8 px-3 rounded-lg bg-[#c8c2cf] hover:bg-[#d8d3de] text-xs font-medium text-[#101214] transition-colors"
            >
              Open POS
            </Link>
          </div>
        </div>
      </div>

      {/* Setup Guide Checklist */}
      <div className="rounded-xl border border-black/10 bg-[#ffffff] overflow-hidden">
        <div className="p-5 border-b border-black/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-medium text-[#101214]">Store setup guide</h2>
              <span className="text-xs font-mono text-[#006b6b] bg-[#006b6b]/10 border border-[#006b6b]/25 px-2 py-0.5 rounded-md tabular-nums">
                {completedCount} / {setupTasks.length}
              </span>
            </div>
            <p className="text-xs text-[#65626a] mt-1">
              Recommended configuration steps for {ctx.storeName}
            </p>
          </div>

          <div className="w-full sm:w-48 bg-[#f3f3f3] rounded-full h-1.5 overflow-hidden border border-black/10">
            <div
              className="bg-[#006b6b] h-full transition-[width] duration-300"
              style={{ width: `${(completedCount / setupTasks.length) * 100}%` }}
            />
          </div>
        </div>

        <div className="divide-y divide-black/10">
          {setupTasks.map((task) => {
            const Icon = task.icon;
            return (
              <div
                key={task.title}
                className="px-5 py-3.5 flex items-center justify-between hover:bg-[#f3f3f3] transition-colors gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="shrink-0">
                    {task.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-[#006b6b] stroke-[1.5]" />
                    ) : (
                      <Circle className="w-4 h-4 text-[#9b989f] stroke-[1.5]" />
                    )}
                  </div>
                  <div className="w-8 h-8 rounded-lg bg-[#f3f3f3] border border-black/10 text-[#4e4b52] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 stroke-[1.5]" />
                  </div>
                  <div className="min-w-0">
                    <h3
                      className={`text-sm font-medium truncate ${
                        task.completed ? "text-[#9b989f] line-through" : "text-[#101214]"
                      }`}
                    >
                      {task.title}
                    </h3>
                    <p className="text-xs text-[#65626a] truncate mt-0.5">{task.desc}</p>
                  </div>
                </div>

                <div className="shrink-0">
                  {task.external ? (
                    <a
                      href={task.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-8 px-3 border border-black/15 bg-[#ffffff] hover:bg-[#f3f3f3] rounded-lg text-xs font-medium text-[#101214] transition-colors inline-flex items-center gap-1.5"
                    >
                      <span>View</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#65626a] stroke-[1.5]" />
                    </a>
                  ) : (
                    <Link
                      href={task.href}
                      className="h-8 px-3 border border-black/15 bg-[#ffffff] hover:bg-[#f3f3f3] rounded-lg text-xs font-medium text-[#101214] transition-colors inline-flex items-center gap-1.5"
                    >
                      <span>Configure</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#65626a] stroke-[1.5]" />
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recently Added Products */}
      <div className="rounded-xl border border-black/10 bg-[#ffffff] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-black/10 flex items-center justify-between">
          <h2 className="text-sm font-medium text-[#101214]">Recently added products</h2>
          <Link
            href="/dashboard/products"
            className="text-xs font-medium text-[#006b6b] hover:underline"
          >
            View all products
          </Link>
        </div>

        {recentProducts && recentProducts.length > 0 ? (
          <div className="divide-y divide-black/10">
            {recentProducts.map((p) => (
              <Link
                key={p.id}
                href={`/dashboard/products/${p.id}/edit`}
                className="px-5 py-3 flex items-center justify-between hover:bg-[#f3f3f3] text-xs transition-colors"
              >
                <div>
                  <div className="text-sm font-medium text-[#101214]">{p.name}</div>
                  <div className="text-[#65626a] font-mono tabular-nums mt-0.5">
                    {new Date(p.created_at).toLocaleDateString()} · {CURRENCY_SYMBOL}{" "}
                    {Number(p.price).toLocaleString()}
                  </div>
                </div>
                <StockBadge
                  quantity={p.stock_quantity}
                  trackingEnabled={p.stock_tracking_enabled}
                />
              </Link>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-[#65626a]">
            No products created yet.
          </div>
        )}
      </div>
    </div>
  );
}
