import { redirect } from "next/navigation";
import { getCurrentStoreContext } from "@/lib/current-store";
import { AxesBuilder } from "@/components/admin/axes-builder/AxesBuilder";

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
    <AxesBuilder
      storeName={ctx.storeName}
      storeSlug={ctx.storeSlug}
      initialSlug={initialSlug}
    />
  );
}
