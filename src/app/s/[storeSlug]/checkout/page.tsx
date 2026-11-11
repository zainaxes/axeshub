import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { cookies } from "next/headers";
import { CheckoutFunnel } from "@/components/shopify-core-upgrade/checkout/CheckoutFunnel";
import { getPaymentSettingsData } from "@/app/dashboard/settings/checkout-actions";
import { getSessionCustomer, getCustomerAddresses } from "@/lib/customer-accounts/service";

export const dynamic = "force-dynamic";

interface CheckoutPageProps {
  params: Promise<{ storeSlug: string }>;
}

export async function generateMetadata({ params }: CheckoutPageProps): Promise<Metadata> {
  const { storeSlug } = await params;
  const supabase = await createStorefrontClient();

  const { data: store } = await supabase
    .from("stores")
    .select("name")
    .eq("slug", storeSlug)
    .maybeSingle();

  const brandName = store?.name || "Store";

  return {
    title: `Checkout — ${brandName}`,
    description: `Complete your purchase securely at ${brandName}.`,
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default async function LiveStorefrontCheckoutPage({ params }: CheckoutPageProps) {
  const { storeSlug } = await params;
  const supabase = await createStorefrontClient();

  const { data: store } = await supabase
    .from("stores")
    .select("id, name, slug, currency, theme_config")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) {
    notFound();
  }

  const tc = (store.theme_config || {}) as Record<string, any>;
  const storeCurrency = String(
    (store as any).currency || tc.general_settings?.currency || "PKR"
  ).toUpperCase();
  const rawShipping = tc.shipping || {};
  const shippingConfig = {
    deliveryFee:
      rawShipping.deliveryFee !== undefined ? Math.max(0, Number(rawShipping.deliveryFee) || 0) : 250,
    freeShippingEnabled:
      rawShipping.freeShippingEnabled !== undefined ? Boolean(rawShipping.freeShippingEnabled) : true,
    freeShippingThreshold:
      rawShipping.freeShippingThreshold !== null && rawShipping.freeShippingThreshold !== undefined
        ? Number(rawShipping.freeShippingThreshold)
        : 3000,
    estimatedDays: String(rawShipping.estimatedDays || "2-4 Business Days"),
  };

  const paymentData = await getPaymentSettingsData(store.id);

  // Optional signed-in customer autofill
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get("zd_customer_session")?.value;
  let initialCustomer = undefined;
  if (sessionToken) {
    const customer = await getSessionCustomer(store.id, sessionToken);
    if (customer) {
      const addresses = await getCustomerAddresses(store.id, customer.id);
      const defaultAddr = addresses.find((a) => a.is_default) || addresses[0];
      const nameParts = (customer.name || "").trim().split(/\s+/);
      initialCustomer = {
        email: customer.email || "",
        firstName: defaultAddr?.first_name || nameParts[0] || "",
        lastName: defaultAddr?.last_name || nameParts.slice(1).join(" ") || "",
        phone: defaultAddr?.phone || customer.phone || "",
        address: defaultAddr?.address1 || customer.shipping_address || "",
        city: defaultAddr?.city || "",
        postalCode: defaultAddr?.postal_code || "",
      };
    }
  }

  return (
    <div className="min-h-screen bg-[#f6f6f7]">
      <CheckoutFunnel
        storeSlug={store.slug}
        storeName={store.name}
        currencySymbol={storeCurrency}
        shippingConfig={shippingConfig}
        manualMethods={paymentData.manualMethods}
        initialCustomer={initialCustomer}
      />
    </div>
  );
}
