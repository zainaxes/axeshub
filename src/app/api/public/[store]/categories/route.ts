import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
import type { PublicCategory } from "@/lib/types";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  props: { params: Promise<{ store: string }> }
) {
  const { store: storeSlug } = await props.params;

  // Rate limit: 60 requests per minute per IP
  const rateCheck = checkRateLimit(getClientIp(_req), 60);
  if (!rateCheck.allowed) return rateCheck.response;

  const supabase = createAdminClient();

  // Resolve store
  const { data: store } = await supabase
    .from("stores")
    .select("id")
    .eq("slug", storeSlug)
    .maybeSingle();

  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 });
  }

  const { data: categories, error } = await supabase
    .from("categories")
    .select("id, name, slug, sort_order, image_url, storage_path")
    .eq("store_id", store.id)
    .order("sort_order");

  if (error) {
    console.error("Public categories query error:", error);
    return NextResponse.json(
      { error: "Failed to fetch categories" },
      { status: 500 }
    );
  }

  const publicCategories: PublicCategory[] = (categories ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    imageUrl: c.image_url || null,
    sortOrder: c.sort_order,
  }));

  return NextResponse.json(
    { data: publicCategories },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
      },
    }
  );
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}

