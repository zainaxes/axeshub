import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import { Metadata } from "next";
import { cookies } from "next/headers";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { getSessionCustomer, getCustomerAddresses } from "@/lib/customer-accounts/service";
import { AccountLayoutShell } from "@/components/customer-account/account-layout-shell";
import { AddressesClient } from "./addresses-client";

export const dynamic = "force-dynamic";

interface AddressesPageProps {
  params: Promise<{ storeSlug: string }>;
}

export async function generateMetadata({ params }: AddressesPageProps): Promise<Metadata> {
  const { storeSlug } = await params;
  return {
    title: `Address Book — Customer Account`,
    description: `Manage saved shipping addresses for express checkout.`,
  };
}

export default async function CustomerAddressesPage({ params }: AddressesPageProps) {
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
    redirect(`/s/${storeSlug}/account/login?redirect=/s/${storeSlug}/account/addresses`);
  }

  const customer = await getSessionCustomer(store.id, sessionToken);
  if (!customer) {
    redirect(`/s/${storeSlug}/account/login?redirect=/s/${storeSlug}/account/addresses`);
  }

  const [initialAddresses, { doc: themeDoc }] = await Promise.all([
    getCustomerAddresses(store.id, customer.id),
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
      <AddressesClient
        storeId={store.id}
        storeSlug={store.slug}
        initialAddresses={initialAddresses}
        globalSettings={globalSettings}
      />
    </AccountLayoutShell>
  );
}
