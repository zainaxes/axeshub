import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import { Metadata } from "next";
import { cookies } from "next/headers";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { getSessionCustomer } from "@/lib/customer-accounts/service";
import { AccountLayoutShell } from "@/components/customer-account/account-layout-shell";
import Link from "next/link";
import { Heart, ShoppingBag, ArrowRight } from "lucide-react";

export const dynamic = "force-dynamic";

interface SavedItemsPageProps {
  params: Promise<{ storeSlug: string }>;
}

export async function generateMetadata({ params }: SavedItemsPageProps): Promise<Metadata> {
  const { storeSlug } = await params;
  return {
    title: `Saved Items & Wishlist — Customer Account`,
    description: `View items saved for later purchase.`,
  };
}

export default async function CustomerSavedItemsPage({ params }: SavedItemsPageProps) {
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
    redirect(`/s/${storeSlug}/account/login?redirect=/s/${storeSlug}/account/saved-items`);
  }

  const customer = await getSessionCustomer(store.id, sessionToken);
  if (!customer) {
    redirect(`/s/${storeSlug}/account/login?redirect=/s/${storeSlug}/account/saved-items`);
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
      <div className="bg-white rounded-xl border border-neutral-200 p-8 text-center shadow-xs">
        <div className="w-12 h-12 rounded-full bg-rose-50 flex items-center justify-center mx-auto mb-4 text-rose-500">
          <Heart className="w-6 h-6" />
        </div>
        <h2
          className="text-lg font-bold text-neutral-900"
          style={{ fontFamily: globalSettings.typography.headingFont }}
        >
          Your Saved Wishlist
        </h2>
        <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
          Save your favorite products while browsing {store.name} to quickly retrieve and purchase them later.
        </p>

        <Link
          href={`/s/${storeSlug}/products`}
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white rounded-lg transition-colors"
          style={{ backgroundColor: globalSettings.colors.primary }}
        >
          <ShoppingBag className="w-4 h-4" />
          Explore Store Catalog
        </Link>
      </div>
    </AccountLayoutShell>
  );
}
