import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import { Metadata } from "next";
import { cookies } from "next/headers";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { getSessionCustomer, getCustomerOrderDetail } from "@/lib/customer-accounts/service";
import { AccountLayoutShell } from "@/components/customer-account/account-layout-shell";
import Link from "next/link";
import {
  Package,
  ArrowLeft,
  Truck,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  CreditCard,
} from "lucide-react";

export const dynamic = "force-dynamic";

interface OrderDetailPageProps {
  params: Promise<{ storeSlug: string; id: string }>;
}

export async function generateMetadata({ params }: OrderDetailPageProps): Promise<Metadata> {
  const { storeSlug, id } = await params;
  return {
    title: `Order Details #${id.slice(0, 8)} — Customer Account`,
    description: `Track your shipment and view order invoices.`,
  };
}

export default async function CustomerOrderDetailPage({ params }: OrderDetailPageProps) {
  const { storeSlug, id: orderId } = await params;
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
    redirect(`/s/${storeSlug}/account/login?redirect=/s/${storeSlug}/account/orders/${orderId}`);
  }

  const customer = await getSessionCustomer(store.id, sessionToken);
  if (!customer) {
    redirect(`/s/${storeSlug}/account/login?redirect=/s/${storeSlug}/account/orders/${orderId}`);
  }

  // Strict ownership check (ORDER-01)
  const order = await getCustomerOrderDetail(store.id, customer.id, customer.email, orderId);
  if (!order) {
    notFound();
  }

  const { doc: themeDoc } = await getStoreThemeDocument(store.id, supabase);
  const globalSettings = themeDoc.published.globalSettings;

  const items = (order as any).order_items || [];
  const isFulfilled = order.fulfillment_status === "fulfilled";
  const isPaid = order.payment_status === "paid";

  return (
    <AccountLayoutShell
      storeSlug={store.slug}
      storeName={store.name}
      customer={customer}
      globalSettings={globalSettings}
    >
      <div className="space-y-6">
        {/* Top Back Navigation Bar */}
        <div className="flex items-center justify-between">
          <Link
            href={`/s/${storeSlug}/account/orders`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1f1c24] hover:text-[#000000] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to All Orders
          </Link>
          <span className="font-mono text-xs text-neutral-600">
            ID: {order.id}
          </span>
        </div>

        {/* Order Header Summary Card */}
        <div className="bg-[#d6d1dc] rounded-xl border border-neutral-200 p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-neutral-100">
            <div>
              <div className="flex items-center gap-3">
                <h1
                  className="text-xl font-bold text-neutral-900"
                  style={{ fontFamily: globalSettings.typography.headingFont }}
                >
                  Order {order.order_number || order.order_code || "#ORDER"}
                </h1>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                    isFulfilled
                      ? "bg-[#c1d3c1] text-[#1e3f20] border border-[#87a987]"
                      : "bg-[#c1d3c1] text-[#1e3f20] border border-[#87a987]"
                  }`}
                >
                  {order.fulfillment_status || "Processing"}
                </span>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                    isPaid
                      ? "bg-[#c1d3c1] text-[#1e3f20] border border-[#87a987]"
                      : "bg-[#c1d3c1] text-[#1e3f20] border border-[#87a987]"
                  }`}
                >
                  {order.payment_status || "Pending"}
                </span>
              </div>
              <p className="text-xs text-[#1f1c24] mt-1">
                Placed on {new Date(order.created_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
              </p>
            </div>

            {order.tracking_number && (
              <div className="text-left sm:text-right">
                <span className="text-xs text-[#1f1c24] block">Courier tracking</span>
                <span className="font-mono text-[13px] font-semibold text-[#000000] tabular-nums">
                  {order.courier_name || "Courier"} — #{order.tracking_number}
                </span>
                {order.tracking_url && (
                  <a
                    href={order.tracking_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#000000] hover:text-[#1f1c24] mt-1"
                  >
                    Track shipment <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Fulfillment Status Progress Strip */}
          <div className="pt-6">
            <div className="text-xs font-semibold text-[#1f1c24] mb-4">
              Order timeline
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-3 bg-[#c1d3c1] rounded-lg border border-[#87a987] text-[#1e3f20]">
                <CheckCircle2 className="w-4 h-4 mx-auto mb-1 text-[#1e3f20]" strokeWidth={1.5} />
                <span className="font-semibold block">Confirmed</span>
                <span className="text-[11px] text-[#1e3f20]">Order received</span>
              </div>
              <div className={`p-3 rounded-lg border ${isFulfilled ? "bg-[#c1d3c1] border-[#87a987] text-[#1e3f20]" : "bg-[#bbb4c4] border-[#a59cb0] text-[#1f1c24]"}`}>
                <Package className={`w-4 h-4 mx-auto mb-1 ${isFulfilled ? "text-[#1e3f20]" : "text-[#1f1c24]"}`} strokeWidth={1.5} />
                <span className="font-semibold block">Packed</span>
                <span className="text-[11px]">Quality verified</span>
              </div>
              <div className={`p-3 rounded-lg border ${isFulfilled ? "bg-[#c1d3c1] border-[#87a987] text-[#1e3f20]" : "bg-[#bbb4c4] border-[#a59cb0] text-[#1f1c24]"}`}>
                <Truck className={`w-4 h-4 mx-auto mb-1 ${isFulfilled ? "text-[#1e3f20]" : "text-[#1f1c24]"}`} strokeWidth={1.5} />
                <span className="font-semibold block">{isFulfilled ? "Dispatched" : "In transit"}</span>
                <span className="text-[11px]">{order.courier_name || "Courier assigned"}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Order Items Breakdown & Commercial Snapshot */}
        <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] p-6">
          <h2 className="text-[13px] font-semibold text-[#000000] mb-4">
            Items in this order ({items.length})
          </h2>

          <div className="divide-y divide-[#a59cb0]">
            {items.map((item: any) => (
              <div key={item.id} className="py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.product_name}
                      className="w-14 h-14 object-cover rounded-lg border border-[#a59cb0]"
                    />
                  ) : (
                    <div className="w-14 h-14 bg-[#bbb4c4] border border-[#a59cb0] rounded-lg flex items-center justify-center text-[#1f1c24]">
                      <Package className="w-5 h-5" strokeWidth={1.5} />
                    </div>
                  )}
                  <div>
                    <h3 className="text-sm font-semibold text-[#000000]">
                      {item.product_name}
                    </h3>
                    {item.variant_title && (
                      <p className="text-xs text-[#1f1c24]">{item.variant_title}</p>
                    )}
                    <p className="text-xs text-[#1f1c24] mt-0.5 font-mono tabular-nums">
                      Qty {item.quantity} at PKR {Number(item.unit_price).toLocaleString()}
                    </p>
                  </div>
                </div>

                <span className="font-mono text-sm font-semibold text-[#000000] tabular-nums">
                  PKR {Number(item.total_price || item.unit_price * item.quantity).toLocaleString()}
                </span>
              </div>
            ))}
          </div>

          {/* Pricing Summary */}
          <div className="pt-6 border-t border-[#a59cb0] space-y-2 text-xs">
            <div className="flex justify-between text-[#1f1c24]">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums text-[#000000]">PKR {Number(order.subtotal || order.total_price).toLocaleString()}</span>
            </div>
            {Number(order.discount_amount) > 0 && (
              <div className="flex justify-between text-[#1e3f20]">
                <span>Discounts</span>
                <span className="font-mono tabular-nums">-PKR {Number(order.discount_amount).toLocaleString()}</span>
              </div>
            )}
            <div className="flex justify-between text-[#1f1c24]">
              <span>Shipping fee</span>
              <span className="font-mono tabular-nums text-[#000000]">
                {Number(order.shipping_fee) > 0 ? `PKR ${Number(order.shipping_fee).toLocaleString()}` : "Free delivery"}
              </span>
            </div>
            <div className="flex justify-between text-[15px] font-semibold text-[#000000] pt-3 border-t border-[#a59cb0]">
              <span>Total paid / due</span>
              <span className="font-mono text-[#000000] tabular-nums">
                PKR {Number(order.total_price).toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        {/* Delivery & Payment Snapshots Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Shipping Address Snapshot */}
        <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] p-6">
            <div className="flex items-center gap-2 mb-3 text-[#000000]">
              <MapPin className="w-4 h-4 text-[#1f1c24]" strokeWidth={1.5} />
              <h3 className="text-[13px] font-semibold">
                Delivery address
              </h3>
            </div>
            <div className="text-xs text-[#1f1c24] space-y-1">
              <p className="font-semibold text-[#000000]">{order.customer_name}</p>
              <p>{order.shipping_address}</p>
              <p>{order.city}, {order.province || ""} {order.postal_code || ""}</p>
              {order.customer_phone && <p className="text-[#3d3745]">Phone: {order.customer_phone}</p>}
            </div>
          </div>

          {/* Payment Snapshot */}
        <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] p-6">
            <div className="flex items-center gap-2 mb-3 text-[#000000]">
              <CreditCard className="w-4 h-4 text-[#1f1c24]" strokeWidth={1.5} />
              <h3 className="text-[13px] font-semibold">
                Payment method
              </h3>
            </div>
            <div className="text-xs text-[#1f1c24] space-y-1">
              <p className="font-semibold text-[#000000] capitalize">
                {order.payment_method?.replace(/_/g, " ") || "Cash on Delivery"}
              </p>
              <p className="text-[#1f1c24]">
                Payment status: <strong className="font-medium text-[#000000] capitalize">{order.payment_status || "Pending"}</strong>
              </p>
              {order.order_notes && (
                <p className="text-[#1f1c24] pt-2 border-t border-[#a59cb0]">
                  Notes: &quot;{order.order_notes}&quot;
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </AccountLayoutShell>
  );
}
