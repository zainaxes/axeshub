import { NextResponse } from "next/server";
import { resolveMobileStoreContext } from "@/lib/mobile/auth";
import { slugify } from "@/lib/slugify";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data, error } = await ctx.client
      .from("categories")
      .select("id, name, slug, sort_order, created_at, products(count)")
      .eq("store_id", ctx.storeId)
      .order("sort_order", { ascending: true });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const categories = (data || []).map((c: any) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      sort_order: c.sort_order,
      productCount: c.products?.[0]?.count ?? 0,
    }));

    return NextResponse.json({ categories });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed loading categories" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(() => null);
    const name = String(body?.name || "").trim();
    if (!name) return NextResponse.json({ error: "Collection name is required" }, { status: 400 });

    const slug = slugify(name) || `collection-${Date.now()}`;
    const { data, error } = await ctx.client
      .from("categories")
      .insert({
        store_id: ctx.storeId,
        name,
        slug,
        sort_order: Number(body?.sortOrder || 0),
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true, category: data }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed creating collection" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Category id is required" }, { status: 400 });

    await ctx.client
      .from("products")
      .update({ category_id: null })
      .eq("category_id", id)
      .eq("store_id", ctx.storeId);

    const { error } = await ctx.client
      .from("categories")
      .delete()
      .eq("id", id)
      .eq("store_id", ctx.storeId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed deleting collection" }, { status: 500 });
  }
}
