import { redirect } from "next/navigation";
import { getCurrentStoreContext } from "@/lib/current-store";
import { GrapesStudio } from "@/components/admin/page-builder/GrapesStudio";

export const dynamic = "force-dynamic";

export default async function FullscreenBuilderRoutePage({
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
    <GrapesStudio
      storeName={ctx.storeName}
      storeSlug={ctx.storeSlug}
      initialSlug={initialSlug}
      backHref="/dashboard"
    />
  );
}
