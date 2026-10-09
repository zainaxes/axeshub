import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import { Metadata } from "next";
import { cookies } from "next/headers";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { getSessionCustomer } from "@/lib/customer-accounts/service";
import { AccountLayoutShell } from "@/components/customer-account/account-layout-shell";
import { ProfileClient } from "./profile-client";

export const dynamic = "force-dynamic";

interface ProfilePageProps {
  params: Promise<{ storeSlug: string }>;
}

export async function generateMetadata({ params }: ProfilePageProps): Promise<Metadata> {
  const { storeSlug } = await params;
  return {
    title: `Profile & Security — Customer Account`,
    description: `Manage contact details and communication consent.`,
  };
}

export default async function CustomerProfilePage({ params }: ProfilePageProps) {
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
    redirect(`/s/${storeSlug}/account/login?redirect=/s/${storeSlug}/account/profile`);
  }

  const customer = await getSessionCustomer(store.id, sessionToken);
  if (!customer) {
    redirect(`/s/${storeSlug}/account/login?redirect=/s/${storeSlug}/account/profile`);
  }

  const { doc: themeDoc } = await getStoreThemeDocument(store.id, supabase);
  const globalSettings = themeDoc.published.globalSettings;

  return (
    <AccountLayoutShell
      storeSlug={store.slug}
      storeName={store.name}
      customer={customer}
      globalSettings={globalSettings}
    >
      <ProfileClient
        storeSlug={store.slug}
        customer={customer}
        globalSettings={globalSettings}
      />
    </AccountLayoutShell>
  );
}
