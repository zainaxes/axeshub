import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { CURRENCY_SYMBOL } from "@/lib/constants";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { CustomerProfile } from "@/lib/types";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Customers",
  description: "Customer directory, purchase history, and client profiles.",
};

export const dynamic = "force-dynamic";

export default async function CustomersDashboardPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  const storeId = ctx.storeId;
  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Fetch real registered customer profiles
  const { data: customerData, error } = await supabase
    .from("customer_profiles")
    .select("id, name, email, phone, shipping_address, avatar_url, cart_items, last_active_at, created_at")
    .eq("store_id", storeId)
    .order("created_at", { ascending: false });

  // Fetch real order metrics for this store to compute verified total spent
  const { data: storeOrders } = await supabase
    .from("orders")
    .select("customer_email, total_price")
    .eq("store_id", storeId);

  const customerOrdersMap = (storeOrders ?? []).reduce<Record<string, { count: number; totalSpent: number }>>((acc, o) => {
    if (o.customer_email) {
      const email = o.customer_email.toLowerCase().trim();
      if (!acc[email]) acc[email] = { count: 0, totalSpent: 0 };
      acc[email].count += 1;
      acc[email].totalSpent += Number(o.total_price) || 0;
    }
    return acc;
  }, {});

  const customers: CustomerProfile[] = (customerData as any) || [];

  function cleanPhone(phone?: string | null) {
    if (!phone) return "";
    let p = phone.replace(/[^0-9]/g, "");
    if (p.startsWith("0")) {
      p = "92" + p.slice(1);
    }
    return p;
  }

  function getCartWhatsAppUrl(c: CustomerProfile) {
    const phone = cleanPhone(c.phone);
    if (!phone) return null;

    const items = c.cart_items || [];
    const itemLines = items.map((it, idx) => `${idx + 1}. ${it.name} (${it.size || "M"}) x ${it.quantity} = Rs. ${(it.price * it.quantity).toLocaleString()}`).join("\n");
    const subtotal = items.reduce((s, it) => s + (it.price * it.quantity), 0);

    const msg = [
      `Hi ${c.name}! 👋`,
      ``,
      `We noticed you saved the following item${items.length > 1 ? "s" : ""} in your bag at ${ctx?.storeName || "our store"}:`,
      itemLines || "Your selected items",
      ``,
      `Total: Rs. ${subtotal.toLocaleString()}`,
      ``,
      `Would you like us to confirm delivery and reserve your order right away? Just reply here and we will arrange your dispatch!`,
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Customer Profiles &amp; Live Carts ({customers.length})
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Shoppers who registered directly on <strong>{ctx.storeName}</strong>. View active cart bags and send 1-click WhatsApp checkout reminders.
          </p>
        </div>
      </div>

      {customers.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-12 text-center">
          <div className="mx-auto w-12 h-12 rounded-lg bg-muted flex items-center justify-center text-muted-foreground mb-3 text-2xl">
            👥
          </div>
          <h3 className="text-base font-semibold text-foreground">No Registered Customers Yet</h3>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1">
            When shoppers create an account on your website, their profile details and active bag items will appear here in real time.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 font-semibold text-muted-foreground">
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Orders &amp; Spent</th>
                  <th className="py-3 px-4">Address</th>
                  <th className="py-3 px-4">Active Cart Items</th>
                  <th className="py-3 px-4">Joined</th>
                  <th className="py-3 px-4 text-right">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {customers.map((c) => {
                  const cartCount = (c.cart_items || []).reduce((s, it) => s + (it.quantity || 1), 0);
                  const cartSubtotal = (c.cart_items || []).reduce((s, it) => s + (it.price * it.quantity), 0);
                  const waReminderUrl = getCartWhatsAppUrl(c);
                  const emailKey = (c.email || "").toLowerCase().trim();
                  const orderMetric = customerOrdersMap[emailKey] || { count: 0, totalSpent: 0 };

                  return (
                    <tr key={c.id} className="hover:bg-muted/30 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                            {c.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <Link
                              href={`/dashboard/customers/${c.id}`}
                              className="font-semibold text-foreground hover:underline"
                            >
                              {c.name}
                            </Link>
                            <div className="text-[11px] text-muted-foreground">{c.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono">
                        {c.phone || <span className="text-muted-foreground italic">No phone</span>}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-[#e9e9e0] text-black border border-black/10">
                          {orderMetric.count > 0 ? (
                            <>{orderMetric.count} {orderMetric.count === 1 ? "order" : "orders"} · Rs. {orderMetric.totalSpent.toLocaleString()}</>
                          ) : (
                            <>0 orders</>
                          )}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 max-w-[200px] truncate text-muted-foreground">
                        {c.shipping_address || <span className="italic">Not specified</span>}
                      </td>
                      <td className="py-3.5 px-4">
                        {cartCount > 0 ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#e9e9e0] text-black border border-black/10">
                              {cartCount} item{cartCount > 1 ? "s" : ""} (Rs. {cartSubtotal.toLocaleString()})
                            </span>
                            <div className="text-[11px] text-muted-foreground max-w-[220px] truncate">
                              {(c.cart_items || []).map((it) => `${it.name} (x${it.quantity})`).join(", ")}
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground italic">Cart empty</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                        {formatDate(c.created_at)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {cartCount > 0 && waReminderUrl ? (
                          <a
                            href={waReminderUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-md bg-[#e9e9e0] hover:bg-[#deded4] text-black px-3 py-1.5 text-xs font-semibold shadow-xs border border-black/10 transition-colors"
                          >
                            <span>💬 Quick WhatsApp</span>
                          </a>
                        ) : c.phone ? (
                          <a
                            href={`https://wa.me/${cleanPhone(c.phone)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground text-xs"
                          >
                            <span>WhatsApp</span>
                          </a>
                        ) : (
                          <span className="text-muted-foreground text-[11px]">—</span>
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
