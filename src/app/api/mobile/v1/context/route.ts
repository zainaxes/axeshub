import { NextResponse } from "next/server";
import { resolveMobileStoreContext } from "@/lib/mobile/auth";
import { LOW_STOCK_THRESHOLD } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized or no store linked" }, { status: 401 });
    }

    const { client, storeId } = ctx;
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [storeRes, productsRes, categoriesRes, discountsRes, ordersRes, customersRes] =
      await Promise.all([
        client
          .from("stores")
          .select("id, name, slug, currency, whatsapp_number, contact_number, theme_config, plan_tier")
          .eq("id", storeId)
          .maybeSingle(),
        client
          .from("products")
          .select("id, name, price, sale_price, stock_quantity, stock_tracking_enabled, status, created_at")
          .eq("store_id", storeId)
          .order("created_at", { ascending: false }),
        client.from("categories").select("id", { count: "exact", head: true }).eq("store_id", storeId),
        client.from("discounts").select("id", { count: "exact", head: true }).eq("store_id", storeId),
        client
          .from("orders")
          .select("id, order_number, order_code, customer_name, total_price, fulfillment_status, payment_status, created_at")
          .eq("store_id", storeId)
          .order("created_at", { ascending: false })
          .limit(100),
        client
          .from("customer_profiles")
          .select("id", { count: "exact", head: true })
          .eq("store_id", storeId),
      ]);

    const products = productsRes.data || [];
    const orders = ordersRes.data || [];
    const tc = (storeRes.data?.theme_config as Record<string, any>) || {};

    const todayOrders = orders.filter((o) => new Date(o.created_at) >= todayStart && o.fulfillment_status !== "cancelled");
    const todaySales = todayOrders.reduce((s, o) => s + (Number(o.total_price) || 0), 0);
    const nonCancelledOrders = orders.filter((o) => o.fulfillment_status !== "cancelled");
    const totalRevenue = nonCancelledOrders.reduce((s, o) => s + (Number(o.total_price) || 0), 0);
    const pendingOrdersCount = orders.filter(
      (o) => o.fulfillment_status === "unfulfilled" || o.fulfillment_status === "pending"
    ).length;

    const outOfStockProducts = products.filter((p) => p.stock_tracking_enabled && p.stock_quantity === 0);
    const lowStockProducts = products.filter(
      (p) => p.stock_tracking_enabled && p.stock_quantity > 0 && p.stock_quantity <= LOW_STOCK_THRESHOLD
    );

    const checklist = [
      { key: "product", label: "Add your first product", completed: products.length > 0 },
      { key: "category", label: "Create a collection", completed: (categoriesRes.count || 0) > 0 },
      {
        key: "theme",
        label: "Customize storefront theme",
        completed: Boolean(tc.theme_id || tc.colors || tc.updated_at),
      },
      {
        key: "shipping",
        label: "Configure delivery rates",
        completed: Boolean(tc.shipping?.deliveryFee !== undefined || tc.shipping?.flatRate !== undefined || tc.courier_settings),
      },
      {
        key: "domain",
        label: "Publish store domain",
        completed: Boolean(tc.is_published),
      },
    ];

    return NextResponse.json({
      context: {
        userId: ctx.userId,
        userEmail: ctx.userEmail,
        role: ctx.role,
        isSuperAdmin: ctx.isSuperAdmin,
        storeId: ctx.storeId,
        storeName: storeRes.data?.name || ctx.storeName,
        storeSlug: storeRes.data?.slug || ctx.storeSlug,
        currency: storeRes.data?.currency || ctx.currency || "PKR",
        planTier: storeRes.data?.plan_tier || tc.plan_tier || "basic",
        isPublished: Boolean(tc.is_published),
        liveUrl: tc.custom_domain
          ? `https://${tc.custom_domain}`
          : `https://${ctx.storeSlug}.${process.env.NEXT_PUBLIC_STORE_BASE_DOMAIN || "zainaxes.com"}`,
        availableStores: ctx.availableStores,
      },
      metrics: {
        todaySales,
        todayOrdersCount: todayOrders.length,
        totalRevenue,
        totalOrdersCount: nonCancelledOrders.length,
        pendingOrdersCount,
        totalProductsCount: products.length,
        totalCategoriesCount: categoriesRes.count || 0,
        totalDiscountsCount: discountsRes.count || 0,
        totalCustomersCount: customersRes.count || 0,
        outOfStockCount: outOfStockProducts.length,
        lowStockCount: lowStockProducts.length,
      },
      urgentAlerts: [
        ...(pendingOrdersCount > 0
          ? [{ type: "orders", title: `${pendingOrdersCount} order(s) awaiting fulfillment`, route: "/(tabs)/orders" }]
          : []),
        ...(outOfStockProducts.length > 0
          ? [{ type: "stock", title: `${outOfStockProducts.length} product(s) out of stock`, route: "/(tabs)/products" }]
          : []),
        ...(lowStockProducts.length > 0
          ? [{ type: "low_stock", title: `${lowStockProducts.length} product(s) low on stock`, route: "/(tabs)/products" }]
          : []),
      ],
      checklist,
      recentOrders: orders.slice(0, 5),
      recentProducts: products.slice(0, 5),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load mobile context" }, { status: 500 });
  }
}
