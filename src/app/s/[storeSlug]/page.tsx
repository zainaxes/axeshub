import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";

// This is the live renderer that takes the JSON/HTML payload from Supabase
// and injects it directly into the page, allowing Zedwix to host the store natively.

export default async function LiveStorefrontPage({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = await params;
  const supabase = await createClient();

  // 1. Resolve Store Slug or Custom Domain to Store ID
  let store: { id: string; name: string } | null = null;

  const { data: storeBySlug } = await supabase
    .from("stores")
    .select("id, name")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (storeBySlug) {
    store = storeBySlug;
  } else {
    // Check if storeSlug is actually a custom domain lookup
    const { data: storeByDomain } = await supabase
      .from("stores")
      .select("id, name")
      .filter("theme_config->>custom_domain", "eq", storeSlug.toLowerCase())
      .maybeSingle();

    if (storeByDomain) {
      store = storeByDomain;
    }
  }

  if (!store) {
    notFound();
  }

  // 2. Fetch the rendered HTML/CSS payload for this store's homepage
  const { data: page, error: pageError } = await supabase
    .from("builder_pages")
    .select("html, css")
    .eq("store_id", store.id)
    .eq("page_slug", "home")
    .single();

  if (pageError || !page) {
    // Fallback if they haven't published a page yet
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center">
          <h1 className="text-3xl font-bold mb-4">{store.name}</h1>
          <p className="text-gray-500">This store is currently under construction.</p>
        </div>
      </div>
    );
  }

  // 3. Inject the CSS and Render the HTML safely
  // We use a React fragment to place the CSS block and the raw HTML body.
  return (
    <>
      {page.css && (
        <style dangerouslySetInnerHTML={{ __html: page.css }} />
      )}
      
      <div 
        className="zedwix-storefront-wrapper w-full min-h-screen"
        dangerouslySetInnerHTML={{ __html: page.html || "" }} 
      />
    </>
  );
}
