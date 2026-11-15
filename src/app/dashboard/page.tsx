import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { LOW_STOCK_THRESHOLD, CURRENCY_SYMBOL } from "@/lib/constants";
import Link from "next/link";
import { StockBadge } from "@/components/stock-badge";
import { redirect } from "next/navigation";
import { DashboardLiveButton } from "@/components/dashboard/DashboardLiveButton";
import { HoverLottieIcon } from "@/components/common/HoverLottieIcon";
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
  Download,
  Laptop,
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
      title: "Launch and verify live storefront worldwide",
      desc: "Connect your custom domain or publish on free .zainaxes.com to go live worldwide.",
      href: "/dashboard/settings/domains",
      completed: Boolean(tc.is_published),
      icon: Globe,
      external: false,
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
    <div className="space-y-8 text-[#000000]">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-black/10">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.02em] leading-[1.15] text-[#000000]">
            {ctx.storeName}
          </h1>
          <p className="text-xs text-[#3d3745] mt-1 font-mono tabular-nums">
            Store overview · {storeCurrency}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {ctx.storeSlug && (
            <DashboardLiveButton
              storeSlug={ctx.storeSlug}
              isPublished={Boolean(tc.is_published)}
              liveUrl={
                tc.custom_domain
                  ? `https://${tc.custom_domain}`
                  : tc.subdomain
                  ? `https://${tc.subdomain}`
                  : `https://${ctx.storeSlug}.zainaxes.com`
              }
            />
          )}
          <Link
            href="/dashboard/products/new"
            className="inline-flex items-center gap-1.5 h-9 rounded-lg bg-[#1e3f20] hover:bg-[#142c16] px-4 text-xs font-medium text-[#e1dde7] transition-colors"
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
            className="rounded-xl border border-black/10 bg-[#bbb4c4] hover:bg-[#c8c2cf]/35 p-4 transition-colors"
          >
            <div className="text-xs text-[#3d3745]">{s.label}</div>
            <div
              className={`text-2xl font-medium mt-2 font-mono tabular-nums ${
                s.warn ? "text-[#b91c1c]" : "text-[#000000]"
              }`}
            >
              {s.value}
            </div>
          </Link>
        ))}
      </div>

      {/* Axes Agent Operations Bar */}
      <div className="rounded-xl border border-[#87a987] bg-[#c1d3c1] p-5 text-[#000000]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#1e3f20] border border-[#1e3f20] flex items-center justify-center text-[#e1dde7] shrink-0 p-1">
              <HoverLottieIcon
                animationPath="/animations/agent-bot.json"
                size={32}
                loopOnHover
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-medium text-[#000000]">
                  Axes Agent
                </h2>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[#1e3f20] font-mono font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1e3f20]" />
                  Ready
                </span>
              </div>
              <p className="text-xs text-[#1f1c24] mt-1">
                Install Axes Agent Companion for AI-powered autonomous management and development of your store.
              </p>
            </div>
          </div>
          <div className="flex items-center flex-wrap gap-2 shrink-0">
            <a
              href="/axes-agent-companion.zip"
              download="axes-agent-companion.zip"
              title="Download & install visual GUI companion application"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#1e3f20] hover:bg-[#142c16] text-xs font-medium text-[#e1dde7] transition-colors shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install Axes Agent</span>
            </a>
            <Link
              href="/dashboard/settings/devices"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#d6d1dc] hover:bg-[#e1dde7] border border-black/15 text-xs font-medium text-[#000000] transition-colors"
            >
              <Laptop className="w-3.5 h-3.5" />
              <span>Pair Device</span>
            </Link>
            <Link
              href="/dashboard/axes-agent/settings"
              className="inline-flex items-center h-8 px-3 rounded-lg bg-[#d6d1dc] hover:bg-[#e1dde7] border border-black/15 text-xs font-medium text-[#000000] transition-colors"
            >
              Settings
            </Link>
          </div>
        </div>
      </div>

      {/* Setup Guide Checklist */}
      <div className="rounded-xl border border-black/10 bg-[#d6d1dc] overflow-hidden">
        <div className="p-5 border-b border-black/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-medium text-[#000000]">Store setup guide</h2>
              <span className="text-xs font-mono text-[#1e3f20] bg-[#c1d3c1] border border-[#87a987] px-2 py-0.5 rounded-md tabular-nums">
                {completedCount} / {setupTasks.length}
              </span>
            </div>
              <p className="text-xs text-[#3d3745] mt-1">
              Recommended configuration steps for {ctx.storeName}
            </p>
          </div>

          <div className="w-full sm:w-48 bg-[#bbb4c4] rounded-full h-1.5 overflow-hidden border border-black/10">
            <div
              className="bg-[#1e3f20] h-full transition-[width] duration-300"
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
                className="px-5 py-3.5 flex items-center justify-between hover:bg-[#bbb4c4] transition-colors gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="shrink-0">
                    {task.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-[#1e3f20] stroke-[1.5]" />
                    ) : (
                      <Circle className="w-4 h-4 text-[#3d3745] stroke-[1.5]" />
                    )}
                  </div>
                  <div className="w-8 h-8 rounded-lg bg-[#bbb4c4] border border-black/10 text-[#1f1c24] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 stroke-[1.5]" />
                  </div>
                  <div className="min-w-0">
                    <h3
                      className={`text-sm font-medium truncate ${
                        task.completed ? "text-[#3d3745] line-through" : "text-[#000000]"
                      }`}
                    >
                      {task.title}
                    </h3>
                    <p className="text-xs text-[#3d3745] truncate mt-0.5">{task.desc}</p>
                  </div>
                </div>

                <div className="shrink-0">
                  {task.external ? (
                    <a
                      href={task.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-8 px-3 border border-black/15 bg-[#d6d1dc] hover:bg-[#bbb4c4] rounded-lg text-xs font-medium text-[#000000] transition-colors inline-flex items-center gap-1.5"
                    >
                      <span>View</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#3d3745] stroke-[1.5]" />
                    </a>
                  ) : (
                    <Link
                      href={task.href}
                      className="h-8 px-3 border border-black/15 bg-[#d6d1dc] hover:bg-[#bbb4c4] rounded-lg text-xs font-medium text-[#000000] transition-colors inline-flex items-center gap-1.5"
                    >
                      <span>Configure</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#3d3745] stroke-[1.5]" />
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recently Added Products */}
      <div className="rounded-xl border border-black/10 bg-[#d6d1dc] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-black/10 flex items-center justify-between">
          <h2 className="text-sm font-medium text-[#000000]">Recently added products</h2>
          <Link
            href="/dashboard/products"
            className="text-xs font-medium text-[#1e3f20] hover:underline"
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
                className="px-5 py-3 flex items-center justify-between hover:bg-[#bbb4c4] text-xs transition-colors"
              >
                <div>
                  <div className="text-sm font-medium text-[#000000]">{p.name}</div>
                  <div className="text-[#3d3745] font-mono tabular-nums mt-0.5">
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
          <div className="p-8 text-center text-xs text-[#3d3745]">
            No products created yet.
          </div>
        )}
      </div>
    </div>
  );
}
