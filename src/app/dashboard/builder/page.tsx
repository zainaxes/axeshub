import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentStoreContext } from "@/lib/current-store";
import { GrapesStudio } from "@/components/admin/page-builder/GrapesStudio";

export const metadata: Metadata = {
  title: "Page Builder & Axes Agent — Axes Hub",
  description: "Unconstrained visual page builder, raw code editor, and Axes Agent store builder.",
};

export const dynamic = "force-dynamic";

export default async function DashboardBuilderPage({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string }>;
}) {
  const ctx = await getCurrentStoreContext();
  if (!ctx || !ctx.storeId) {
    redirect("/login");
  }

  const params = await searchParams;
  const initialSlug = (params?.slug || "home").toLowerCase().trim();

  return (
    <div className="-m-4 lg:-m-8 h-[calc(100vh-3.5rem)] overflow-hidden">
      <GrapesStudio
        storeName={ctx.storeName}
        storeSlug={ctx.storeSlug}
        initialSlug={initialSlug}
        backHref="/dashboard"
      />
    </div>
  );
}
