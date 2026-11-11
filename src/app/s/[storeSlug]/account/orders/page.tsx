import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import { Metadata } from "next";
import { cookies } from "next/headers";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { getSessionCustomer, getCustomerOrders } from "@/lib/customer-accounts/service";
import { AccountLayoutShell } from "@/components/customer-account/account-layout-shell";
import Link from "next/link";
import { Package, ExternalLink, Clock, ChevronRight } from "lucide-react";

export const dynamic = "force-dynamic";

interface OrdersPageProps {
  params: Promise<{ storeSlug: string }>;
}

export async function generateMetadata({ params }: OrdersPageProps): Promise<Metadata> {
  const { storeSlug } = await params;
  const supabase = await createStorefrontClient();
  const { data: store } = await supabase.from("stores").select("name").eq("slug", storeSlug).maybeSingle();

  return {
    title: `Order History — ${store?.name || "Store"} Account`,
    description: `Track past orders and check fulfillment status at ${store?.name || "Store"}.`,
  };
}

export default async function CustomerOrdersPage({ params }: OrdersPageProps) {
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

  if (!sessionToken) {
    redirect(`/s/${storeSlug}/account/login?redirect=/s/${storeSlug}/account/orders`);
  }

  const customer = await getSessionCustomer(store.id, sessionToken);
  if (!customer) {
    redirect(`/s/${storeSlug}/account/login?redirect=/s/${storeSlug}/account/orders`);
  }

  const [orders, { doc: themeDoc }] = await Promise.all([
    getCustomerOrders(store.id, customer.id, customer.email),
    getStoreThemeDocument(store.id, supabase),
  ]);

  const globalSettings = themeDoc.published.globalSettings;

  return (
    <AccountLayoutShell
      storeSlug={store.slug}
      storeName={store.name}
      customer={customer}
      globalSettings={globalSettings}
    >
      <div className="bg-[#d6d1dc] rounded-xl border border-neutral-200 shadow-xs overflow-hidden">
        <div className="p-6 border-b border-neutral-200 flex items-center justify-between">
          <div>
            <h2
              className="text-lg font-bold text-neutral-900"
              style={{ fontFamily: globalSettings.typography.headingFont }}
            >
              Order History
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Review and track all your orders placed with {store.name}.
            </p>
          </div>
          <span className="text-xs font-bold text-neutral-500 bg-neutral-100 px-2.5 py-1 rounded-full">
            {orders.length} Total Orders
          </span>
        </div>

        {orders.length > 0 ? (
          <div className="divide-y divide-neutral-200">
            {orders.map((order) => {
              const isFulfilled = order.fulfillment_status === "fulfilled";
              const isPaid = order.payment_status === "paid";

              return (
                <div key={order.id} className="p-6 hover:bg-neutral-50/50 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                    <div>
                      <div className="flex items-center gap-3">
                        <Link
                          href={`/s/${storeSlug}/account/orders/${order.id}`}
                          className="font-mono text-base font-bold text-neutral-900 hover:underline"
                        >
                          {order.order_number || order.order_code || "#ORDER"}
                        </Link>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium capitalize ${
                            isFulfilled
                              ? "bg-[#c1d3c1] text-[#1e3f20] border border-[#87a987]"
                              : "bg-[#c1d3c1] text-[#1e3f20] border border-[#87a987]"
                          }`}
                        >
                          {order.fulfillment_status || "Processing"}
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium capitalize ${
                            isPaid
                              ? "bg-[#c1d3c1] text-[#1e3f20] border border-[#87a987]"
                              : "bg-[#c1d3c1] text-[#1e3f20] border border-[#87a987]"
                          }`}
                        >
                          {order.payment_status || "Pending"}
                        </span>
                      </div>
                      <p className="text-xs text-[#1f1c24] mt-1">
                        Placed on {new Date(order.created_at).toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </p>
                    </div>

                    <div className="text-left sm:text-right">
                      <span className="font-mono text-[15px] font-semibold text-[#000000] tabular-nums">
                        PKR {Number(order.total_price).toLocaleString()}
                      </span>
                      <p className="text-xs text-[#1f1c24] mt-0.5 capitalize">
                        {order.payment_method?.replace(/_/g, " ") || "Cash on Delivery"}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#a59cb0] text-xs">
                    <div className="text-[#1f1c24]">
                      {order.courier_name && (
                        <span>
                          Courier: <strong className="font-medium text-[#000000]">{order.courier_name}</strong>
                          {order.tracking_number && ` — Tracking #${order.tracking_number}`}
                        </span>
                      )}
                    </div>

                    <Link
                      href={`/s/${storeSlug}/account/orders/${order.id}`}
                      className="inline-flex items-center gap-1.5 font-medium text-[#000000] hover:text-[#1f1c24] transition-colors text-xs"
                    >
                      View order details
                      <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-12 text-center">
            <Package className="w-8 h-8 text-[#3d3745] mx-auto mb-3" strokeWidth={1.5} />
            <h3 className="text-sm font-semibold text-[#000000]">No orders placed yet</h3>
            <p className="text-xs text-[#1f1c24] mt-1 max-w-sm mx-auto leading-relaxed">
              When you purchase items from {store.name}, your tracking updates and invoices will appear here.
            </p>
            <Link
              href={`/s/${storeSlug}/shop`}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 text-[13px] font-medium text-[#e1dde7] rounded-lg transition-colors hover:opacity-90"
              style={{ backgroundColor: globalSettings.colors.primary || "#1a1917" }}
            >
              Start shopping
            </Link>
          </div>
        )}
      </div>
    </AccountLayoutShell>
  );
}
