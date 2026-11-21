import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import { Metadata } from "next";
import { cookies } from "next/headers";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { getSessionCustomer, getCustomerOrders, getCustomerAddresses } from "@/lib/customer-accounts/service";
import { AccountLayoutShell } from "@/components/customer-account/account-layout-shell";
import Link from "next/link";
import { Package, MapPin, ShoppingBag, ArrowRight, Clock, CheckCircle2, Truck } from "lucide-react";

export const dynamic = "force-dynamic";

interface AccountOverviewProps {
  params: Promise<{ storeSlug: string }>;
}

export async function generateMetadata({ params }: AccountOverviewProps): Promise<Metadata> {
  const { storeSlug } = await params;
  const supabase = await createStorefrontClient();
  const { data: store } = await supabase.from("stores").select("name").eq("slug", storeSlug).maybeSingle();

  return {
    title: `My Account — ${store?.name || "Store"}`,
    description: `Manage your profile, order history, and saved addresses at ${store?.name || "Store"}.`,
  };
}

export default async function CustomerAccountOverviewPage({ params }: AccountOverviewProps) {
  const { storeSlug } = await params;
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get("zd_customer_session")?.value;

  const supabase = await createStorefrontClient();
  const { data: store } = await supabase
    .from("stores")
    .select("id, name, slug")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) notFound();

  // If unauthenticated, redirect to login
  if (!sessionToken) {
    redirect(`/s/${storeSlug}/account/login`);
  }

  const customer = await getSessionCustomer(store.id, sessionToken);
  if (!customer) {
    redirect(`/s/${storeSlug}/account/login`);
  }

  const [orders, addresses, { doc: themeDoc }] = await Promise.all([
    getCustomerOrders(store.id, customer.id, customer.email),
    getCustomerAddresses(store.id, customer.id),
    getStoreThemeDocument(store.id, supabase),
  ]);

  const globalSettings = themeDoc.published.globalSettings;
  const recentOrder = orders[0] || null;
  const defaultAddress = addresses.find((a) => a.is_default) || addresses[0] || null;
  const cartLines = customer.cart_items || [];
  const cartSubtotal = cartLines.reduce((sum, it) => sum + (Number(it.price) || 0) * (it.quantity || 1), 0);

  return (
    <AccountLayoutShell
      storeSlug={store.slug}
      storeName={store.name}
      customer={customer}
      globalSettings={globalSettings}
    >
      <div className="space-y-6">
        {/* Active Cart Recovery Banner (Section 4.2 Guarantee) */}
        {cartLines.length > 0 && (
          <div className="bg-[#c1d3c1] border border-[#87a987] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-[#c1d3c1] flex items-center justify-center shrink-0 text-[#1e3f20]">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#1e3f20]">
                  You have {cartLines.length} item{cartLines.length > 1 ? "s" : ""} waiting in your cart
                </h2>
                <p className="text-xs text-[#1e3f20] mt-0.5">
                  Synchronized across your devices — Subtotal: PKR {Number(cartSubtotal).toLocaleString()}
                </p>
              </div>
            </div>
            <Link
              href={`/s/${storeSlug}/cart`}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1e3f20] text-[#e1dde7] text-xs font-medium rounded-lg hover:bg-[#142c16] transition-colors self-start sm:self-auto"
            >
              Resume Cart
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {/* Quick Summary Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Recent Order Card */}
          <div className="bg-[#FFFFFF] rounded-xl border border-[#a59cb0] p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#a59cb0]">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-[#1f1c24]" strokeWidth={1.5} />
                <h3 className="text-[13px] font-semibold text-[#000000]">
                  Most recent order
                </h3>
              </div>
              <Link
                href={`/s/${storeSlug}/account/orders`}
                className="text-xs font-medium text-[#1f1c24] hover:text-[#000000]"
              >
                View all ({orders.length})
              </Link>
            </div>

            {recentOrder ? (
              <div className="pt-4 space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="font-mono text-sm font-semibold text-[#000000] tabular-nums">
                      {recentOrder.order_number || recentOrder.order_code || "#ORDER"}
                    </span>
                    <p className="text-xs text-[#1f1c24] mt-0.5">
                      Placed on {new Date(recentOrder.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border capitalize ${
                      recentOrder.fulfillment_status === "fulfilled"
                        ? "bg-[#c1d3c1] text-[#1e3f20] border-[#87a987]"
                        : "bg-[#F5F5F5] text-[#000000] border-[#968da3]"
                    }`}
                  >
                    {recentOrder.fulfillment_status || "Processing"}
                  </span>
                </div>

                <div className="pt-2 flex justify-between items-center text-xs">
                  <span className="text-[#1f1c24]">Total</span>
                  <span className="font-mono font-semibold text-[#000000] tabular-nums">
                    PKR {Number(recentOrder.total_price).toLocaleString()}
                  </span>
                </div>

                <Link
                  href={`/s/${storeSlug}/account/orders/${recentOrder.id}`}
                  className="mt-2 block w-full text-center py-2 bg-[#F5F5F5] hover:bg-[#F5F5F5] border border-[#968da3] text-[#000000] text-xs font-medium rounded-lg transition-colors"
                >
                  Order details &amp; tracking
                </Link>
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-[#1f1c24]">
                <Clock className="w-7 h-7 text-[#3d3745] mx-auto mb-2" strokeWidth={1.5} />
                No orders placed yet.
              </div>
            )}
          </div>

          {/* Default Address Summary Card */}
          <div className="bg-[#FFFFFF] rounded-xl border border-[#a59cb0] p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#a59cb0]">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#1f1c24]" strokeWidth={1.5} />
                <h3 className="text-[13px] font-semibold text-[#000000]">
                  Default address
                </h3>
              </div>
              <Link
                href={`/s/${storeSlug}/account/addresses`}
                className="text-xs font-medium text-[#1f1c24] hover:text-[#000000]"
              >
                Manage ({addresses.length})
              </Link>
            </div>

            {defaultAddress ? (
              <div className="pt-4 space-y-1.5 text-xs text-[#1f1c24]">
                <p className="font-semibold text-[#000000] text-sm">
                  {defaultAddress.first_name} {defaultAddress.last_name}
                </p>
                <p>{defaultAddress.address1}</p>
                {defaultAddress.address2 && <p>{defaultAddress.address2}</p>}
                <p>
                  {defaultAddress.city}, {defaultAddress.province || ""} {defaultAddress.postal_code || ""}
                </p>
                <p>{defaultAddress.country}</p>
                {defaultAddress.phone && <p className="text-[#3d3745]">Phone: {defaultAddress.phone}</p>}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-[#1f1c24]">
                <MapPin className="w-7 h-7 text-[#3d3745] mx-auto mb-2" strokeWidth={1.5} />
                No saved address yet.
                <Link
                  href={`/s/${storeSlug}/account/addresses`}
                  className="mt-3 block text-[#000000] font-medium underline underline-offset-4"
                >
                  Add a delivery address
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Security & Multi-Tenant Isolation Guarantee Card */}
        <div className="bg-[#FFFFFF] rounded-xl border border-[#a59cb0] p-4 flex items-center gap-3 text-xs text-[#1f1c24]">
          <CheckCircle2 className="w-4 h-4 text-[#1e3f20] shrink-0" strokeWidth={1.5} />
          <span>
            Your customer profile and cart are secured and scoped exclusively to <strong className="font-medium text-[#000000]">{store.name}</strong>. Cross-device sync keeps your cart available when signed in.
          </span>
        </div>
      </div>
    </AccountLayoutShell>
  );
}
