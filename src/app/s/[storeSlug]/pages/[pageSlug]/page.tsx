import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { loadStoreCommerceContext } from "@/lib/theme-engine/bindings";
import { StorefrontTemplate } from "@/components/theme-storefront/storefront-template";

export const dynamic = "force-dynamic";

interface CmsPageRouteProps {
  params: Promise<{ storeSlug: string; pageSlug: string }>;
}

export async function generateMetadata({ params }: CmsPageRouteProps): Promise<Metadata> {
  const { storeSlug, pageSlug } = await params;
  const supabase = await createStorefrontClient();

  const { data: store } = await supabase
    .from("stores")
    .select("id, name, slug")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) return { title: "Page Not Found | Axes Hub" };

  const formattedTitle = pageSlug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  return {
    title: `${formattedTitle} — ${store.name || "Store"}`,
    description: `Official information and storefront page for ${store.name || "Store"}.`,
  };
}

export default async function LiveCmsContentPage({ params }: CmsPageRouteProps) {
  const { storeSlug, pageSlug } = await params;
  const supabase = await createStorefrontClient();

  const { data: store } = await supabase
    .from("stores")
    .select("id, name, slug, theme_config")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) notFound();

  const [{ doc: themeDoc }, commerce, pageRow] = await Promise.all([
    getStoreThemeDocument(store.id, supabase),
    loadStoreCommerceContext(store.id, supabase),
    supabase
      .from("builder_pages")
      .select("page_name, seo_title, seo_description, html")
      .eq("store_id", store.id)
      .eq("page_slug", pageSlug)
      .maybeSingle(),
  ]);

  const formattedTitle =
    pageRow.data?.page_name ||
    pageSlug
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");

  // Resolve page template or standard rich text content page
  const template =
    themeDoc?.published?.templates?.["page"] || {
      id: "page-default",
      name: "Content Page",
      type: "page" as const,
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
        {
          id: "sec-content-main",
          type: "rich-text-page",
          settings: { 
            title: formattedTitle,
            body: pageRow.data?.html || `Welcome to ${store.name || "our store"}'s official ${formattedTitle} page. For inquiries and support, please contact our team.`
          },
          blocks: [],
        },
        { id: "sec-footer", type: "site-footer", settings: {}, blocks: [] },
      ],
    };

  return (
    <StorefrontTemplate
      template={template}
      globalSettings={themeDoc.published.globalSettings}
      commerce={commerce}
      isEditorMode={false}
    />
  );
}
