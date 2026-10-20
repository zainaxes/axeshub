import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { ProductControlPane } from "@/components/shopify-core-upgrade";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {

  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const client = await getScopedClient(ctx.isSuperAdmin);

  // Fetch categories
  const { data: categories } = await client
    .from("categories")
    .select("*")
    .eq("store_id", ctx.storeId)
    .order("sort_order");

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#202223]">Add product</h1>
      <ProductControlPane categories={categories ?? []} mode="create" />
    </div>
  );
}
