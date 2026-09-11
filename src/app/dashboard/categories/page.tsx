import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { CategoryList } from "@/components/category-list";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const { data: categories } = await supabase
    .from("categories")
    .select("*")
    .eq("store_id", ctx.storeId)
    .order("sort_order");

  // Fetch product counts for each category
  const { data: allStoreProducts } = await supabase
    .from("products")
    .select("category_id")
    .eq("store_id", ctx.storeId);

  const countMap = (allStoreProducts ?? []).reduce<Record<string, number>>((acc, p) => {
    if (p.category_id) {
      acc[p.category_id] = (acc[p.category_id] || 0) + 1;
    }
    return acc;
  }, {});

  const categoriesWithCount = (categories ?? []).map((cat) => ({
    ...cat,
    productCount: countMap[cat.id] ?? 0,
  }));

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-6">Categories</h1>
      <CategoryList categories={categoriesWithCount} />
    </div>
  );
}
