import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import { Metadata } from "next";
import { cookies } from "next/headers";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { getSessionCustomer } from "@/lib/customer-accounts/service";
import { AccountLayoutShell } from "@/components/customer-account/account-layout-shell";
import Link from "next/link";
import { Heart, ShoppingBag } from "lucide-react";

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
      <div className="bg-[#fdfcf9] rounded-xl border border-[#e4e2da] p-8 text-center">
        <div className="w-11 h-11 rounded-lg bg-[#efeee8] border border-[#e4e2da] flex items-center justify-center mx-auto mb-4 text-[#1a1917]">
          <Heart className="w-5 h-5" strokeWidth={1.5} />
        </div>
        <h2
          className="text-lg font-semibold tracking-tight text-[#1a1917]"
          style={{ fontFamily: globalSettings.typography.headingFont }}
        >
          Your saved items
        </h2>
        <p className="text-[13px] text-[#5c5952] mt-1.5 max-w-sm mx-auto leading-relaxed">
          Save products while browsing {store.name} to retrieve and purchase them later.
        </p>

        <Link
          href={`/s/${storeSlug}/products`}
          className="mt-6 inline-flex items-center gap-2 px-4 py-2.5 text-[13px] font-medium text-[#fdfcf9] rounded-lg transition-colors hover:opacity-90"
          style={{ backgroundColor: globalSettings.colors.primary || "#1a1917" }}
        >
          <ShoppingBag className="w-4 h-4" strokeWidth={1.5} />
          Browse catalog
        </Link>
      </div>
    </AccountLayoutShell>
  );
}
