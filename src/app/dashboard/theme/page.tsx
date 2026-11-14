import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getStoreAndClient } from "@/lib/current-store";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { AVAILABLE_THEMES } from "@/lib/theme-engine/themes";
import { listStoreBuilderPages } from "@/lib/axes-builder/persistence/pages-repository";
import { seedAppifyDefaultPages } from "@/lib/theme-engine/appify-defaults";
import { OnlineStoreHub } from "@/components/admin/online-store/OnlineStoreHub";

export const metadata: Metadata = {
  title: "Online Store — Live Storefront & Appify Theme",
  description: "Manage your unified Appify ecommerce theme, default store pages, and navigation.",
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

  // Ensure Appify default pages are seeded for this store
  await seedAppifyDefaultPages(client, storeId);

  const [{ doc: themeDoc }, pagesRes] = await Promise.all([
    getStoreThemeDocument(storeId, client),
    listStoreBuilderPages(client, storeId),
  ]);

  const pages = [...pagesRes.pages];

  return (
    <OnlineStoreHub
      storeName={storeName}
      storeSlug={storeSlug}
      activeThemeId="appify"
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
        pageType: p.pageType || (p.pageSlug === "home" ? "home" : "custom"),
        isSystem: Boolean(p.isSystem),
        isRequired: Boolean(p.isRequired),
        isEnabled: p.isEnabled !== false,
        showInNavigation: Boolean(p.showInNavigation),
        navLocation: p.navLocation || "none",
        isPublished: p.isPublished,
        updatedAt: p.updatedAt,
      }))}
    />
  );
}
