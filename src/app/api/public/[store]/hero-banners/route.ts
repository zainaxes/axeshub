import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  props: { params: Promise<{ store: string }> }
) {
  const { store: storeSlug } = await props.params;

  const rateCheck = checkRateLimit(getClientIp(req), 60);
  if (!rateCheck.allowed) return rateCheck.response;

  const supabase = createAdminClient();

  const { data: store } = await supabase
    .from("stores")
    .select("id")
    .eq("slug", storeSlug)
    .single();

  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 });
  }

  const { data: banners, error } = await supabase
    .from("hero_banners")
    .select("id, image_url, title, subtitle, sort_order")
    .eq("store_id", store.id)
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) {
    console.error("Public hero banners query error:", error);
    return NextResponse.json({ data: [] });
  }

  const publicBanners = (banners ?? []).map((b) => ({
    id: b.id,
    imageUrl: b.image_url,
    title: b.title || null,
    subtitle: b.subtitle || null,
    sortOrder: b.sort_order,
  }));

  return NextResponse.json(
    { data: publicBanners },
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
