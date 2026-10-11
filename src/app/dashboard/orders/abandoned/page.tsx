import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { enforcePermission } from "@/lib/settings/rbac";
import { CURRENCY_SYMBOL } from "@/lib/constants";
import Link from "next/link";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AbandonedOrdersPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  const storeId = ctx.storeId;

  // Stage D: Enforce permission for viewing abandoned checkouts
  await enforcePermission(storeId, ctx.userId, "customers.view_abandoned_checkouts");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const { data: abandonedLeads } = await supabase
    .from("abandoned_checkouts")
    .select("*")
    .eq("store_id", storeId)
    .eq("recovered", false)
    .order("created_at", { ascending: false })
    .limit(50);

  const leads = abandonedLeads || [];

  function cleanPhone(phone: string) {
    let p = phone.replace(/[^0-9]/g, "");
    if (p.startsWith("0")) {
      p = "92" + p.slice(1);
    }
    return p;
  }

  function getRecoveryWhatsAppUrl(lead: any) {
    const phone = cleanPhone(lead.customer_phone);
    const items = Array.isArray(lead.cart_items) ? lead.cart_items : [];
    const itemNames = items.map((it: any) => it.productName || "piece").join(", ");

    const msg = [
      `Hi ${lead.customer_name || "there"}!`,
      ``,
      `We noticed you were checking out ${itemNames ? `"${itemNames}"` : "your bag"} at ${ctx?.storeName || "our store"}.`,
      ``,
      `Would you like us to confirm delivery and reserve your pieces? Reply here and we will arrange your dispatch right away.`,
    ].join("\n");

    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  }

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
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/orders"
            className="inline-flex items-center gap-1.5 rounded-lg border border-input bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            <span>Back to Orders</span>
          </Link>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Abandoned Checkouts ({leads.length})
          </h1>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        {leads.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto w-12 h-12 rounded-lg bg-muted flex items-center justify-center text-muted-foreground mb-3">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <polyline points="16 11 18 13 22 9" />
              </svg>
            </div>
            <h3 className="text-base font-semibold text-foreground">No abandoned checkouts</h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1">
              When shoppers type their phone number in checkout but exit without confirming, their contact details and bag items will appear here for 1-click recovery!
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Items in Bag</th>
                  <th className="py-3 px-4">Cart Value</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {leads.map((lead) => {
                  const items = Array.isArray(lead.cart_items) ? lead.cart_items : [];

                  return (
                    <tr key={lead.id} className="hover:bg-muted/30 transition-colors">
                      <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                        {formatDate(lead.created_at)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-foreground">{lead.customer_name || "Guest Visitor"}</div>
                        <div className="text-[11px] text-muted-foreground font-mono">{lead.customer_phone}</div>
                      </td>
                      <td className="py-3.5 px-4 text-foreground">
                        {items.length > 0 ? (
                          items.map((it: any, idx: number) => (
                            <span key={idx} className="inline-block mr-2 text-[11px] bg-muted px-2 py-0.5 rounded">
                              {it.quantity || 1}x {it.productName || "Piece"}
                            </span>
                          ))
                        ) : (
                          <span className="text-muted-foreground">1 item</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-foreground whitespace-nowrap">
                        {CURRENCY_SYMBOL} {Number(lead.subtotal).toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <a
                          href={getRecoveryWhatsAppUrl(lead)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#e9e9e0] px-3 py-1.5 text-xs font-semibold text-black hover:opacity-80 transition-colors shadow-sm"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                          </svg>
                          <span>Recover via WhatsApp</span>
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
