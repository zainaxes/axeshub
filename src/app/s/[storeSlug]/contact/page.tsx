import { createStorefrontClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { getStoreThemeDocument } from "@/lib/theme-engine/storage";
import { loadStoreCommerceContext } from "@/lib/theme-engine/bindings";
import { StorefrontTemplate } from "@/components/theme-storefront/storefront-template";

export const dynamic = "force-dynamic";

interface ContactPageRouteProps {
  params: Promise<{ storeSlug: string }>;
}

export async function generateMetadata({ params }: ContactPageRouteProps): Promise<Metadata> {
  const { storeSlug } = await params;
  const supabase = await createStorefrontClient();

  const { data: store } = await supabase
    .from("stores")
    .select("name, slug, theme_config")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) return { title: "Contact Us | Axes Hub" };

  return {
    title: `Contact & Client Concierge — ${store.name || "Store"}`,
    description: `Connect with our client concierge for sizing advice, exchange requests, and express courier dispatch at ${store.name || "Store"}.`,
  };
}

export default async function LiveContactPage({ params }: ContactPageRouteProps) {
  const { storeSlug } = await params;
  const supabase = await createStorefrontClient();

  const { data: store } = await supabase
    .from("stores")
    .select("id, name, slug")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) notFound();

  const [{ doc: themeDoc }, commerce] = await Promise.all([
    getStoreThemeDocument(store.id, supabase),
    loadStoreCommerceContext(store.id, supabase),
  ]);

  // Resolve contact template or fallback to contact composition
  const template =
    themeDoc.published.templates["contact"] || {
      id: "contact-default",
      name: "Contact & Concierge",
      type: "contact" as const,
      sections: [
        { id: "sec-announce", type: "announcement-bar", settings: {}, blocks: [] },
        { id: "sec-header", type: "main-header", settings: {}, blocks: [] },
        { id: "sec-contact-main", type: "contact-form-main", settings: {}, blocks: [] },
        { id: "sec-faq", type: "faq-accordion", settings: {}, blocks: [] },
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
