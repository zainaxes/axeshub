import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { loadStoreCommerceContext } from "@/lib/theme-engine/bindings";
import { VfsEngine } from "@/lib/theme-engine/vfs-engine";
import { StorefrontTemplate } from "@/components/theme-storefront/storefront-template";
import Link from "next/link";
import { renderAxesDocument } from "@/lib/axes-builder/serialization/render-document";
import { validateAxesDocument } from "@/lib/axes-builder/schema/validation";
import { getPublishedBuilderPage } from "@/lib/axes-builder/persistence/pages-repository";
import { GrapesStorefrontPage } from "@/components/storefront/GrapesStorefrontPage";

export const dynamic = "force-dynamic";

interface StorefrontProps {
  params: Promise<{ storeSlug: string }>;
}

export async function generateMetadata({ params }: StorefrontProps): Promise<Metadata> {
  const { storeSlug } = await params;
  const supabase = await createStorefrontClient();

  const { data: store } = await supabase
    .from("stores")
    .select("name, slug, theme_config")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) {
    return { title: "Store Not Found | Axes Hub" };
  }

  const brandName = store.name || "Store";
  const bio = (store.theme_config as any)?.bio || `Shop the latest collections at ${brandName}`;

  return {
    title: `${brandName} — Official Store`,
    description: bio,
    openGraph: {
      title: `${brandName} — Official Store`,
      description: bio,
    },
  };
}

export default async function LiveStorefrontPage({ params }: StorefrontProps) {
  const { storeSlug } = await params;
  const supabase = await createStorefrontClient();

  // 1. Resolve Store Slug or Custom Domain to Store ID
  let store: { id: string; name: string; slug: string; theme_config?: any } | null = null;

  const { data: storeBySlug } = await supabase
    .from("stores")
    .select("id, name, slug, theme_config")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (storeBySlug) {
    store = storeBySlug;
  } else {
    // Check if storeSlug is actually a custom domain lookup
    const { data: storeByDomain } = await supabase
      .from("stores")
      .select("id, name, slug, theme_config")
      .filter("theme_config->>custom_domain", "eq", storeSlug.toLowerCase())
      .maybeSingle();

    if (storeByDomain) {
      store = storeByDomain;
    }
  }

  if (!store) {
    notFound();
  }

  const externalLibraries = Array.isArray(store.theme_config?.axes_store_libraries)
    ? (store.theme_config.axes_store_libraries as string[])
    : [];

  // 2. Check for a published Axes Builder home page first; otherwise load VFS / StorefrontTemplate
  const [axesHome, vfsAST, { doc: themeDoc }, commerce, pagesRes] = await Promise.all([
    getPublishedBuilderPage(supabase, store.id, "home"),
    VfsEngine.getTemplateAST(supabase, store.id, store.id, "index"),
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

  if (axesHome && !axesHome.published_document_json && (axesHome.compiled_html || axesHome.html)) {
    return (
      <GrapesStorefrontPage
        storeName={store.name}
        storeSlug={store.slug}
        html={axesHome.compiled_html || axesHome.html || ""}
        css={axesHome.compiled_css || axesHome.css || ""}
        products={commerce.products as any}
        externalLibraries={externalLibraries}
        navLinks={navLinks}
        footerLinks={footerLinks}
      />
    );
  }

  if (axesHome?.published_document_json) {
    const validated = validateAxesDocument(axesHome.published_document_json, {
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

  let template: any = null;

  if (vfsAST && vfsAST.sections && vfsAST.order && vfsAST.order.length > 0) {
    const rawSections = vfsAST.sections;
    const sections = vfsAST.order.map((secId) => {
      const sec = rawSections[secId];
      if (!sec) return null;
      const rawBlocks = sec.blocks || {};
      const blockOrder = Array.isArray(sec.block_order) ? sec.block_order : Object.keys(rawBlocks);
      const blocks = blockOrder.map((bId) => {
        const blk = Array.isArray(rawBlocks) ? rawBlocks.find((b: any) => b.id === bId) : (rawBlocks as any)[bId];
        return {
          id: bId,
          type: blk?.type || "block",
          settings: blk?.settings || {},
          disabled: Boolean(blk?.disabled),
        };
      }).filter(Boolean);

      return {
        id: secId,
        type: sec.type,
        settings: sec.settings || {},
        blocks,
        disabled: Boolean(sec.disabled),
      };
    }).filter(Boolean);

    template = {
      id: "index",
      name: vfsAST.name || "Home",
      type: "home",
      sections,
    };
  } else {
    template = themeDoc.published.templates["home"] || Object.values(themeDoc.published.templates)[0];
  }

  // 3. Render the live theme template
  return (
    <StorefrontTemplate
      template={template}
      globalSettings={themeDoc.published.globalSettings}
      commerce={commerce}
      isEditorMode={false}
    />
  );
}



