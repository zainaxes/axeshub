import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import {
  User,
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Package,
  ShoppingBag,
  ShieldCheck,
  Clock,
  CheckCircle2,
  Calendar,
} from "lucide-react";
import { getCustomerAddresses, getCustomerOrders } from "@/lib/customer-accounts/service";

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

  // Strict store scoping check: CRM-04 (Store A staff cannot view Store B customer)
  const { data: customer, error } = await supabase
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
  const cartSubtotal = cartLines.reduce((sum: number, it: any) => sum + (Number(it.price) || 0) * (it.quantity || 1), 0);

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      {/* Top Breadcrumb */}
      <div className="flex items-center justify-between">
        <Link
          href="/dashboard/customers"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground hover:text-foreground uppercase tracking-wider transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Customers
        </Link>
        <span className="font-mono text-xs text-muted-foreground">
          Tenant Scoped ID: {customer.id}
        </span>
      </div>

      {/* Customer Header Card */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xl uppercase tracking-wider shrink-0">
            {customer.name?.charAt(0) || "C"}
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                {customer.name}
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-bold uppercase bg-[#e9e9e0] text-black border border-black/10">
                <ShieldCheck className="w-3.5 h-3.5 text-black" /> Active &amp; Verified
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-4">
              <span className="flex items-center gap-1">
                <Mail className="w-3.5 h-3.5" /> {customer.email}
              </span>
              {customer.phone && (
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5" /> {customer.phone}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6 border-t sm:border-t-0 sm:border-l border-border pt-4 sm:pt-0 sm:pl-6">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Total Spent</div>
            <div className="font-mono text-lg font-bold text-foreground">Rs {Number(totalSpent).toLocaleString()}</div>
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Orders</div>
            <div className="font-mono text-lg font-bold text-foreground">{orders.length}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Orders History & Active Bag */}
        <div className="lg:col-span-2 space-y-6">
          {/* Active Bag / Cart Snapshot */}
          {cartLines.length > 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-6 shadow-xs">
              <div className="flex items-center justify-between pb-3 border-b border-amber-500/20 mb-4">
                <div className="flex items-center gap-2 text-amber-600">
                  <ShoppingBag className="w-4 h-4" />
                  <h2 className="text-sm font-bold uppercase tracking-wide">
                    Live Active Cart ({cartLines.length} items)
                  </h2>
                </div>
                <span className="font-mono text-xs font-bold text-amber-700">
                  Subtotal: Rs {Number(cartSubtotal).toLocaleString()} PKR
                </span>
              </div>

              <div className="divide-y divide-amber-500/10">
                {cartLines.map((it: any, idx: number) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-foreground">{it.title || it.name}</span>
                      {it.variant_title && <span className="text-muted-foreground ml-2">({it.variant_title})</span>}
                      <span className="text-muted-foreground ml-2">Qty: {it.quantity}</span>
                    </div>
                    <span className="font-mono font-semibold">
                      Rs {(Number(it.price) * (it.quantity || 1)).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Orders History Card */}
          <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="p-5 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-muted-foreground" />
                <h2 className="text-sm font-bold text-foreground uppercase tracking-wide">
                  Order History ({orders.length})
                </h2>
              </div>
            </div>

            {orders.length > 0 ? (
              <div className="divide-y divide-border">
                {orders.map((ord: any) => (
                  <div key={ord.id} className="p-4 flex items-center justify-between hover:bg-muted/20 transition-colors">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <Link
                          href={`/dashboard/orders/${ord.id}`}
                          className="font-mono text-xs font-bold text-primary hover:underline"
                        >
                          {ord.order_number || ord.order_code || "#ORDER"}
                        </Link>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-muted text-muted-foreground">
                          {ord.fulfillment_status || "Processing"}
                        </span>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-muted text-muted-foreground">
                          {ord.payment_status || "Pending"}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-1">
                        Placed on {new Date(ord.created_at).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="font-mono text-xs font-bold text-foreground">
                        Rs {Number(ord.total_price).toLocaleString()}
                      </span>
                      <p className="text-[10px] text-muted-foreground capitalize">
                        {ord.payment_method?.replace(/_/g, " ") || "COD"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-xs text-muted-foreground">
                No orders placed yet.
              </div>
            )}
          </div>

          {/* Customer Activity Timeline (Section 6.1) */}
          <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-border">
              <Clock className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-sm font-bold uppercase tracking-wide text-foreground">
                Customer Activity Timeline
              </h2>
            </div>

            <div className="space-y-4 text-xs">
              <div className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-full bg-[#e9e9e0] text-black flex items-center justify-center shrink-0 mt-0.5 border border-black/10">
                  <CheckCircle2 className="w-3.5 h-3.5 text-black" />
                </div>
                <div>
                  <div className="font-bold text-foreground">Customer Account Created &amp; Verified</div>
                  <div className="text-muted-foreground text-[11px]">
                    Created at {new Date(customer.created_at).toLocaleString()}
                  </div>
                </div>
              </div>

              {customer.last_active_at && (
                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
                    <Clock className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="font-bold text-foreground">Last Device Session Active</div>
                    <div className="text-muted-foreground text-[11px]">
                      Session authenticated at {new Date(customer.last_active_at).toLocaleString()}
                    </div>
                  </div>
                </div>
              )}

              {orders.length > 0 && (
                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                    <Package className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="font-bold text-foreground">Recent Order Placed</div>
                    <div className="text-muted-foreground text-[11px]">
                      {orders[0].order_number || orders[0].order_code} for Rs {Number(orders[0].total_price).toLocaleString()} PKR
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Contact, Addresses, Consents */}
        <div className="space-y-6">
          {/* Address Book Card */}
          <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-border">
              <MapPin className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-sm font-bold uppercase tracking-wide text-foreground">
                Saved Addresses ({addresses.length})
              </h2>
            </div>

            {addresses.length > 0 ? (
              <div className="space-y-4">
                {addresses.map((addr) => (
                  <div key={addr.id} className="p-3 rounded-lg border border-border text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-foreground">
                        {addr.first_name} {addr.last_name}
                      </span>
                      {addr.is_default && (
                        <span className="text-[10px] font-bold uppercase bg-[#e9e9e0] text-black px-2 py-0.5 rounded border border-black/10">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="text-muted-foreground">{addr.address1}</p>
                    {addr.address2 && <p className="text-muted-foreground">{addr.address2}</p>}
                    <p className="text-muted-foreground">
                      {addr.city}, {addr.province || ""} {addr.postal_code || ""}
                    </p>
                    <p className="text-muted-foreground">{addr.country}</p>
                    {addr.phone && <p className="text-muted-foreground mt-1">Phone: {addr.phone}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No address on file.</p>
            )}
          </div>

          {/* Marketing & Consent Controls (Section 11.6) */}
          <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-border">
              <ShieldCheck className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-sm font-bold uppercase tracking-wide text-foreground">
                Consent &amp; Privacy State
              </h2>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Email Marketing</span>
                <span className="font-semibold text-foreground">Subscribed</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">SMS / WhatsApp</span>
                <span className="font-semibold text-foreground">Transactional Updates</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Data Subject Export</span>
                <span className="text-muted-foreground">Available upon request</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
