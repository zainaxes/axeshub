import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { enforcePermission } from "@/lib/settings/rbac";
import { CURRENCY_SYMBOL } from "@/lib/constants";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Order } from "@/lib/types";
import { Package, Truck, CheckCircle2, Users, ShoppingBag, X, ArrowRight } from "lucide-react";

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
  await enforcePermission(storeId, ctx.userId, "orders.manage_all_locations");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const [
    { count: totalCount },
    { count: unfulfilledCount },
    { count: shippedCount },
    { count: deliveredCount },
    { count: abandonedCount },
  ] = await Promise.all([
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("store_id", storeId),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("fulfillment_status", "unfulfilled"),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("fulfillment_status", "shipped"),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("fulfillment_status", "delivered"),
    supabase
      .from("abandoned_checkouts")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("recovered", false),
  ]);

  const page = Math.min(Math.max(1, parseInt(searchParams.page || "1", 10) || 1), 1000);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let query = supabase
    .from("orders")
    .select(
      "id, order_number, order_code, created_at, customer_name, customer_phone, city, total_price, discount_amount, fulfillment_status, payment_status, payment_method, payment_receipt_url, courier_name, order_items(id, product_name, quantity, price, image_url)",
      { count: "exact" }
    )
    .eq("store_id", storeId)
    .order("created_at", { ascending: false });

  if (searchParams.status && searchParams.status !== "all") {
    query = query.eq("fulfillment_status", searchParams.status);
  }

  if (searchParams.q) {
    const rawQ = searchParams.q.trim().slice(0, 100);
    const q = rawQ.replace(/[,()]/g, " ").trim();
    if (q) {
      const digitsOnly = q.replace("#", "").trim();
      const isPureNum = /^\d+$/.test(digitsOnly);
      if (isPureNum) {
        const cleanNum = parseInt(digitsOnly, 10);
        query = query.or(
          `order_number.eq.${cleanNum},customer_name.ilike.%${q}%,customer_phone.ilike.%${q}%`
        );
      } else {
        query = query.or(`customer_name.ilike.%${q}%,customer_phone.ilike.%${q}%`);
      }
    }
  }

  const { data: rawOrders, count: filteredCount } = await query.range(from, to);
  const orderList = (rawOrders ?? []) as unknown as Order[];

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
    <div className="space-y-6 text-black">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-[#E5E5E5]">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-black">
            Orders
          </h1>
          <p className="text-xs text-[#737373] mt-0.5">
            Manage fulfillment, courier dispatch, and payment collection
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/orders/abandoned"
            className="inline-flex items-center gap-2 h-8.5 border border-[#E5E5E5] bg-white px-3.5 text-xs font-medium text-black hover:bg-[#F5F5F5] transition-colors tabular-nums"
          >
            <Users className="w-3.5 h-3.5 text-black stroke-[1.75]" />
            <span>Abandoned checkouts ({abandonedCount ?? 0})</span>
          </Link>
        </div>
      </div>

      {/* Summary KPI Row: Flat Continuous Ledger (NO CARDS, NO BENTO GRIDS) */}
      <div className="border border-[#E5E5E5] grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E5E5E5] bg-white">
        <div className="p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#737373]">
              Needs packing
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-black mt-1">
              {unfulfilledCount ?? 0}
            </div>
            <div className="text-xs text-[#737373] mt-0.5">Ready for dispatch</div>
          </div>
          <div className="h-8 w-8 bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center text-black">
            <Package className="w-4 h-4 stroke-[1.75]" />
          </div>
        </div>

        <div className="p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#737373]">
              In transit
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-black mt-1">
              {shippedCount ?? 0}
            </div>
            <div className="text-xs text-[#737373] mt-0.5">Dispatched with courier</div>
          </div>
          <div className="h-8 w-8 bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center text-black">
            <Truck className="w-4 h-4 stroke-[1.75]" />
          </div>
        </div>

        <div className="p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#737373]">
              Delivered
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-black mt-1">
              {deliveredCount ?? 0}
            </div>
            <div className="text-xs text-[#737373] mt-0.5">Completed deliveries</div>
          </div>
          <div className="h-8 w-8 bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center text-black">
            <CheckCircle2 className="w-4 h-4 stroke-[1.75]" />
          </div>
        </div>
      </div>

      {/* Filter Tabs & Search: Strict Monochrome */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {[
            { label: "All", value: "all", count: totalCount },
            { label: "Needs packing", value: "unfulfilled", count: unfulfilledCount },
            { label: "In transit", value: "shipped", count: shippedCount },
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
                className={`inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium whitespace-nowrap transition-colors tabular-nums ${
                  isActive
                    ? "bg-black text-white"
                    : "border border-[#E5E5E5] bg-white text-black hover:bg-[#F5F5F5]"
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`font-mono text-[11px] ${
                      isActive ? "text-[#A3A3A3]" : "text-[#737373]"
                    }`}
                  >
                    {tab.count ?? 0}
                  </span>
                )}
              </Link>
            );
          })}
        </div>

        <form method="GET" className="relative sm:w-64">
          <input
            type="text"
            name="q"
            defaultValue={searchParams.q || ""}
            placeholder="Search orders..."
            className={`w-full h-8.5 border border-[#E5E5E5] bg-white pl-3 ${
              searchParams.q ? "pr-8" : "pr-3"
            } text-xs text-black placeholder:text-[#A3A3A3] focus:border-black focus:outline-none`}
          />
          {searchParams.q && (
            <Link
              href={`/dashboard/orders${
                searchParams.status && searchParams.status !== "all"
                  ? `?status=${searchParams.status}`
                  : ""
              }`}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#737373] hover:text-black p-0.5"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5 stroke-[1.75]" />
            </Link>
          )}
          {searchParams.status && (
            <input type="hidden" name="status" value={searchParams.status} />
          )}
        </form>
      </div>

      {/* Orders Table: Flat Continuous Ledger (NO CARDS) */}
      <div className="border border-[#E5E5E5] bg-white overflow-hidden">
        {orderList.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <div className="mx-auto w-9 h-9 bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center text-black">
              <ShoppingBag className="w-4 h-4 stroke-[1.75]" />
            </div>
            <h2 className="text-sm font-semibold text-black">No orders found</h2>
            <p className="text-xs text-[#737373] max-w-sm mx-auto">
              Incoming customer orders will appear here for packing and courier dispatch.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA] text-[#737373] text-[11px] uppercase tracking-wider font-semibold">
                  <th className="py-3 px-4">Order</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">City</th>
                  <th className="py-3 px-4">Items</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4">Fulfillment</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5]">
                {orderList.map((order) => {
                  const itemCount =
                    (order as any).order_items?.reduce(
                      (sum: number, it: any) => sum + (it.quantity || 1),
                      0
                    ) || 0;

                  return (
                    <tr key={order.id} className="hover:bg-[#FAFAFA] transition-colors">
                      <td className="py-3.5 px-4 font-mono font-medium text-black tabular-nums">
                        <Link href={`/dashboard/orders/${order.id}`} className="hover:underline">
                          {order.order_code || `#${order.order_number}`}
                        </Link>
                      </td>
                      <td className="py-3.5 px-4 text-[#737373] whitespace-nowrap font-mono tabular-nums">
                        {formatDate(order.created_at)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-black">{order.customer_name}</div>
                        <div className="text-[11px] font-mono text-[#737373] tabular-nums">
                          {order.customer_phone}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-black">{order.city}</td>
                      <td className="py-3.5 px-4 text-black tabular-nums">
                        {itemCount} {itemCount === 1 ? "item" : "items"}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-medium text-black whitespace-nowrap tabular-nums">
                        {CURRENCY_SYMBOL} {Number(order.total_price).toLocaleString()}
                        {order.discount_amount > 0 && (
                          <span className="block text-[11px] text-[#737373] mt-0.5">
                            Saved {CURRENCY_SYMBOL} {order.discount_amount}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {order.fulfillment_status === "unfulfilled" && (
                          <span className="inline-flex items-center gap-1.5 border border-[#E5E5E5] bg-[#F5F5F5] px-2 py-0.5 text-[11px] font-mono text-black">
                            <span className="w-1.5 h-1.5 bg-black" />
                            Needs packing
                          </span>
                        )}
                        {order.fulfillment_status === "shipped" && (
                          <span className="inline-flex items-center gap-1.5 border border-[#E5E5E5] bg-[#F5F5F5] px-2 py-0.5 text-[11px] font-mono text-black">
                            <span className="w-1.5 h-1.5 bg-[#737373]" />
                            In transit{order.courier_name ? ` (${order.courier_name})` : ""}
                          </span>
                        )}
                        {order.fulfillment_status === "delivered" && (
                          <span className="inline-flex items-center gap-1.5 border border-black bg-black px-2 py-0.5 text-[11px] font-mono text-white">
                            Delivered
                          </span>
                        )}
                        {order.fulfillment_status === "cancelled" && (
                          <span className="inline-flex items-center gap-1.5 border border-[#E5E5E5] bg-white px-2 py-0.5 text-[11px] font-mono text-[#737373] line-through">
                            Cancelled
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {order.payment_status === "paid" ? (
                          <span className="inline-flex items-center border border-black bg-black text-white px-2 py-0.5 text-[11px] font-mono">
                            Paid
                          </span>
                        ) : order.payment_receipt_url ? (
                          <div className="flex flex-col items-start gap-1">
                            <span className="inline-flex items-center gap-1 border border-black bg-white text-black px-2 py-0.5 text-[11px] font-mono font-medium">
                              Slip Uploaded
                            </span>
                            <span className="text-[10px] text-[#737373]">Awaiting verification</span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center border border-[#E5E5E5] bg-[#F5F5F5] text-black px-2 py-0.5 text-[11px] font-mono">
                            {order.payment_method === "bank_deposit" ? "Bank unpaid" : "COD unpaid"}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <Link
                          href={`/dashboard/orders/${order.id}`}
                          className="inline-flex items-center gap-1 h-7 border border-[#E5E5E5] bg-white px-2.5 text-xs font-medium text-black hover:bg-[#F5F5F5] transition-colors"
                        >
                          <span>View</span>
                          <ArrowRight className="w-3 h-3 text-[#737373] stroke-[1.75]" />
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

      {filteredCount !== null && filteredCount > PAGE_SIZE && (
        <div className="flex items-center justify-between pt-2 text-xs text-[#737373] tabular-nums">
          <div>
            Showing {Math.min(from + 1, filteredCount)} to {Math.min(to + 1, filteredCount)} of{" "}
            {filteredCount} orders
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={`/dashboard/orders?${new URLSearchParams({
                ...(searchParams.q ? { q: searchParams.q } : {}),
                ...(searchParams.status && searchParams.status !== "all"
                  ? { status: searchParams.status }
                  : {}),
                page: String(Math.max(1, page - 1)),
              }).toString()}`}
              className={`inline-flex items-center justify-center h-8 border border-[#E5E5E5] bg-white px-3 text-xs font-medium transition-colors ${
                page <= 1
                  ? "pointer-events-none opacity-40 text-[#737373]"
                  : "text-black hover:bg-[#F5F5F5]"
              }`}
            >
              Previous
            </Link>
            <Link
              href={`/dashboard/orders?${new URLSearchParams({
                ...(searchParams.q ? { q: searchParams.q } : {}),
                ...(searchParams.status && searchParams.status !== "all"
                  ? { status: searchParams.status }
                  : {}),
                page: String(page + 1),
              }).toString()}`}
              className={`inline-flex items-center justify-center h-8 border border-[#E5E5E5] bg-white px-3 text-xs font-medium transition-colors ${
                to + 1 >= filteredCount
                  ? "pointer-events-none opacity-40 text-[#737373]"
                  : "text-black hover:bg-[#F5F5F5]"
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
