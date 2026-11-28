import { NextResponse } from "next/server";
import { resolveMobileStoreContext } from "@/lib/mobile/auth";
import { resolvePublicImageUrl } from "@/lib/storage";
import { slugify } from "@/lib/slugify";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() || "";
    const status = searchParams.get("status")?.trim() || "";
    const stock = searchParams.get("stock")?.trim() || "";
    const categoryId = searchParams.get("categoryId")?.trim() || "";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") || "25", 10) || 25));
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    let query = ctx.client
      .from("products")
      .select(
        "id, name, slug, price, sale_price, sku, barcode, stock_quantity, stock_tracking_enabled, status, category_id, categories(id, name), product_images(id, storage_path, sort_order), product_variants(id, name, stock_quantity, sku, barcode), created_at",
        { count: "exact" }
      )
      .eq("store_id", ctx.storeId)
      .order("created_at", { ascending: false });

    if (q) {
      const safeQ = q.slice(0, 100).replace(/[%_]/g, "");
      query = query.or(`name.ilike.%${safeQ}%,sku.ilike.%${safeQ}%,barcode.ilike.%${safeQ}%`);
    }
    if (status && ["published", "draft"].includes(status)) {
      query = query.eq("status", status);
    }
    if (categoryId) {
      if (categoryId === "uncategorized") {
        query = query.is("category_id", null);
      } else {
        query = query.eq("category_id", categoryId);
      }
    }
    if (stock === "out") {
      query = query.eq("stock_tracking_enabled", true).eq("stock_quantity", 0);
    } else if (stock === "low") {
      query = query.eq("stock_tracking_enabled", true).gt("stock_quantity", 0).lte("stock_quantity", 5);
    }

    const { data, count, error } = await query.range(from, to);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const products = (data || []).map((p: any) => {
      const imgs = (p.product_images || [])
        .slice()
        .sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        .map((img: any) => ({
          id: img.id,
          storage_path: img.storage_path,
          url: resolvePublicImageUrl(img.storage_path, ctx.client),
        }));
      return {
        ...p,
        images: imgs,
        primaryImageUrl: imgs[0]?.url || null,
      };
    });

    return NextResponse.json({
      products,
      total: count || 0,
      page,
      pageSize,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed loading products" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const name = String(body.name || "").trim();
    const price = Number(body.price);
    const salePrice = body.salePrice !== null && body.salePrice !== undefined && body.salePrice !== "" ? Number(body.salePrice) : null;
    const stockQuantity = Number.isFinite(Number(body.stockQuantity)) ? Math.max(0, Math.floor(Number(body.stockQuantity))) : 0;
    const stockTrackingEnabled = body.stockTrackingEnabled !== false;
    const status = body.status === "draft" ? "draft" : "published";

    if (!name) return NextResponse.json({ error: "Product name is required" }, { status: 400 });
    if (!Number.isFinite(price) || price < 0) {
      return NextResponse.json({ error: "Valid non-negative price is required" }, { status: 400 });
    }
    if (salePrice !== null && (salePrice < 0 || salePrice > price)) {
      return NextResponse.json({ error: "Sale price must be between 0 and regular price" }, { status: 400 });
    }

    const baseSlug = slugify(name);
    let slug = baseSlug || `product-${Date.now()}`;
    let counter = 1;
    while (true) {
      const { data: existing } = await ctx.client
        .from("products")
        .select("id")
        .eq("store_id", ctx.storeId)
        .eq("slug", slug)
        .limit(1);
      if (!existing || existing.length === 0) break;
      counter += 1;
      slug = `${baseSlug}-${counter}`;
    }

    const { data: created, error } = await ctx.client
      .from("products")
      .insert({
        store_id: ctx.storeId,
        name,
        slug,
        price,
        sale_price: salePrice,
        sku: body.sku ? String(body.sku).trim() : null,
        barcode: body.barcode ? String(body.barcode).trim() : null,
        category_id: body.categoryId || null,
        description: body.description ? String(body.description).trim() : null,
        stock_tracking_enabled: stockTrackingEnabled,
        stock_quantity: stockQuantity,
        status,
        tags: Array.isArray(body.tags) ? body.tags : [],
        seo_title: body.seoTitle ? String(body.seoTitle).trim() : null,
        seo_description: body.seoDescription ? String(body.seoDescription).trim() : null,
        weight: body.weight ? Number(body.weight) : null,
        weight_unit: body.weightUnit || "kg",
      })
      .select()
      .single();

    if (error || !created) {
      return NextResponse.json({ error: error?.message || "Failed creating product" }, { status: 500 });
    }

    if (Array.isArray(body.variants) && body.variants.length > 0) {
      const variantRows = body.variants
        .filter((v: any) => v && String(v.name || "").trim())
        .map((v: any) => ({
          store_id: ctx.storeId,
          product_id: created.id,
          name: String(v.name).trim(),
          stock_quantity: Math.max(0, Math.floor(Number(v.stockQuantity || 0))),
          sku: v.sku ? String(v.sku).trim() : null,
          barcode: v.barcode ? String(v.barcode).trim() : null,
        }));
      if (variantRows.length > 0) {
        await ctx.client.from("product_variants").insert(variantRows);
      }
    }

    return NextResponse.json({ success: true, product: created }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Product creation failed" }, { status: 500 });
  }
}
