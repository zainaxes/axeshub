import { NextResponse } from "next/server";
import { createStorefrontClient } from "@/lib/supabase/server";
import { getPublishedBuilderPage } from "@/lib/axes-builder/persistence/pages-repository";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ store: string }> }
) {
  try {
    const { store: storeSlug } = await params;
    const { searchParams } = new URL(req.url);
    const pageSlug = (searchParams.get("slug") || "home").toLowerCase().trim();

    if (!storeSlug) {
      return NextResponse.json({ error: "Store slug is required" }, { status: 400 });
    }

    const supabase = await createStorefrontClient();

    const { data: storeData, error: storeError } = await supabase
      .from("stores")
      .select("id")
      .eq("slug", storeSlug)
      .maybeSingle();

    if (storeError || !storeData) {
      return NextResponse.json({ error: "Store not found" }, { status: 404 });
    }

    const pageData = await getPublishedBuilderPage(supabase, storeData.id, pageSlug);

    if (!pageData) {
      return NextResponse.json({ error: "Published page not found" }, { status: 404 });
    }

    return NextResponse.json({
      pageName: pageData.page_name,
      pageSlug: pageData.page_slug,
      html: pageData.compiled_html || pageData.html || "",
      css: pageData.compiled_css || pageData.css || "",
      publishedAt: pageData.published_at,
    });
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
