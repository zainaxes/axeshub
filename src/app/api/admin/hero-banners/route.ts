import { getStoreAndClient } from "@/lib/current-store";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { storeId, client: supabase } = await getStoreAndClient();

    const { data: banners, error } = await supabase
      .from("hero_banners")
      .select("*")
      .eq("store_id", storeId)
      .order("sort_order", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data: banners });
  } catch (err: any) {
    const message = err?.message || "Unauthorized";
    const status = message.toLowerCase().includes("no store") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(req: Request) {
  try {
    const { storeId, client: supabase } = await getStoreAndClient();
    const body = await req.json();
    const { action, id, imageUrl, title, subtitle, sortOrder, isActive } = body;

    if (action === "delete") {
      if (!id) return NextResponse.json({ error: "Banner ID is required" }, { status: 400 });
      const { error } = await supabase
        .from("hero_banners")
        .delete()
        .eq("id", id)
        .eq("store_id", storeId);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true });
    }

    if (!imageUrl) {
      return NextResponse.json({ error: "Image URL is required" }, { status: 400 });
    }

    if (id) {
      // Update strictly within authenticated store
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
        .eq("store_id", storeId)
        .select()
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ data });
    } else {
      // Create strictly within authenticated store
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
    const message = err?.message || "Unauthorized";
    const status = message.toLowerCase().includes("no store") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
