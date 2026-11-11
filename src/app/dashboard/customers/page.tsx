import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { CURRENCY_SYMBOL } from "@/lib/constants";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, MessageSquare, ShoppingBag } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function CustomersDashboardPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  const storeId = ctx.storeId;
  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const { data: customerData } = await supabase
    .from("customer_profiles")
    .select(
      "id, name, email, phone, shipping_address, avatar_url, cart_items, last_active_at, created_at"
    )
    .eq("store_id", storeId)
    .order("created_at", { ascending: false });

  const { data: storeOrders } = await supabase
    .from("orders")
    .select("customer_email, total_price")
    .eq("store_id", storeId);

  const customerOrdersMap = (storeOrders ?? []).reduce<
    Record<string, { count: number; totalSpent: number }>
  >((acc, o) => {
    if (o.customer_email) {
      const email = o.customer_email.toLowerCase().trim();
      if (!acc[email]) acc[email] = { count: 0, totalSpent: 0 };
      acc[email].count += 1;
      acc[email].totalSpent += Number(o.total_price) || 0;
    }
    return acc;
  }, {});

  const customers: any[] = customerData || [];

  function cleanPhone(phone?: string | null) {
    if (!phone) return "";
    let p = phone.replace(/[^0-9]/g, "");
    if (p.startsWith("0")) p = "92" + p.slice(1);
    return p;
  }

  function getCartWhatsAppUrl(c: any) {
    const phone = cleanPhone(c.phone);
    if (!phone) return null;

    const items = c.cart_items || [];
    const itemLines = items
      .map(
        (it: any, idx: number) =>
          `${idx + 1}. ${it.name} (${it.size || "M"}) x ${it.quantity} = ${CURRENCY_SYMBOL} ${(
            it.price * it.quantity
          ).toLocaleString()}`
      )
      .join("\n");
    const subtotal = items.reduce((s: number, it: any) => s + it.price * it.quantity, 0);

    const msg = [
      `Hi ${c.name},`,
      ``,
      `We noticed you saved the following item${items.length > 1 ? "s" : ""} in your bag at ${
        ctx?.storeName || "our store"
      }:`,
      itemLines || "Your selected items",
      ``,
      `Total: ${CURRENCY_SYMBOL} ${subtotal.toLocaleString()}`,
      ``,
      `Reply here if you would like us to confirm delivery.`,
    ].join("\n");

    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  }

  function formatDate(iso?: string) {
    if (!iso) return "—";
    const d = new Date(iso);
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  return (
    <div className="space-y-6 text-[#000000]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#a59cb0]">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.02em] leading-[1.15] text-[#000000] tabular-nums">
            Customers ({customers.length})
          </h1>
          <p className="text-xs text-[#3d3745] mt-1">
            Registered buyers on {ctx.storeName} with order totals and active carts
          </p>
        </div>
      </div>

      {customers.length === 0 ? (
        <div className="rounded-xl border border-[#a59cb0] bg-[#c8c2cf] p-12 text-center space-y-2">
          <div className="mx-auto w-10 h-10 rounded-lg bg-[#bbb4c4] border border-[#a59cb0] flex items-center justify-center text-[#3d3745]">
            <ShoppingBag className="w-4 h-4 stroke-[1.5]" />
          </div>
          <h2 className="text-sm font-medium text-[#000000]">No registered customers</h2>
          <p className="text-xs text-[#3d3745] max-w-sm mx-auto">
            Shoppers who create an account on your storefront will appear here with order history and saved carts.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#a59cb0] bg-[#c8c2cf] font-medium text-[#3d3745]">
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Orders and spend</th>
                  <th className="py-3 px-4">Address</th>
                  <th className="py-3 px-4">Active cart</th>
                  <th className="py-3 px-4">Joined</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#a59cb0]">
                {customers.map((c) => {
                  const cartCount = (c.cart_items || []).reduce(
                    (s: number, it: any) => s + (it.quantity || 1),
                    0
                  );
                  const cartSubtotal = (c.cart_items || []).reduce(
                    (s: number, it: any) => s + it.price * it.quantity,
                    0
                  );
                  const waReminderUrl = getCartWhatsAppUrl(c);
                  const emailKey = (c.email || "").toLowerCase().trim();
                  const orderMetric = customerOrdersMap[emailKey] || { count: 0, totalSpent: 0 };

                  return (
                    <tr key={c.id} className="hover:bg-[#c8c2cf] transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-[#bbb4c4] border border-[#a59cb0] text-[#000000] flex items-center justify-center font-mono font-medium text-xs shrink-0">
                            {c.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <Link
                              href={`/dashboard/customers/${c.id}`}
                              className="font-medium text-[#000000] hover:underline"
                            >
                              {c.name}
                            </Link>
                            <div className="text-[11px] text-[#3d3745]">{c.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[#1f1c24]">
                        {c.phone || <span className="text-[#3d3745]">Not provided</span>}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[#1f1c24]">
                        {orderMetric.count > 0
                          ? `${orderMetric.count} ${
                              orderMetric.count === 1 ? "order" : "orders"
                            } · ${CURRENCY_SYMBOL} ${orderMetric.totalSpent.toLocaleString()}`
                          : "0 orders"}
                      </td>
                      <td className="py-3.5 px-4 max-w-[200px] truncate text-[#1f1c24]">
                        {c.shipping_address || "Not specified"}
                      </td>
                      <td className="py-3.5 px-4">
                        {cartCount > 0 ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-[#bbb4c4] text-[#000000] border border-[#a59cb0] tabular-nums">
                              {cartCount} {cartCount === 1 ? "item" : "items"} · {CURRENCY_SYMBOL}{" "}
                              {cartSubtotal.toLocaleString()}
                            </span>
                            <div className="text-[11px] text-[#3d3745] max-w-[220px] truncate">
                              {(c.cart_items || [])
                                .map((it: any) => `${it.name} (x${it.quantity})`)
                                .join(", ")}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[#3d3745]">Empty</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-[#3d3745] whitespace-nowrap font-mono tabular-nums">
                        {formatDate(c.created_at)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {cartCount > 0 && waReminderUrl ? (
                          <a
                            href={waReminderUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 h-8 rounded-lg bg-[#bbb4c4] hover:bg-[#bbb4c4] text-[#000000] px-3 text-xs font-medium border border-[#968da3] transition-colors"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-[#1f1c24] stroke-[1.5]" />
                            <span>WhatsApp reminder</span>
                          </a>
                        ) : c.phone ? (
                          <a
                            href={`https://wa.me/${cleanPhone(c.phone)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#1f1c24] hover:text-[#000000] text-xs"
                          >
                            <span>WhatsApp</span>
                          </a>
                        ) : (
                          <span className="text-[#3d3745]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
