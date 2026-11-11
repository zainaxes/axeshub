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
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[#1a1917]">Categories</h1>
        <p className="text-xs text-[#5c5952] mt-0.5">Organize products into storefront collections and display order.</p>
      </div>
      <CategoryList categories={categoriesWithCount} />
    </div>
  );
}
