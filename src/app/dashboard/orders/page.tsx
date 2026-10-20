import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { enforcePermission } from "@/lib/settings/rbac";
import { CURRENCY_SYMBOL } from "@/lib/constants";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Order } from "@/lib/types";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Orders",
  description: "Manage and fulfill store orders, deliveries, and payment settlements.",
};

export const dynamic = "force-dynamic";

interface SearchParams {
  q?: string;
  status?: string;
  page?: string;
}

const PAGE_SIZE = 25;

export default async function OrdersPage(props: {
  searchParams: Promise<SearchParams>;
}) {
  const searchParams = await props.searchParams;
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  const storeId = ctx.storeId;

  // Stage D: Enforce permission for reading PII (viewing orders)
  await enforcePermission(storeId, ctx.userId, "orders.manage_all_locations");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Status counts
  const [
    { count: totalCount },
    { count: unfulfilledCount },
    { count: shippedCount },
    { count: deliveredCount },
    { count: abandonedCount },
  ] = await Promise.all([
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("store_id", storeId),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("store_id", storeId).eq("fulfillment_status", "unfulfilled"),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("store_id", storeId).eq("fulfillment_status", "shipped"),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("store_id", storeId).eq("fulfillment_status", "delivered"),
    supabase.from("abandoned_checkouts").select("id", { count: "exact", head: true }).eq("store_id", storeId).eq("recovered", false),
  ]);

  // Query construction
  const page = Math.min(Math.max(1, parseInt(searchParams.page || "1", 10) || 1), 1000);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let query = supabase
    .from("orders")
    .select(
      "id, order_number, order_code, created_at, customer_name, customer_phone, city, total_price, discount_amount, fulfillment_status, payment_status, courier_name, order_items(id, product_name, quantity, price, image_url)",
      { count: "exact" }
    )
    .eq("store_id", storeId)
    .order("created_at", { ascending: false });

  if (searchParams.status && searchParams.status !== "all") {
    query = query.eq("fulfillment_status", searchParams.status);
  }

  if (searchParams.q) {
    const rawQ = searchParams.q.trim().slice(0, 100);
    // Sanitize PostgREST special syntax characters to avoid filter errors
    const q = rawQ.replace(/[,()]/g, " ").trim();
    if (q) {
      const digitsOnly = q.replace("#", "").trim();
      const isPureNum = /^\d+$/.test(digitsOnly);
      if (isPureNum) {
        const cleanNum = parseInt(digitsOnly, 10);
        query = query.or(`order_number.eq.${cleanNum},customer_name.ilike.%${q}%,customer_phone.ilike.%${q}%`);
      } else {
        query = query.or(`customer_name.ilike.%${q}%,customer_phone.ilike.%${q}%,city.ilike.%${q}%`);
      }
    }
  }

  query = query.range(from, to);

  const { data: orders, count: filteredCount } = await query;
  const orderList: (Order & { order_items: any[] })[] = (orders as any) || [];

  function formatDate(iso: string) {
    const d = new Date(iso);
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Customer Orders</h1>
          <p className="text-sm text-muted-foreground">
            Manage incoming orders, dispatch couriers, and track client fulfillment.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/orders/abandoned"
            className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <polyline points="16 11 18 13 22 9" />
            </svg>
            <span>Abandoned Leads ({abandonedCount ?? 0})</span>
          </Link>
        </div>
      </div>

      {/* Summary KPI Cards with Clean SVG Icons */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-500">Needs Packing</div>
            <div className="text-2xl font-bold text-foreground mt-1">{unfulfilledCount ?? 0}</div>
            <div className="text-xs text-muted-foreground mt-0.5">Orders ready to dispatch</div>
          </div>
          <div className="h-10 w-10 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-500">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
              <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
              <line x1="12" y1="22.08" x2="12" y2="12" />
            </svg>
          </div>
        </div>

        <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-blue-500">In Transit</div>
            <div className="text-2xl font-bold text-foreground mt-1">{shippedCount ?? 0}</div>
            <div className="text-xs text-muted-foreground mt-0.5">Dispatched with courier</div>
          </div>
          <div className="h-10 w-10 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-500">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="1" y="3" width="15" height="13" />
              <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
              <circle cx="5.5" cy="18.5" r="2.5" />
              <circle cx="18.5" cy="18.5" r="2.5" />
            </svg>
          </div>
        </div>

        <div className="rounded-xl border border-[#e9e9e0] bg-[#e9e9e0]/20 p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-black">Delivered & Paid</div>
            <div className="text-2xl font-bold text-foreground mt-1">{deliveredCount ?? 0}</div>
            <div className="text-xs text-muted-foreground mt-0.5">Completed orders</div>
          </div>
          <div className="h-10 w-10 rounded-lg bg-[#e9e9e0] flex items-center justify-center text-black">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none">
          {[
            { label: "All Orders", value: "all", count: totalCount },
            { label: "Needs Packing", value: "unfulfilled", count: unfulfilledCount },
            { label: "In Transit", value: "shipped", count: shippedCount },
            { label: "Delivered", value: "delivered", count: deliveredCount },
            { label: "Cancelled", value: "cancelled" },
          ].map((tab) => {
            const currentStatus = searchParams.status || "all";
            const isActive = currentStatus === tab.value;
            return (
              <Link
                key={tab.value}
                href={`/dashboard/orders?${new URLSearchParams({
                  ...(searchParams.q ? { q: searchParams.q } : {}),
                  ...(tab.value !== "all" ? { status: tab.value } : {}),
                }).toString()}`}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  isActive
                    ? "bg-foreground text-background"
                    : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                }`}
              >
                {tab.label}
                {tab.count !== undefined && (
                  <span className={`ml-1.5 px-1.5 py-0.2 rounded-full text-[10px] ${isActive ? "bg-background/20 text-background" : "bg-background text-muted-foreground"}`}>
                    {tab.count ?? 0}
                  </span>
                )}
              </Link>
            );
          })}
        </div>

        {/* Search */}
        <form method="GET" className="relative sm:w-72">
          <input
            type="text"
            name="q"
            defaultValue={searchParams.q || ""}
            placeholder="Search order #, customer, or phone..."
            className={`w-full rounded-lg border border-input bg-background py-1.5 pl-3 ${
              searchParams.q ? "pr-8" : "pr-3"
            } text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary`}
          />
          {searchParams.q && (
            <Link
              href={`/dashboard/orders${searchParams.status && searchParams.status !== "all" ? `?status=${searchParams.status}` : ""}`}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs p-0.5 rounded transition-colors"
              title="Clear search"
            >
              ✕
            </Link>
          )}
          {searchParams.status && (
            <input type="hidden" name="status" value={searchParams.status} />
          )}
        </form>
      </div>

      {/* Orders Table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        {orderList.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto w-12 h-12 rounded-lg bg-muted flex items-center justify-center text-muted-foreground mb-3">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="9" cy="21" r="1" />
                <circle cx="20" cy="21" r="1" />
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
              </svg>
            </div>
            <h3 className="text-base font-semibold text-foreground">No orders found</h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1">
              When customers place an order on your store, it will automatically appear here ready for packing and dispatch!
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">Order</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">City</th>
                  <th className="py-3 px-4">Items</th>
                  <th className="py-3 px-4">Total</th>
                  <th className="py-3 px-4">Packing Status</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {orderList.map((order) => {
                  const itemCount = order.order_items?.reduce((sum: number, it: any) => sum + (it.quantity || 1), 0) || 0;

                  return (
                    <tr key={order.id} className="hover:bg-muted/30 transition-colors group">
                      <td className="py-3.5 px-4 font-bold text-foreground">
                        <Link href={`/dashboard/orders/${order.id}`} className="hover:underline text-primary">
                          {order.order_code || `#${order.order_number}`}
                        </Link>
                      </td>
                      <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                        {formatDate(order.created_at)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-foreground">{order.customer_name}</div>
                        <div className="text-[11px] text-muted-foreground">{order.customer_phone}</div>
                      </td>
                      <td className="py-3.5 px-4 text-foreground font-medium">
                        {order.city}
                      </td>
                      <td className="py-3.5 px-4 text-muted-foreground">
                        {itemCount} {itemCount === 1 ? "item" : "items"}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-foreground whitespace-nowrap">
                        {CURRENCY_SYMBOL} {Number(order.total_price).toLocaleString()}
                        {order.discount_amount > 0 && (
                          <span className="block text-[10px] font-semibold text-black bg-[#e9e9e0] inline-block px-1 rounded mt-0.5">
                            Saved {CURRENCY_SYMBOL}{order.discount_amount}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {order.fulfillment_status === "unfulfilled" && (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-500">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            Needs Packing
                          </span>
                        )}
                        {order.fulfillment_status === "shipped" && (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-500/10 px-2 py-0.5 text-[11px] font-semibold text-blue-500">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                            In Transit {order.courier_name ? `(${order.courier_name})` : ""}
                          </span>
                        )}
                        {order.fulfillment_status === "delivered" && (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#e9e9e0] px-2 py-0.5 text-[11px] font-bold text-black">
                            <span className="w-1.5 h-1.5 rounded-full bg-black" />
                            Delivered
                          </span>
                        )}
                        {order.fulfillment_status === "cancelled" && (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-rose-500/10 px-2 py-0.5 text-[11px] font-semibold text-rose-500">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                            Cancelled
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {order.payment_status === "paid" ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#e9e9e0] px-2 py-0.5 text-[11px] font-bold text-black">
                            Paid
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-zinc-500/10 px-2 py-0.5 text-[11px] font-semibold text-zinc-700">
                            COD (Unpaid)
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <Link
                          href={`/dashboard/orders/${order.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-input bg-background px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
                        >
                          View Order →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination Controls */}
      {filteredCount !== null && filteredCount > PAGE_SIZE && (
        <div className="flex items-center justify-between px-2">
          <div className="text-xs text-muted-foreground">
            Showing {Math.min(from + 1, filteredCount)} to {Math.min(to + 1, filteredCount)} of {filteredCount} orders
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={`/dashboard/orders?${new URLSearchParams({
                ...(searchParams.q ? { q: searchParams.q } : {}),
                ...(searchParams.status && searchParams.status !== "all" ? { status: searchParams.status } : {}),
                page: String(Math.max(1, page - 1)),
              }).toString()}`}
              className={`inline-flex items-center justify-center rounded-lg border border-input bg-background px-3 py-1.5 text-xs font-semibold transition-colors ${
                page <= 1
                  ? "pointer-events-none opacity-50 text-muted-foreground"
                  : "text-foreground hover:bg-muted"
              }`}
            >
              Previous
            </Link>
            <Link
              href={`/dashboard/orders?${new URLSearchParams({
                ...(searchParams.q ? { q: searchParams.q } : {}),
                ...(searchParams.status && searchParams.status !== "all" ? { status: searchParams.status } : {}),
                page: String(page + 1),
              }).toString()}`}
              className={`inline-flex items-center justify-center rounded-lg border border-input bg-background px-3 py-1.5 text-xs font-semibold transition-colors ${
                to + 1 >= filteredCount
                  ? "pointer-events-none opacity-50 text-muted-foreground"
                  : "text-foreground hover:bg-muted"
              }`}
            >
              Next
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
