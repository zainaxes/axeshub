import { NextResponse } from "next/server";
import { resolveMobileStoreContext } from "@/lib/mobile/auth";
import { resolvePublicImageUrl, deleteManyStorageFiles, uploadOptimizedImage } from "@/lib/storage";
import { adjustProductStockAtomic, adjustVariantStockAtomic } from "@/lib/inventory";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { id } = await props.params;

    const { data: product, error } = await ctx.client
      .from("products")
      .select(
        "*, categories(id, name), product_images(id, storage_path, sort_order), product_variants(id, name, stock_quantity, sku, barcode)"
      )
      .eq("id", id)
      .eq("store_id", ctx.storeId)
      .maybeSingle();

    if (error || !product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const images = (product.product_images || [])
      .slice()
      .sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map((img: any) => ({
        id: img.id,
        storage_path: img.storage_path,
        url: resolvePublicImageUrl(img.storage_path, ctx.client),
      }));

    return NextResponse.json({
      product: {
        ...product,
        images,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed loading product" }, { status: 500 });
  }
}

export async function PATCH(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { id } = await props.params;
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    if (body.action === "adjust_stock") {
      const delta = Number(body.delta || 0);
      if (!Number.isInteger(delta) || delta === 0) {
        return NextResponse.json({ error: "Non-zero integer stock delta required" }, { status: 400 });
      }
      if (body.variantId) {
        const res = await adjustVariantStockAtomic(ctx.client, String(body.variantId), delta);
        if (!res.success) return NextResponse.json({ error: res.error || "Failed adjusting variant stock" }, { status: 400 });
        return NextResponse.json({ success: true, newStock: res.newStock });
      }
      const res = await adjustProductStockAtomic(ctx.client, id, delta);
      if (!res.success) return NextResponse.json({ error: res.error || "Failed adjusting product stock" }, { status: 400 });
      return NextResponse.json({ success: true, newStock: res.newStock });
    }

    if (body.action === "upload_image" && body.base64Data) {
      const mimeType = String(body.mimeType || "image/jpeg");
      const ext = mimeType.includes("png") ? "png" : mimeType.includes("webp") ? "webp" : "jpg";
      const cleanB64 = String(body.base64Data).replace(/^data:image\/\w+;base64,/, "");
      const buf = Buffer.from(cleanB64, "base64");
      if (buf.byteLength > 8 * 1024 * 1024) {
        return NextResponse.json({ error: "Image must be under 8 MB" }, { status: 400 });
      }

      const admin = createAdminClient();
      const uploadRes = await uploadOptimizedImage(
        admin,
        buf,
        ctx.storeId,
        id,
        `${Date.now()}.${ext}`,
        mimeType
      );

      if (!uploadRes.success) {
        return NextResponse.json({ error: uploadRes.error || "Upload failed" }, { status: 500 });
      }

      const { data: imgRow, error: dbErr } = await ctx.client
        .from("product_images")
        .insert({
          store_id: ctx.storeId,
          product_id: id,
          storage_path: uploadRes.storagePath,
          sort_order: Number(body.sortOrder || 0),
        })
        .select()
        .single();

      if (dbErr) {
        return NextResponse.json({ error: dbErr.message }, { status: 500 });
      }

      return NextResponse.json({
        success: true,
        image: {
          ...imgRow,
          url: uploadRes.url,
        },
      });
    }

    const updates: Record<string, any> = {};
    if (body.name !== undefined) updates.name = String(body.name).trim();
    if (body.price !== undefined) updates.price = Number(body.price);
    if (body.salePrice !== undefined) {
      updates.sale_price = body.salePrice === null || body.salePrice === "" ? null : Number(body.salePrice);
    }
    if (body.stockQuantity !== undefined) updates.stock_quantity = Math.max(0, Math.floor(Number(body.stockQuantity)));
    if (body.stockTrackingEnabled !== undefined) updates.stock_tracking_enabled = Boolean(body.stockTrackingEnabled);
    if (body.status !== undefined && ["published", "draft"].includes(body.status)) updates.status = body.status;
    if (body.categoryId !== undefined) updates.category_id = body.categoryId || null;
    if (body.description !== undefined) updates.description = body.description ? String(body.description).trim() : null;
    if (body.sku !== undefined) updates.sku = body.sku ? String(body.sku).trim() : null;
    if (body.barcode !== undefined) updates.barcode = body.barcode ? String(body.barcode).trim() : null;
    if (body.seoTitle !== undefined) updates.seo_title = body.seoTitle ? String(body.seoTitle).trim() : null;
    if (body.seoDescription !== undefined) updates.seo_description = body.seoDescription ? String(body.seoDescription).trim() : null;

    if (Object.keys(updates).length > 0) {
      const { error } = await ctx.client
        .from("products")
        .update(updates)
        .eq("id", id)
        .eq("store_id", ctx.storeId);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed updating product" }, { status: 500 });
  }
}

export async function DELETE(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { id } = await props.params;

    const { data: imgs } = await ctx.client
      .from("product_images")
      .select("storage_path")
      .eq("product_id", id)
      .eq("store_id", ctx.storeId);

    if (imgs && imgs.length > 0) {
      await deleteManyStorageFiles(
        imgs.map((i: { storage_path: string }) => i.storage_path).filter(Boolean),
        ctx.client
      );
    }

    const { error } = await ctx.client
      .from("products")
      .delete()
      .eq("id", id)
      .eq("store_id", ctx.storeId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed deleting product" }, { status: 500 });
  }
}
