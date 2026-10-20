import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { LoginFormClient } from "./login-form-client";

export const dynamic = "force-dynamic";

interface LoginPageProps {
  params: Promise<{ storeSlug: string }>;
  searchParams: Promise<{ redirect?: string }>;
}

export async function generateMetadata({ params }: LoginPageProps): Promise<Metadata> {
  const { storeSlug } = await params;
  const supabase = await createStorefrontClient();

  const { data: store } = await supabase
    .from("stores")
    .select("name")
    .eq("slug", storeSlug)
    .maybeSingle();

  return {
    title: `Sign In — ${store?.name || "Store"} Account`,
    description: `Sign in to your customer account at ${store?.name || "Store"} to access saved addresses, orders, and synchronized cart.`,
  };
}

import { CustomerAuthExperience } from "@/components/customer-account/CustomerAuthExperience";

export default async function CustomerLoginPage({ params, searchParams }: LoginPageProps) {
  const { storeSlug } = await params;
  const { redirect: redirectUrl } = await searchParams;
  const supabase = await createStorefrontClient();

  const { data: store } = await supabase
    .from("stores")
    .select("id, name, slug")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) notFound();

  const { doc: themeDoc } = await getStoreThemeDocument(store.id, supabase);
  const globalSettings = themeDoc.published.globalSettings;

  return (
    <CustomerAuthExperience
      storeId={store.id}
      storeSlug={store.slug}
      storeName={store.name}
      globalSettings={globalSettings}
      redirectUrl={redirectUrl || `/s/${store.slug}/account`}
    />
  );
}
