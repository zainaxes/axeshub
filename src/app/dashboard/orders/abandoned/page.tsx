import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { enforcePermission } from "@/lib/settings/rbac";
import { CURRENCY_SYMBOL } from "@/lib/constants";
import { ArrowLeft, MessageSquare, UserCheck } from "lucide-react";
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
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/orders"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs font-medium text-[#000000] hover:bg-[#bbb4c4] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Back to orders</span>
          </Link>
          <h1 className="text-xl font-semibold tracking-tight text-[#000000] tabular-nums">
            Abandoned checkouts ({leads.length})
          </h1>
        </div>
      </div>

      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] overflow-hidden">
        {leads.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto w-11 h-11 rounded-lg bg-[#bbb4c4] border border-[#a59cb0] flex items-center justify-center text-[#1f1c24] mb-3">
              <UserCheck className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h2 className="text-sm font-semibold text-[#000000]">No abandoned checkouts</h2>
            <p className="text-xs text-[#1f1c24] max-w-sm mx-auto mt-1.5 leading-relaxed">
              Shoppers who enter a phone number during checkout without confirming their order appear here for WhatsApp recovery.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#a59cb0] bg-[#c8c2cf] text-[#1f1c24] font-medium">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Items in bag</th>
                  <th className="py-3 px-4 text-right">Cart value</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#a59cb0]">
                {leads.map((lead) => {
                  const items = Array.isArray(lead.cart_items) ? lead.cart_items : [];

                  return (
                    <tr key={lead.id} className="hover:bg-[#c8c2cf]/70 transition-colors">
                      <td className="py-3.5 px-4 text-[#1f1c24] whitespace-nowrap tabular-nums">
                        {formatDate(lead.created_at)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-[#000000]">{lead.customer_name || "Guest visitor"}</div>
                        <div className="text-[11px] text-[#3d3745] font-mono tabular-nums mt-0.5">{lead.customer_phone}</div>
                      </td>
                      <td className="py-3.5 px-4 text-[#000000]">
                        {items.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {items.map((it: any, idx: number) => (
                              <span
                                key={idx}
                                className="inline-block text-[11px] bg-[#bbb4c4] border border-[#a59cb0] text-[#000000] px-2 py-0.5 rounded-md tabular-nums"
                              >
                                {it.quantity || 1}x {it.productName || "Piece"}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[#3d3745]">1 item</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-medium text-[#000000] whitespace-nowrap tabular-nums">
                        {CURRENCY_SYMBOL} {Number(lead.subtotal).toLocaleString("en-US")}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <a
                          href={getRecoveryWhatsAppUrl(lead)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#000000] px-3 py-1.5 text-xs font-medium text-[#e1dde7] hover:bg-[#1d1a22] transition-colors"
                        >
                          <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.5} />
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
