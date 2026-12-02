import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { StorefrontConciergeWidget } from "@/components/agent/StorefrontConciergeWidget";

export const dynamic = "force-dynamic";

export default async function PublicStorefrontConciergePage({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = await params;
  const admin = createAdminClient();
  const { data: store } = await admin
    .from("stores")
    .select("id, name, slug")
    .eq("slug", storeSlug.trim().toLowerCase())
    .maybeSingle();

  if (!store) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-[#FAFAFA] flex items-center justify-center p-4">
      <div className="w-full max-w-md h-[640px]">
        <StorefrontConciergeWidget
          storeSlug={store.slug}
          storeName={store.name}
          embedded
          defaultOpen
        />
      </div>
    </main>
  );
}
