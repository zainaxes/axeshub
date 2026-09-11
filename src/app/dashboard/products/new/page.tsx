import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { ProductForm } from "@/components/product-form";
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
    <div>
      <h1 className="text-2xl font-semibold mb-6">Add product</h1>
      <ProductForm categories={categories ?? []} mode="create" />
    </div>
  );
}
