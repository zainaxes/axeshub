import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ store: string }> }
) {
  try {
    const { store } = await params;
    const storeSlug = store;

    if (!storeSlug) {
      return NextResponse.json({ error: "Store slug is required" }, { status: 400 });
    }

    const supabase = createAdminClient();

    // 1. Get Store ID from Slug
    const { data: storeData, error: storeError } = await supabase
      .from("stores")
      .select("id")
      .eq("slug", storeSlug)
      .single();

    if (storeError || !storeData) {
      return NextResponse.json({ error: "Store not found" }, { status: 404 });
    }

    // 2. Fetch the builder page for this store
    const { data: pageData, error: pageError } = await supabase
      .from("builder_pages")
      .select("html, css")
      .eq("store_id", storeData.id)
      .eq("page_slug", "home")
      .single();

    if (pageError || !pageData) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }

    return NextResponse.json(pageData);
  } catch (error) {
    console.error("Error fetching builder page:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
