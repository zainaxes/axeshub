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
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-amber-100 flex items-center justify-center shrink-0 text-amber-700">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-amber-900">
                  You have {cartLines.length} item{cartLines.length > 1 ? "s" : ""} waiting in your cart
                </h2>
                <p className="text-xs text-amber-700 mt-0.5">
                  Synchronized across your devices • Subtotal: Rs {Number(cartSubtotal).toLocaleString()} PKR
                </p>
              </div>
            </div>
            <Link
              href={`/s/${storeSlug}/cart`}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-900 text-white text-xs font-bold uppercase tracking-wider rounded-lg hover:bg-amber-950 transition-colors self-start sm:self-auto"
            >
              Resume Cart
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {/* Quick Summary Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Recent Order Card */}
          <div className="bg-white rounded-xl border border-neutral-200 p-6 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-neutral-500" />
                <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wide">
                  Most Recent Order
                </h3>
              </div>
              <Link
                href={`/s/${storeSlug}/account/orders`}
                className="text-xs font-semibold text-neutral-500 hover:text-neutral-900"
              >
                View all ({orders.length})
              </Link>
            </div>

            {recentOrder ? (
              <div className="pt-4 space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="font-mono text-sm font-bold text-neutral-900">
                      {recentOrder.order_number || recentOrder.order_code || "#ORDER"}
                    </span>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Placed on {new Date(recentOrder.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                      recentOrder.fulfillment_status === "fulfilled"
                        ? "bg-neutral-100 text-neutral-800 border border-neutral-300"
                        : "bg-blue-50 text-blue-700 border border-blue-200"
                    }`}
                  >
                    {recentOrder.fulfillment_status || "Processing"}
                  </span>
                </div>

                <div className="pt-2 flex justify-between items-center text-xs">
                  <span className="text-neutral-500">Total Price</span>
                  <span className="font-mono font-bold text-neutral-900">
                    Rs {Number(recentOrder.total_price).toLocaleString()} PKR
                  </span>
                </div>

                <Link
                  href={`/s/${storeSlug}/account/orders/${recentOrder.id}`}
                  className="mt-2 block w-full text-center py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 text-xs font-bold uppercase tracking-wider rounded-lg transition-colors"
                >
                  Order Details & Tracking
                </Link>
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-neutral-500">
                <Clock className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
                No orders placed yet.
              </div>
            )}
          </div>

          {/* Default Address Summary Card */}
          <div className="bg-white rounded-xl border border-neutral-200 p-6 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-neutral-500" />
                <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wide">
                  Default Address
                </h3>
              </div>
              <Link
                href={`/s/${storeSlug}/account/addresses`}
                className="text-xs font-semibold text-neutral-500 hover:text-neutral-900"
              >
                Manage ({addresses.length})
              </Link>
            </div>

            {defaultAddress ? (
              <div className="pt-4 space-y-2 text-xs text-neutral-600">
                <p className="font-bold text-neutral-900 text-sm">
                  {defaultAddress.first_name} {defaultAddress.last_name}
                </p>
                <p>{defaultAddress.address1}</p>
                {defaultAddress.address2 && <p>{defaultAddress.address2}</p>}
                <p>
                  {defaultAddress.city}, {defaultAddress.province || ""} {defaultAddress.postal_code || ""}
                </p>
                <p>{defaultAddress.country}</p>
                {defaultAddress.phone && <p className="text-neutral-500">Phone: {defaultAddress.phone}</p>}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-neutral-500">
                <MapPin className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
                No saved address yet.
                <Link
                  href={`/s/${storeSlug}/account/addresses`}
                  className="mt-3 block text-neutral-950 font-bold underline"
                >
                  Add a delivery address
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Security & Multi-Tenant Isolation Guarantee Card */}
        <div className="bg-white rounded-xl border border-neutral-200 p-5 shadow-xs flex items-center gap-3 text-xs text-neutral-500">
          <CheckCircle2 className="w-5 h-5 text-neutral-900 shrink-0" />
          <span>
            Your customer profile and cart are secured and scoped exclusively to <strong>{store.name}</strong>. Cross-device sync ensures seamless cart recovery when signed in.
          </span>
        </div>
      </div>
    </AccountLayoutShell>
  );
}
