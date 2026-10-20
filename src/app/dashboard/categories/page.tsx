import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { CategoryList } from "@/components/category-list";
import { redirect } from "next/navigation";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Categories",
  description: "Organize products into collections and hierarchical categories.",
};

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Fetch categories with product counts in a single PostgREST join query
  const { data: categories } = await supabase
    .from("categories")
    .select("*, products(count)")
    .eq("store_id", ctx.storeId)
    .order("sort_order");

  const categoriesWithCount = (categories ?? []).map((cat: any) => ({
    ...cat,
    productCount: (cat.products as { count: number }[] | undefined)?.[0]?.count ?? 0,
  }));

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-6">Categories</h1>
      <CategoryList categories={categoriesWithCount} />
    </div>
  );
}
