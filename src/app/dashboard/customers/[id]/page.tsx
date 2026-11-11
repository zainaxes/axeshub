import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Package,
  ShoppingBag,
  ShieldCheck,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { getCustomerAddresses, getCustomerOrders } from "@/lib/customer-accounts/service";
import { CURRENCY_SYMBOL } from "@/lib/constants";

export const dynamic = "force-dynamic";

interface CustomerDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminCustomerDetailPage({ params }: CustomerDetailPageProps) {
  const { id: customerId } = await params;
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  if (ctx.isSuperAdmin && !ctx.isManagingStore) {
    redirect("/dashboard/admin/stores");
  }

  const storeId = ctx.storeId;
  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const { data: customer } = await supabase
    .from("customer_profiles")
    .select("*")
    .eq("store_id", storeId)
    .eq("id", customerId)
    .maybeSingle();

  if (!customer) {
    notFound();
  }

  const [orders, addresses] = await Promise.all([
    getCustomerOrders(storeId, customer.id, customer.email),
    getCustomerAddresses(storeId, customer.id),
  ]);

  const totalSpent = orders.reduce((sum, o) => sum + (Number(o.total_price) || 0), 0);
  const cartLines = customer.cart_items || [];
  const cartSubtotal = cartLines.reduce(
    (sum: number, it: any) => sum + (Number(it.price) || 0) * (it.quantity || 1),
    0
  );

  return (
    <div className="space-y-6 max-w-6xl mx-auto text-[#1a1917]">
      <div className="flex items-center justify-between">
        <Link
          href="/dashboard/customers"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5c5952] hover:text-[#1a1917] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5 stroke-[1.5]" />
          <span>Back to customers</span>
        </Link>
        <span className="font-mono text-xs text-[#68645b] tabular-nums">
          ID: {customer.id}
        </span>
      </div>

      {/* Customer Header */}
      <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#efeee8] border border-[#e4e2da] text-[#1a1917] flex items-center justify-center font-mono font-medium text-base shrink-0">
            {customer.name?.charAt(0) || "C"}
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl font-medium tracking-[-0.02em] text-[#1a1917]">
                {customer.name}
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-[#ecfdf3] text-[#166534] border border-[#bbf7d0]">
                <ShieldCheck className="w-3.5 h-3.5 stroke-[1.5]" />
                <span>Verified</span>
              </span>
            </div>
            <div className="text-xs text-[#5c5952] mt-1 flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#68645b] stroke-[1.5]" />
                <span>{customer.email}</span>
              </span>
              {customer.phone && (
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                  <Phone className="w-3.5 h-3.5 text-[#68645b] stroke-[1.5]" />
                  <span>{customer.phone}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-6 border-t sm:border-t-0 sm:border-l border-[#e4e2da] pt-4 sm:pt-0 sm:pl-6">
          <div>
            <div className="text-xs text-[#68645b]">Total spent</div>
            <div className="font-mono text-lg font-medium text-[#1a1917] tabular-nums">
              {CURRENCY_SYMBOL} {Number(totalSpent).toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#68645b]">Orders</div>
            <div className="font-mono text-lg font-medium text-[#1a1917] tabular-nums">
              {orders.length}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {cartLines.length > 0 && (
            <div className="rounded-xl border border-[#fde68a] bg-[#fef3c7]/40 p-5 space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-[#fde68a]">
                <div className="flex items-center gap-2 text-[#92400e]">
                  <ShoppingBag className="w-4 h-4 stroke-[1.5]" />
                  <h2 className="text-sm font-medium">
                    Active cart ({cartLines.length} items)
                  </h2>
                </div>
                <span className="font-mono text-xs font-medium text-[#1a1917] tabular-nums">
                  {CURRENCY_SYMBOL} {Number(cartSubtotal).toLocaleString()}
                </span>
              </div>

              <div className="divide-y divide-[#e4e2da]">
                {cartLines.map((it: any, idx: number) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-medium text-[#1a1917]">{it.title || it.name}</span>
                      {it.variant_title && (
                        <span className="text-[#68645b] ml-2">({it.variant_title})</span>
                      )}
                      <span className="text-[#68645b] ml-2 font-mono tabular-nums">
                        × {it.quantity}
                      </span>
                    </div>
                    <span className="font-mono font-medium tabular-nums">
                      {CURRENCY_SYMBOL} {(Number(it.price) * (it.quantity || 1)).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Order History */}
          <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] overflow-hidden">
            <div className="p-5 border-b border-[#e4e2da] flex items-center gap-2">
              <Package className="w-4 h-4 text-[#68645b] stroke-[1.5]" />
              <h2 className="text-sm font-medium text-[#1a1917]">
                Order history ({orders.length})
              </h2>
            </div>

            {orders.length > 0 ? (
              <div className="divide-y divide-[#e4e2da]">
                {orders.map((ord: any) => (
                  <div
                    key={ord.id}
                    className="p-4 flex items-center justify-between hover:bg-[#f7f6f2] transition-colors"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/dashboard/orders/${ord.id}`}
                          className="font-mono text-xs font-medium text-[#1a1917] hover:underline"
                        >
                          {ord.order_number || ord.order_code || "#Order"}
                        </Link>
                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#efeee8] text-[#5c5952]">
                          {ord.fulfillment_status || "Processing"}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#efeee8] text-[#5c5952]">
                          {ord.payment_status || "Pending"}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#68645b] font-mono tabular-nums mt-1">
                        {new Date(ord.created_at).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="font-mono text-xs font-medium text-[#1a1917] tabular-nums">
                        {CURRENCY_SYMBOL} {Number(ord.total_price).toLocaleString()}
                      </span>
                      <p className="text-[11px] text-[#68645b] capitalize">
                        {ord.payment_method?.replace(/_/g, " ") || "COD"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-xs text-[#68645b]">No orders placed yet.</div>
            )}
          </div>

          {/* Activity Timeline */}
          <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-5">
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-[#e4e2da]">
              <Clock className="w-4 h-4 text-[#68645b] stroke-[1.5]" />
              <h2 className="text-sm font-medium text-[#1a1917]">Activity timeline</h2>
            </div>

            <div className="space-y-4 text-xs">
              <div className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-[#efeee8] border border-[#e4e2da] text-[#1a1917] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#15803d] stroke-[1.5]" />
                </div>
                <div>
                  <div className="font-medium text-[#1a1917]">Account verified</div>
                  <div className="text-[#68645b] font-mono text-[11px] tabular-nums">
                    {new Date(customer.created_at).toLocaleString()}
                  </div>
                </div>
              </div>

              {customer.last_active_at && (
                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-lg bg-[#efeee8] border border-[#e4e2da] text-[#5c5952] flex items-center justify-center shrink-0">
                    <Clock className="w-3.5 h-3.5 stroke-[1.5]" />
                  </div>
                  <div>
                    <div className="font-medium text-[#1a1917]">Last active session</div>
                    <div className="text-[#68645b] font-mono text-[11px] tabular-nums">
                      {new Date(customer.last_active_at).toLocaleString()}
                    </div>
                  </div>
                </div>
              )}

              {orders.length > 0 && (
                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-lg bg-[#efeee8] border border-[#e4e2da] text-[#5c5952] flex items-center justify-center shrink-0">
                    <Package className="w-3.5 h-3.5 stroke-[1.5]" />
                  </div>
                  <div>
                    <div className="font-medium text-[#1a1917]">Latest order</div>
                    <div className="text-[#68645b] font-mono text-[11px] tabular-nums">
                      {orders[0].order_number || orders[0].order_code} · {CURRENCY_SYMBOL}{" "}
                      {Number(orders[0].total_price).toLocaleString()}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-5">
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-[#e4e2da]">
              <MapPin className="w-4 h-4 text-[#68645b] stroke-[1.5]" />
              <h2 className="text-sm font-medium text-[#1a1917]">
                Saved addresses ({addresses.length})
              </h2>
            </div>

            {addresses.length > 0 ? (
              <div className="space-y-3">
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="p-3 rounded-lg border border-[#e4e2da] bg-[#f7f6f2] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[#1a1917]">
                        {addr.first_name} {addr.last_name}
                      </span>
                      {addr.is_default && (
                        <span className="text-[11px] font-medium bg-[#efeee8] text-[#1a1917] px-2 py-0.5 rounded-md border border-[#e4e2da]">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="text-[#5c5952]">{addr.address1}</p>
                    {addr.address2 && <p className="text-[#5c5952]">{addr.address2}</p>}
                    <p className="text-[#5c5952]">
                      {addr.city}, {addr.province || ""} {addr.postal_code || ""}
                    </p>
                    <p className="text-[#5c5952]">{addr.country}</p>
                    {addr.phone && (
                      <p className="text-[#68645b] font-mono tabular-nums mt-1">
                        {addr.phone}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#68645b]">No address on file.</p>
            )}
          </div>

          <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-5">
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-[#e4e2da]">
              <ShieldCheck className="w-4 h-4 text-[#68645b] stroke-[1.5]" />
              <h2 className="text-sm font-medium text-[#1a1917]">Consent and privacy</h2>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#68645b]">Email marketing</span>
                <span className="font-medium text-[#1a1917]">Subscribed</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#68645b]">SMS and WhatsApp</span>
                <span className="font-medium text-[#1a1917]">Transactional updates</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#68645b]">Data export</span>
                <span className="text-[#5c5952]">Available on request</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
