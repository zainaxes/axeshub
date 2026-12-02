import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { ProductControlPane } from "@/components/shopify-core-upgrade";
import { GeminiCopyGenerator } from "@/components/products/GeminiCopyGenerator";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {

  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const client = await getScopedClient(ctx.isSuperAdmin);

  // Fetch categories and store currency
  const [{ data: categories }, { data: storeRow }] = await Promise.all([
    client.from("categories").select("*").eq("store_id", ctx.storeId).order("sort_order"),
    client.from("stores").select("theme_config").eq("id", ctx.storeId).maybeSingle(),
  ]);

  const currencyCode = String(
    (storeRow as any)?.theme_config?.general_settings?.currency ||
      (storeRow as any)?.theme_config?.currency ||
      "PKR"
  ).toUpperCase();

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold tracking-tight text-[#000000]">Add product</h1>
      <GeminiCopyGenerator />
      <ProductControlPane categories={categories ?? []} mode="create" currencyCode={currencyCode} />
    </div>
  );
}
