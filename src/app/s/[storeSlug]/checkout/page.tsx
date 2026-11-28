import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { cookies } from "next/headers";
import { CheckoutFunnel } from "@/components/shopify-core-upgrade/checkout/CheckoutFunnel";
import { getPaymentSettingsData } from "@/app/dashboard/settings/checkout-actions";
import { getSessionCustomer, getCustomerAddresses } from "@/lib/customer-accounts/service";

import { resolvePublicImageUrl } from "@/lib/storage";

export const dynamic = "force-dynamic";

interface CheckoutPageProps {
  params: Promise<{ storeSlug: string }>;
  searchParams: Promise<{ product_id?: string; variant_id?: string; qty?: string }>;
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

export default async function LiveStorefrontCheckoutPage({ params, searchParams }: CheckoutPageProps) {
  const { storeSlug } = await params;
  const query = await searchParams;
  const supabase = await createStorefrontClient();

  const { data: store } = await supabase
    .from("stores")
    .select("id, name, slug, theme_config")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) {
    notFound();
  }

  const tc = (store.theme_config || {}) as Record<string, any>;
  const storeCurrency = String(
    tc.general_settings?.currency || tc.currency || "PKR"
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

  // Optional headless direct checkout item (?product_id=...&variant_id=...&qty=...)
  let initialItems: any[] | undefined = undefined;
  if (query.product_id) {
    const { data: prod } = await supabase
      .from("products")
      .select("id, name, price, sale_price, product_images(storage_path, sort_order), product_variants(id, name)")
      .eq("id", query.product_id)
      .eq("store_id", store.id)
      .eq("status", "published")
      .maybeSingle();

    if (prod) {
      const imgs = ((prod.product_images as any[]) || []).sort((a, b) => a.sort_order - b.sort_order);
      const imageUrl = imgs[0]?.storage_path ? resolvePublicImageUrl(imgs[0].storage_path, supabase) : undefined;
      const variants = (prod.product_variants as any[]) || [];
      const matchedVariant = query.variant_id
        ? variants.find((v) => v.id === query.variant_id)
        : variants[0];
      const qty = Math.max(1, parseInt(query.qty || "1", 10) || 1);
      const unitPrice = prod.sale_price != null && Number(prod.sale_price) < Number(prod.price)
        ? Number(prod.sale_price)
        : Number(prod.price);

      initialItems = [
        {
          id: matchedVariant ? `${prod.id}-${matchedVariant.id}` : prod.id,
          productId: prod.id,
          variantId: matchedVariant?.id,
          name: prod.name,
          variant: matchedVariant?.name,
          price: unitPrice,
          quantity: qty,
          imageUrl,
        },
      ];
    }
  }

  return (
    <div className="min-h-screen bg-[#f6f6f7]">
      <CheckoutFunnel
        storeSlug={store.slug}
        storeName={store.name}
        initialItems={initialItems}
        currencySymbol={storeCurrency}
        shippingConfig={shippingConfig}
        manualMethods={paymentData.manualMethods}
        initialCustomer={initialCustomer}
      />
    </div>
  );
}
