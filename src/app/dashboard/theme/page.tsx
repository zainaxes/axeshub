import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getStoreAndClient } from "@/lib/current-store";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { AVAILABLE_THEMES } from "@/lib/theme-engine/themes";
import { listStoreBuilderPages } from "@/lib/axes-builder/persistence/pages-repository";
import { OnlineStoreHub } from "@/components/admin/online-store/OnlineStoreHub";

export const metadata: Metadata = {
  title: "Online Store — Live Storefront",
  description: "Manage your live storefront domain, flagship themes, and published pages.",
};

export const dynamic = "force-dynamic";

export default async function OnlineStorePage() {
  let storeId = "";
  let storeName = "";
  let storeSlug = "";
  let client: Awaited<ReturnType<typeof getStoreAndClient>>["client"];

  try {
    const res = await getStoreAndClient();
    storeId = res.storeId;
    storeName = res.ctx.storeName;
    storeSlug = res.ctx.storeSlug;
    client = res.client;
  } catch {
    redirect("/login");
  }

  const [{ doc: themeDoc }, pagesRes] = await Promise.all([
    getStoreThemeDocument(storeId, client),
    listStoreBuilderPages(client, storeId),
  ]);

  const pages = [...pagesRes.pages];
  if (!pages.some((p) => p.pageSlug === "home")) {
    pages.unshift({
      id: "home",
      pageName: "Home",
      pageSlug: "home",
      isPublished: false,
      revision: 1,
      updatedAt: new Date().toISOString(),
    });
  }

  return (
    <OnlineStoreHub
      storeName={storeName}
      storeSlug={storeSlug}
      activeThemeId={themeDoc.published.themeId}
      availableThemes={AVAILABLE_THEMES.map((t) => ({
        id: t.id,
        name: t.name,
        category: t.badge || t.developer,
        description: t.description,
      }))}
      pages={pages.map((p) => ({
        id: p.id,
        pageName: p.pageName,
        pageSlug: p.pageSlug,
        isPublished: p.isPublished,
        updatedAt: p.updatedAt,
      }))}
    />
  );
}
