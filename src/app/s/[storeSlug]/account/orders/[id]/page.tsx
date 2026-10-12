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
            className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-600 hover:text-neutral-950 uppercase tracking-wider transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to All Orders
          </Link>
          <span className="font-mono text-xs text-neutral-600">
            ID: {order.id}
          </span>
        </div>

        {/* Order Header Summary Card */}
        <div className="bg-white rounded-xl border border-neutral-200 p-6 shadow-xs">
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
                  className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-bold uppercase tracking-wider ${
                    isFulfilled
                      ? "bg-neutral-100 text-neutral-800 border border-neutral-300"
                      : "bg-amber-50 text-amber-700 border border-amber-200"
                  }`}
                >
                  {order.fulfillment_status || "Processing"}
                </span>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-bold uppercase tracking-wider ${
                    isPaid
                      ? "bg-blue-50 text-blue-700 border border-blue-200"
                      : "bg-neutral-100 text-neutral-700 border border-neutral-200"
                  }`}
                >
                  {order.payment_status || "Pending"}
                </span>
              </div>
              <p className="text-xs text-neutral-500 mt-1">
                Placed on {new Date(order.created_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
              </p>
            </div>

            {order.tracking_number && (
              <div className="text-left sm:text-right">
                <span className="text-xs text-neutral-500 block">Courier Tracking</span>
                <span className="font-mono text-sm font-bold text-neutral-900">
                  {order.courier_name || "Courier"} • #{order.tracking_number}
                </span>
                {order.tracking_url && (
                  <a
                    href={order.tracking_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-neutral-900 hover:text-neutral-800 mt-1"
                  >
                    Track Shipment <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Fulfillment Status Progress Strip */}
          <div className="pt-6">
            <div className="text-xs font-bold text-neutral-500 uppercase tracking-wider mb-4">
              Order Timeline
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-3 bg-neutral-100 rounded-lg border border-neutral-300 text-neutral-900">
                <CheckCircle2 className="w-4 h-4 mx-auto mb-1 text-neutral-900" />
                <span className="font-bold block">Confirmed</span>
                <span className="text-[10px] text-neutral-900">Order Received</span>
              </div>
              <div className={`p-3 rounded-lg border ${isFulfilled ? "bg-neutral-100 border-neutral-300 text-neutral-900" : "bg-neutral-50 border-neutral-200 text-neutral-600"}`}>
                <Package className="w-4 h-4 mx-auto mb-1 text-neutral-500" />
                <span className="font-bold block">Packed</span>
                <span className="text-[10px] text-neutral-500">Quality Verified</span>
              </div>
              <div className={`p-3 rounded-lg border ${isFulfilled ? "bg-neutral-100 border-neutral-300 text-neutral-900" : "bg-neutral-50 border-neutral-200 text-neutral-600"}`}>
                <Truck className="w-4 h-4 mx-auto mb-1 text-neutral-500" />
                <span className="font-bold block">{isFulfilled ? "Dispatched" : "In Transit"}</span>
                <span className="text-[10px] text-neutral-500">{order.courier_name || "Courier Assigned"}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Order Items Breakdown & Commercial Snapshot */}
        <div className="bg-white rounded-xl border border-neutral-200 p-6 shadow-xs">
          <h2 className="text-sm font-bold text-neutral-900 uppercase tracking-wider mb-4">
            Items in this Order ({items.length})
          </h2>

          <div className="divide-y divide-neutral-100">
            {items.map((item: any) => (
              <div key={item.id} className="py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.product_name}
                      className="w-14 h-14 object-cover rounded-lg border border-neutral-200"
                    />
                  ) : (
                    <div className="w-14 h-14 bg-neutral-100 rounded-lg flex items-center justify-center text-neutral-600">
                      <Package className="w-6 h-6" />
                    </div>
                  )}
                  <div>
                    <h3 className="text-sm font-bold text-neutral-900">
                      {item.product_name}
                    </h3>
                    {item.variant_title && (
                      <p className="text-xs text-neutral-500">{item.variant_title}</p>
                    )}
                    <p className="text-xs text-neutral-600 mt-0.5">
                      Qty: {item.quantity} × Rs {Number(item.unit_price).toLocaleString()}
                    </p>
                  </div>
                </div>

                <span className="font-mono text-sm font-bold text-neutral-900">
                  Rs {Number(item.total_price || item.unit_price * item.quantity).toLocaleString()} PKR
                </span>
              </div>
            ))}
          </div>

          {/* Pricing Summary */}
          <div className="pt-6 border-t border-neutral-200 space-y-2 text-xs">
            <div className="flex justify-between text-neutral-600">
              <span>Subtotal</span>
              <span className="font-mono">Rs {Number(order.subtotal || order.total_price).toLocaleString()} PKR</span>
            </div>
            {Number(order.discount_amount) > 0 && (
              <div className="flex justify-between text-neutral-900">
                <span>Discounts</span>
                <span className="font-mono">-Rs {Number(order.discount_amount).toLocaleString()} PKR</span>
              </div>
            )}
            <div className="flex justify-between text-neutral-600">
              <span>Shipping Fee</span>
              <span className="font-mono">
                {Number(order.shipping_fee) > 0 ? `Rs ${Number(order.shipping_fee).toLocaleString()} PKR` : "Free Delivery"}
              </span>
            </div>
            <div className="flex justify-between text-base font-bold text-neutral-900 pt-3 border-t border-neutral-100">
              <span>Total Paid / Due</span>
              <span className="font-mono text-neutral-900">
                Rs {Number(order.total_price).toLocaleString()} PKR
              </span>
            </div>
          </div>
        </div>

        {/* Delivery & Payment Snapshots Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Shipping Address Snapshot */}
          <div className="bg-white rounded-xl border border-neutral-200 p-6 shadow-xs">
            <div className="flex items-center gap-2 mb-3 text-neutral-900">
              <MapPin className="w-4 h-4 text-neutral-500" />
              <h3 className="text-xs font-bold uppercase tracking-wider">
                Delivery Address
              </h3>
            </div>
            <div className="text-xs text-neutral-600 space-y-1">
              <p className="font-bold text-neutral-900">{order.customer_name}</p>
              <p>{order.shipping_address}</p>
              <p>{order.city}, {order.province || ""} {order.postal_code || ""}</p>
              {order.customer_phone && <p className="text-neutral-500">Phone: {order.customer_phone}</p>}
            </div>
          </div>

          {/* Payment Snapshot */}
          <div className="bg-white rounded-xl border border-neutral-200 p-6 shadow-xs">
            <div className="flex items-center gap-2 mb-3 text-neutral-900">
              <CreditCard className="w-4 h-4 text-neutral-500" />
              <h3 className="text-xs font-bold uppercase tracking-wider">
                Payment Method
              </h3>
            </div>
            <div className="text-xs text-neutral-600 space-y-1">
              <p className="font-bold text-neutral-900 capitalize">
                {order.payment_method?.replace(/_/g, " ") || "Cash on Delivery"}
              </p>
              <p className="text-neutral-500">
                Payment status: <strong className="text-neutral-800 capitalize">{order.payment_status || "Pending"}</strong>
              </p>
              {order.order_notes && (
                <p className="text-neutral-500 pt-2 border-t border-neutral-100">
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
