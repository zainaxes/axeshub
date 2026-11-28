import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import { uploadOptimizedImage, deleteStorageFile } from "@/lib/storage";
import { MAX_IMAGES_PER_PRODUCT } from "@/lib/constants";

export const dynamic = "force-dynamic";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

export async function POST(
  req: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const { id: productId } = await props.params;
    const { storeId, client: supabase } = await getStoreAndClient();
    const formData = await req.formData();

    const { count: existingCount } = await supabase
      .from("product_images")
      .select("id", { count: "exact" })
      .eq("product_id", productId)
      .eq("store_id", storeId);

    const files = formData.getAll("images") as File[];
    if (!files.length) {
      return NextResponse.json({ success: false, error: "No images selected." }, { status: 400 });
    }

    const remaining = MAX_IMAGES_PER_PRODUCT - (existingCount ?? 0);
    if (remaining <= 0) {
      return NextResponse.json(
        { success: false, error: `Maximum ${MAX_IMAGES_PER_PRODUCT} images per product.` },
        { status: 400 }
      );
    }

    const { data: lastImage } = await supabase
      .from("product_images")
      .select("sort_order")
      .eq("product_id", productId)
      .eq("store_id", storeId)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();

    let sortOrder = (lastImage?.sort_order ?? -1) + 1;
    let uploadedCount = 0;

    for (const file of files.slice(0, remaining)) {
      if (!file || typeof file.arrayBuffer !== "function") continue;
      if (file.size > 10 * 1024 * 1024) continue;
      const mime = file.type || "image/webp";
      if (!ALLOWED_TYPES.has(mime)) continue;

      const ext = mime.split("/")[1]?.replace("jpeg", "jpg") || "webp";
      const fileName = `${crypto.randomUUID()}.${ext}`;
      const buffer = Buffer.from(await file.arrayBuffer());

      const uploadResult = await uploadOptimizedImage(
        supabase,
        buffer,
        storeId,
        productId,
        fileName,
        mime
      );

      if (!uploadResult.success) {
        console.error("Storage upload error:", uploadResult.error);
        continue;
      }

      await supabase.from("product_images").insert({
        product_id: productId,
        store_id: storeId,
        storage_path: uploadResult.storagePath,
        alt_text: null,
        sort_order: sortOrder,
      });

      sortOrder++;
      uploadedCount++;
    }

    if (uploadedCount === 0) {
      return NextResponse.json(
        { success: false, error: "We couldn't upload the images. Please try again." },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, uploadedCount });
  } catch (err: any) {
    console.error("POST /api/dashboard/products/[id]/images error:", err);
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to upload images." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const { storeId, client: supabase } = await getStoreAndClient();
    const { searchParams } = new URL(req.url);
    const imageId = searchParams.get("imageId");
    if (!imageId) {
      return NextResponse.json({ success: false, error: "Missing imageId" }, { status: 400 });
    }

    const { data: img } = await supabase
      .from("product_images")
      .select("id, storage_path")
      .eq("id", imageId)
      .eq("store_id", storeId)
      .maybeSingle();

    if (img) {
      await deleteStorageFile(img.storage_path, supabase);
      await supabase.from("product_images").delete().eq("id", imageId).eq("store_id", storeId);
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("DELETE /api/dashboard/products/[id]/images error:", err);
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to delete image." },
      { status: 500 }
    );
  }
}
