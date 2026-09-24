import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const supabase = createAdminClient();
  const url = new URL(req.url);
  const storeId = url.searchParams.get("storeId");

  let query = supabase.from("hero_banners").select("*").order("sort_order", { ascending: true });
  if (storeId) {
    query = query.eq("store_id", storeId);
  }

  const { data: banners, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data: banners });
}

export async function POST(req: Request) {
  const supabase = createAdminClient();
  try {
    const body = await req.json();
    const { action, id, storeId, imageUrl, title, subtitle, sortOrder, isActive } = body;

    if (action === "delete") {
      if (!id) return NextResponse.json({ error: "Banner ID is required" }, { status: 400 });
      const { error } = await supabase.from("hero_banners").delete().eq("id", id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true });
    }

    if (!storeId || !imageUrl) {
      return NextResponse.json({ error: "Store ID and Image URL are required" }, { status: 400 });
    }

    if (id) {
      // Update
      const { data, error } = await supabase
        .from("hero_banners")
        .update({
          image_url: imageUrl,
          title: title || null,
          subtitle: subtitle || null,
          sort_order: sortOrder ?? 0,
          is_active: isActive ?? true,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select()
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ data });
    } else {
      // Create
      const { data, error } = await supabase
        .from("hero_banners")
        .insert({
          store_id: storeId,
          image_url: imageUrl,
          title: title || null,
          subtitle: subtitle || null,
          sort_order: sortOrder ?? 0,
          is_active: isActive ?? true,
        })
        .select()
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ data });
    }
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
