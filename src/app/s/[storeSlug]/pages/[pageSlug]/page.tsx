import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { loadStoreCommerceContext } from "@/lib/theme-engine/bindings";
import { StorefrontTemplate } from "@/components/theme-storefront/storefront-template";
import Link from "next/link";
import { renderAxesDocument } from "@/lib/axes-builder/serialization/render-document";
import { validateAxesDocument } from "@/lib/axes-builder/schema/validation";
import { getPublishedBuilderPage } from "@/lib/axes-builder/persistence/pages-repository";
import { GrapesStorefrontPage } from "@/components/storefront/GrapesStorefrontPage";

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

  const builderPage = await getPublishedBuilderPage(supabase, store.id, pageSlug);

  const formattedTitle =
    builderPage?.page_name ||
    pageSlug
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

  const [axesPage, { doc: themeDoc }, commerce, pagesRes] = await Promise.all([
    getPublishedBuilderPage(supabase, store.id, pageSlug),
    getStoreThemeDocument(store.id, supabase),
    loadStoreCommerceContext(store.id, supabase),
    supabase
      .from("builder_pages")
      .select("page_name, page_slug, show_in_navigation, nav_location, is_enabled")
      .eq("store_id", store.id)
      .eq("is_enabled", true)
      .eq("show_in_navigation", true)
      .order("sort_order", { ascending: true }),
  ]);

  const navLinks = (pagesRes.data || [])
    .filter((p) => p.nav_location === "main" || p.nav_location === "both")
    .map((p) => ({
      label: p.page_name,
      href: p.page_slug === "home" ? `/s/${store.slug}` : p.page_slug === "shop" ? `/s/${store.slug}/shop` : p.page_slug === "cart" ? `/s/${store.slug}/cart` : `/s/${store.slug}/pages/${p.page_slug}`,
    }));

  const footerLinks = (pagesRes.data || [])
    .filter((p) => p.nav_location === "footer" || p.nav_location === "both")
    .map((p) => ({
      label: p.page_name,
      href: p.page_slug === "home" ? `/s/${store.slug}` : p.page_slug === "shop" ? `/s/${store.slug}/shop` : p.page_slug === "cart" ? `/s/${store.slug}/cart` : `/s/${store.slug}/pages/${p.page_slug}`,
    }));

  const externalLibraries = Array.isArray((store.theme_config as any)?.axes_store_libraries)
    ? ((store.theme_config as any).axes_store_libraries as string[])
    : [];

  // Render published GrapesJS / unconstrained builder page when present
  if (axesPage && !axesPage.published_document_json && (axesPage.compiled_html || axesPage.html)) {
    return (
      <GrapesStorefrontPage
        storeName={store.name}
        storeSlug={store.slug}
        html={axesPage.compiled_html || axesPage.html || ""}
        css={axesPage.compiled_css || axesPage.css || ""}
        products={commerce.products as any}
        externalLibraries={externalLibraries}
        navLinks={navLinks}
        footerLinks={footerLinks}
      />
    );
  }

  // Render published Axes Builder page when present
  if (axesPage?.published_document_json) {
    const validated = validateAxesDocument(axesPage.published_document_json, {
      allowUnknownBlocks: true,
    });
    if (validated.valid && validated.document) {
      const rendered = renderAxesDocument(validated.document, {
        products: commerce.products,
        storeSlug: store.slug,
      });
      return (
        <div className="min-h-screen flex flex-col">
          <nav className="w-full border-b border-[#a59cb0] bg-[#d6d1dc] px-4 sm:px-6 h-12 flex items-center justify-between text-xs font-medium text-[#000000] sticky top-0 z-40">
            <Link href={`/s/${store.slug}`} className="font-semibold tracking-tight text-sm text-[#000000]">
              {store.name}
            </Link>
            <div className="flex items-center gap-4">
              <Link href={`/s/${store.slug}`} className="hover:underline">Home</Link>
              <Link href={`/s/${store.slug}/shop`} className="hover:underline">Shop</Link>
              <Link href={`/s/${store.slug}/cart`} className="hover:underline">Cart</Link>
              <Link href={`/s/${store.slug}/account`} className="hover:underline">Account</Link>
            </div>
          </nav>
          <style dangerouslySetInnerHTML={{ __html: rendered.css }} />
          <div className="flex-1" dangerouslySetInnerHTML={{ __html: rendered.html }} />
        </div>
      );
    }
  }

  const formattedTitle = pageSlug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  // Fallback to existing StorefrontTemplate CMS page composition
  const template =
    themeDoc.published.templates["page"] || {
      id: "page-default",
      name: "Content Page",
      type: "page" as const,
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
        {
          id: "sec-content-main",
          type: "rich-text-page",
          settings: { title: formattedTitle },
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
