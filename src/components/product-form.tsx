"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { createProduct, updateProduct } from "@/app/dashboard/products/actions";
import { createCategory } from "@/app/dashboard/categories/actions";
import {
  uploadProductImages,
  deleteProductImage,
  uploadProduct3DModel,
  deleteProduct3DModel,
  saveProduct3DModelUrl,
  uploadProduct360Images,
  deleteProduct360Images,
} from "@/app/dashboard/products/image-actions";
import { Product3DViewer } from "@/components/theme-storefront/interactive-3d/product-3d-viewer";
import { Box, RotateCw, Trash2, Upload, Link as LinkIcon, Sparkles } from "lucide-react";
import { compressImageInBrowser, formatFileSize } from "@/lib/client-image-compressor";
import { CURRENCY_SYMBOL, MAX_IMAGES_PER_PRODUCT } from "@/lib/constants";
import type { Product, ProductVariant, ProductImage, Category } from "@/lib/types";

interface ProductFormProps {
  product?: Product;
  variants?: ProductVariant[];
  images?: (ProductImage & { url: string })[];
  categories: Category[];
  mode: "create" | "edit";
}

export function ProductForm({
  product,
  variants = [],
  images = [],
  categories,
  mode,
}: ProductFormProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const modelInputRef = useRef<HTMLInputElement>(null);
  const spin360InputRef = useRef<HTMLInputElement>(null);

  // 3D Model & 360 Spin states
  const [model3dUrlInput, setModel3dUrlInput] = useState("");
  const [isUploading3d, setIsUploading3d] = useState(false);
  const [isUploading360, setIsUploading360] = useState(false);
  const [pending3dFile, setPending3dFile] = useState<File | null>(null);
  const [pending360Files, setPending360Files] = useState<{ file: File; previewUrl: string }[]>([]);
  const [activeMediaTab, setActiveMediaTab] = useState<"3d" | "360">("3d");
  const [showStudioPreview, setShowStudioPreview] = useState(false);

  const [name, setName] = useState(product?.name ?? "");
  const [price, setPrice] = useState(product?.price?.toString() ?? "");
  const [salePrice, setSalePrice] = useState(
    product?.sale_price?.toString() ?? ""
  );
  const [costPerItem, setCostPerItem] = useState(
    product?.cost_per_item?.toString() ?? ""
  );
  const [sku, setSku] = useState(product?.sku ?? "");
  const [barcode, setBarcode] = useState(product?.barcode ?? "");
  const [categoryList, setCategoryList] = useState(categories);
  const [categoryId, setCategoryId] = useState(product?.category_id ?? "");
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [catCreating, setCatCreating] = useState(false);
  const [catError, setCatError] = useState<string | null>(null);
  const [description, setDescription] = useState(product?.description ?? "");
  const [overview, setOverview] = useState(product?.overview ?? "");
  const [productCare, setProductCare] = useState(product?.product_care ?? "");
  const [stockTrackingEnabled, setStockTrackingEnabled] = useState(
    product?.stock_tracking_enabled ?? true
  );
  const [stockQuantity, setStockQuantity] = useState(
    product?.stock_quantity?.toString() ?? "0"
  );
  const [status, setStatus] = useState(product?.status ?? "draft");
  const [isHeroFeatured, setIsHeroFeatured] = useState<boolean>(
    Boolean(
      product?.is_hero_featured ||
      product?.description?.includes("[HERO]") ||
      categories.find((c) => c.id === product?.category_id)?.slug === "new-arrivals"
    )
  );

  // Shopify Parity Attributes
  const [productType, setProductType] = useState(product?.product_type ?? "");
  const [vendor, setVendor] = useState(product?.vendor ?? "My Store");
  const [publishingChannels, setPublishingChannels] = useState<string[]>(
    product?.publishing_channels ?? ["Online Store", "Point of Sale"]
  );
  const [catalogs, setCatalogs] = useState<string[]>(product?.catalogs ?? []);
  const [shippingRequired, setShippingRequired] = useState(product?.shipping_required ?? true);
  const [weight, setWeight] = useState(product?.weight?.toString() ?? "0.5");
  const [weightUnit, setWeightUnit] = useState(product?.weight_unit ?? "kg");
  const [tagsInput, setTagsInput] = useState(product?.tags?.join(", ") ?? "");
  const [selectedCollections, setSelectedCollections] = useState<string[]>(
    product?.collections ?? ["Home page"]
  );
  const [seoTitle, setSeoTitle] = useState(product?.seo_title ?? "");
  const [seoDescription, setSeoDescription] = useState(product?.seo_description ?? "");
  const [seoHandle, setSeoHandle] = useState(product?.seo_handle ?? "");

  const [pendingCreateFiles, setPendingCreateFiles] = useState<
    { file: File; previewUrl: string }[]
  >([]);

  // Variants
  const [formVariants, setFormVariants] = useState<
    { id?: string; name: string; stockQuantity: string; costPerItem?: string; sku?: string; barcode?: string }[]
  >(
    variants.map((v) => ({
      id: v.id,
      name: v.name,
      stockQuantity: v.stock_quantity.toString(),
      costPerItem: v.cost_per_item?.toString() ?? "",
      sku: v.sku ?? "",
      barcode: v.barcode ?? "",
    }))
  );

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState<number>(0);
  const [uploadStage, setUploadStage] = useState<string>("");
  const [compressionSummary, setCompressionSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleCreateCategoryInline() {
    if (!newCatName.trim()) return;
    setCatCreating(true);
    setCatError(null);

    const res = await createCategory(newCatName.trim());
    if (res.success && res.category) {
      const created = res.category;
      setCategoryList((prev) => [...prev, created]);
      setCategoryId(created.id);
      setNewCatName("");
      setIsAddingCategory(false);
    } else {
      setCatError(res.error || "Failed to create category.");
    }
    setCatCreating(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    const parsedVariants = formVariants.map((v) => ({
      id: v.id,
      name: v.name,
      stockQuantity: parseInt(v.stockQuantity) || 0,
      costPerItem: v.costPerItem ? parseFloat(v.costPerItem) : null,
      sku: v.sku?.trim() || null,
      barcode: v.barcode?.trim() || null,
    }));

    const totalVariantStock = parsedVariants.reduce((sum, v) => sum + v.stockQuantity, 0);
    const computedStock = parsedVariants.length > 0 ? totalVariantStock : parseInt(stockQuantity) || 0;

    let finalDesc = description.trim();
    if (isHeroFeatured) {
      if (!finalDesc.includes("[HERO]")) {
        finalDesc = finalDesc ? `${finalDesc}\n\n[HERO]` : "[HERO]";
      }
    } else {
      finalDesc = finalDesc.replace(/\n*\[HERO\]/g, "").trim();
    }

    const formData = {
      name,
      price: parseFloat(price) || 0,
      salePrice: salePrice ? parseFloat(salePrice) : null,
      costPerItem: costPerItem ? parseFloat(costPerItem) : null,
      sku: sku.trim() || null,
      barcode: barcode.trim() || null,
      categoryId: categoryId || null,
      description: finalDesc || null,
      overview: overview.trim() || null,
      productCare: productCare.trim() || null,
      stockTrackingEnabled,
      stockQuantity: stockTrackingEnabled ? computedStock : 0,
      status,
      isHeroFeatured,
      productType: productType.trim() || null,
      vendor: vendor.trim() || null,
      publishingChannels,
      catalogs,
      shippingRequired,
      weight: shippingRequired && weight ? parseFloat(weight) : null,
      weightUnit: shippingRequired ? weightUnit : null,
      tags: tagsInput.split(",").map((t) => t.trim()).filter(Boolean),
      collections: selectedCollections,
      seoTitle: seoTitle.trim() || null,
      seoDescription: seoDescription.trim() || null,
      seoHandle: seoHandle.trim() || null,
      variants: parsedVariants,
    };

    let result;
    if (mode === "create") {
      result = await createProduct(formData);
      if (result.success && result.productId) {
        if (pendingCreateFiles.length > 0) {
          setUploading(true);
          setUploadPercent(20);
          setUploadStage(`Uploading ${pendingCreateFiles.length} photo(s)...`);
          try {
            const uploadData = new FormData();
            for (let i = 0; i < pendingCreateFiles.length; i++) {
              const compressed = await compressImageInBrowser(pendingCreateFiles[i].file);
              uploadData.append("images", compressed.file);
            }
            await uploadProductImages(result.productId, uploadData);
          } catch (uploadErr) {
            console.error("Auto upload on create failed:", uploadErr);
          }
        }

        // Auto-upload pending 3D model if chosen
        if (pending3dFile) {
          try {
            const mData = new FormData();
            mData.append("model", pending3dFile);
            await uploadProduct3DModel(result.productId, mData);
          } catch (mErr) {
            console.error("Auto upload 3D model on create failed:", mErr);
          }
        } else if (model3dUrlInput.trim()) {
          try {
            await saveProduct3DModelUrl(result.productId, model3dUrlInput.trim());
          } catch (mErr) {
            console.error("Auto save 3D model URL failed:", mErr);
          }
        }

        // Auto-upload pending 360 spin images if chosen
        if (pending360Files.length > 0) {
          try {
            const sData = new FormData();
            for (const item of pending360Files) {
              sData.append("images360", item.file);
            }
            await uploadProduct360Images(result.productId, sData);
          } catch (sErr) {
            console.error("Auto upload 360 frames failed:", sErr);
          }
        }

        router.push(`/dashboard/products/${result.productId}/edit`);
        return;
      }
    } else if (product) {
      result = await updateProduct(product.id, formData);
      if (result.success) {
        setSuccess("Product saved");
        setTimeout(() => setSuccess(null), 3000);
      }
    }

    if (result && !result.success) {
      setError(result.error ?? "Something went wrong.");
    }

    setSaving(false);
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const rawFiles = e.target.files;
    if (!rawFiles || rawFiles.length === 0) return;
    const fileList = Array.from(rawFiles);

    if (mode === "create") {
      const remainingSlots = MAX_IMAGES_PER_PRODUCT - pendingCreateFiles.length;
      const toAdd = fileList.slice(0, remainingSlots).map((file) => ({
        file,
        previewUrl: URL.createObjectURL(file),
      }));
      setPendingCreateFiles((prev) => [...prev, ...toAdd]);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (!product) return;
    setUploading(true);
    setError(null);
    setCompressionSummary(null);
    setUploadPercent(5);
    setUploadStage(`Preparing ${fileList.length} ${fileList.length === 1 ? "photo" : "photos"}...`);

    try {
      const compressedFiles: File[] = [];
      let totalOriginalBytes = 0;
      let totalCompressedBytes = 0;

      for (let i = 0; i < fileList.length; i++) {
        const file = fileList[i];
        const progressBase = Math.round(10 + (i / fileList.length) * 50);
        setUploadPercent(progressBase);
        setUploadStage(`Compressing image ${i + 1} of ${fileList.length} (WebP optimization)...`);

        const result = await compressImageInBrowser(file);
        compressedFiles.push(result.file);
        totalOriginalBytes += result.originalSize;
        totalCompressedBytes += result.compressedSize;
      }

      setUploadPercent(65);
      const savedPercent = totalOriginalBytes > 0
        ? Math.round(((totalOriginalBytes - totalCompressedBytes) / totalOriginalBytes) * 100)
        : 0;

      const summaryText = `Compressed ${formatFileSize(totalOriginalBytes)} âž” ${formatFileSize(totalCompressedBytes)} (${savedPercent}% saved)`;
      setCompressionSummary(summaryText);

      setUploadStage(`Uploading optimized WebP ${fileList.length === 1 ? "photo" : "photos"} to cloud storage...`);
      setUploadPercent(80);

      const formData = new FormData();
      for (const file of compressedFiles) {
        formData.append("images", file);
      }

      const result = await uploadProductImages(product.id, formData);

      setUploadPercent(100);
      setUploadStage("Complete!");

      if (!result.success) {
        setError(result.error ?? "Failed to upload images.");
      } else {
        setSuccess(`Photo uploaded successfully! ${summaryText}`);
        setTimeout(() => setSuccess(null), 5000);
      }
    } catch (err) {
      console.error("Upload error:", err);
      setError("An unexpected error occurred during compression or upload.");
    } finally {
      setTimeout(() => {
        setUploading(false);
        setUploadPercent(0);
        setUploadStage("");
      }, 1200);
      if (fileInputRef.current) fileInputRef.current.value = "";
      router.refresh();
    }
  }

  async function handleDeleteImage(imageId: string) {
    const result = await deleteProductImage(imageId);
    if (!result.success) {
      setError(result.error ?? "Failed to delete image.");
    }
    router.refresh();
  }

  // Derived media groupings
  const standardImages = images.filter(
    (img) =>
      !img.alt_text?.includes("[3D_MODEL]") &&
      !img.alt_text?.includes("[360_VIEW]") &&
      !img.storage_path?.toLowerCase().endsWith(".glb") &&
      !img.storage_path?.toLowerCase().endsWith(".gltf")
  );

  const model3dImage = images.find(
    (img) =>
      img.alt_text?.includes("[3D_MODEL]") ||
      img.storage_path?.toLowerCase().endsWith(".glb") ||
      img.storage_path?.toLowerCase().endsWith(".gltf")
  );

  const images360List = images.filter((img) => img.alt_text?.includes("[360_VIEW]"));

  async function handle3dModelFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (mode === "create") {
      setPending3dFile(file);
      setSuccess(`3D model "${file.name}" selected.`);
      setTimeout(() => setSuccess(null), 3000);
      return;
    }

    if (!product) return;
    setIsUploading3d(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("model", file);
      const res = await uploadProduct3DModel(product.id, fd);
      if (!res.success) {
        setError(res.error || "Failed to upload 3D model.");
      } else {
        setSuccess("3D Model uploaded successfully!");
        setTimeout(() => setSuccess(null), 3000);
      }
    } catch (err) {
      setError("Failed to upload 3D model file.");
    } finally {
      setIsUploading3d(false);
      if (modelInputRef.current) modelInputRef.current.value = "";
      router.refresh();
    }
  }

  async function handleSave3dUrl() {
    if (!model3dUrlInput.trim()) return;

    if (mode === "create") {
      setSuccess("3D Model URL attached.");
      setTimeout(() => setSuccess(null), 3000);
      return;
    }

    if (!product) return;
    setIsUploading3d(true);
    setError(null);
    try {
      const res = await saveProduct3DModelUrl(product.id, model3dUrlInput.trim());
      if (!res.success) {
        setError(res.error || "Failed to save 3D model URL.");
      } else {
        setSuccess("3D Model URL linked successfully!");
        setModel3dUrlInput("");
        setTimeout(() => setSuccess(null), 3000);
      }
    } catch (err) {
      setError("Failed to link 3D model URL.");
    } finally {
      setIsUploading3d(false);
      router.refresh();
    }
  }

  async function handleDelete3dModel() {
    if (mode === "create") {
      setPending3dFile(null);
      setModel3dUrlInput("");
      return;
    }
    if (!product) return;
    setIsUploading3d(true);
    try {
      const res = await deleteProduct3DModel(product.id);
      if (!res.success) setError(res.error || "Failed to delete 3D model.");
    } finally {
      setIsUploading3d(false);
      router.refresh();
    }
  }

  async function handle360FileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const rawFiles = e.target.files;
    if (!rawFiles || rawFiles.length === 0) return;
    const fileList = Array.from(rawFiles);

    if (mode === "create") {
      const toAdd = fileList.map((file) => ({
        file,
        previewUrl: URL.createObjectURL(file),
      }));
      setPending360Files((prev) => [...prev, ...toAdd]);
      return;
    }

    if (!product) return;
    setIsUploading360(true);
    setError(null);
    try {
      const fd = new FormData();
      for (const f of fileList) {
        fd.append("images360", f);
      }
      const res = await uploadProduct360Images(product.id, fd);
      if (!res.success) {
        setError(res.error || "Failed to upload 360 images.");
      } else {
        setSuccess(`${res.count} 360° spin frames uploaded successfully!`);
        setTimeout(() => setSuccess(null), 4000);
      }
    } catch (err) {
      setError("Failed to upload 360 spin images.");
    } finally {
      setIsUploading360(false);
      if (spin360InputRef.current) spin360InputRef.current.value = "";
      router.refresh();
    }
  }

  async function handleDelete360() {
    if (mode === "create") {
      setPending360Files([]);
      return;
    }
    if (!product) return;
    setIsUploading360(true);
    try {
      const res = await deleteProduct360Images(product.id);
      if (!res.success) setError(res.error || "Failed to delete 360 images.");
    } finally {
      setIsUploading360(false);
      router.refresh();
    }
  }

  function addVariant() {
    setFormVariants([...formVariants, { name: "", stockQuantity: "0" }]);
  }

  function removeVariant(index: number) {
    setFormVariants(formVariants.filter((_, i) => i !== index));
  }

  function updateVariant(
    index: number,
    field: "name" | "stockQuantity",
    value: string
  ) {
    const updated = [...formVariants];
    updated[index] = { ...updated[index], [field]: value };
    setFormVariants(updated);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl">
      {/* Status messages */}
      {error && (
        <div
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {error}
        </div>
      )}
      {success && (
        <div
          className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
          role="status"
        >
          {success}
        </div>
      )}

      {/* Product Photos (Enabled for both Create and Edit) */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="block text-sm font-medium">Product Photos</label>
          <span className="text-xs text-muted-foreground">
            {mode === "create"
              ? (pendingCreateFiles.length + "/" + MAX_IMAGES_PER_PRODUCT + " photos selected")
              : (standardImages.length + "/" + MAX_IMAGES_PER_PRODUCT + " photos uploaded")}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 mb-3">
          {/* Create Mode: Local Pending Photos */}
          {mode === "create" &&
            pendingCreateFiles.map((item, idx) => (
              <div
                key={idx}
                className="relative group aspect-square rounded-md overflow-hidden border border-border bg-black/40 flex items-center justify-center"
              >
                <img
                  src={item.previewUrl}
                  alt={"Preview " + (idx + 1)}
                  className="h-full w-full object-contain p-1"
                />
                {idx === 0 && (
                  <span className="absolute bottom-1 left-1 bg-amber-500 text-black text-[10px] font-bold px-1.5 py-0.5 rounded shadow">
                    Cover / Hero
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(item.previewUrl);
                    setPendingCreateFiles((prev) => prev.filter((_, i) => i !== idx));
                  }}
                  className="absolute top-1 right-1 rounded-full bg-white/90 p-1 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-50 text-red-600 shadow"
                  aria-label="Remove photo"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            ))}

          {/* Edit Mode: Uploaded Images from Cloud */}
          {mode === "edit" &&
            standardImages.map((img, idx) => (
              <div
                key={img.id}
                className="relative group aspect-square rounded-md overflow-hidden border border-border bg-black/40 flex items-center justify-center"
              >
                <img
                  src={img.url}
                  alt={img.alt_text ?? "Product image"}
                  className="h-full w-full object-contain p-1"
                />
                {idx === 0 && (
                  <span className="absolute bottom-1 left-1 bg-amber-500 text-black text-[10px] font-bold px-1.5 py-0.5 rounded shadow">
                    Cover / Hero
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => handleDeleteImage(img.id)}
                  className="absolute top-1 right-1 rounded-full bg-white/90 p-1 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-50 text-red-600 shadow"
                  aria-label="Delete image"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            ))}

          {/* Add Photo Button */}
          {(mode === "create" ? pendingCreateFiles.length : standardImages.length) < MAX_IMAGES_PER_PRODUCT && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="aspect-square rounded-md border-2 border-dashed border-border flex flex-col items-center justify-center text-muted-foreground hover:border-primary hover:text-primary transition-colors disabled:opacity-50"
            >
              {uploading ? (
                <span className="text-xs">Uploading...</span>
              ) : (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  <span className="text-xs mt-1">Add photos</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Real-time Image Compression & Upload Progress Bar */}
        {uploading && (
          <div className="mt-3 p-4 rounded-xl border border-primary/25 bg-primary/5 space-y-2.5 transition-all shadow-xs animate-in fade-in duration-200">
            <div className="flex items-center justify-between text-xs font-semibold text-foreground">
              <span className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-primary"></span>
                </span>
                <span>{uploadStage || "Compressing & optimizing image..."}</span>
              </span>
              <span className="font-mono text-primary font-bold">{uploadPercent + "%"}</span>
            </div>

            <div className="w-full bg-muted/80 rounded-full h-2.5 overflow-hidden border border-border/50">
              <div
                className="bg-primary h-2.5 rounded-full transition-all duration-300 ease-out shadow-xs"
                style={{ width: uploadPercent + "%" }}
              ></div>
            </div>

            <div className="flex flex-wrap items-center justify-between text-[11px] text-muted-foreground pt-0.5 gap-2">
              <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                <span>âš¡</span>
                <span>Auto-converting to modern WebP (stripping heavy EXIF/GPS data)</span>
              </span>
              {compressionSummary && (
                <span className="font-semibold text-foreground bg-background px-2 py-0.5 rounded border border-border/60">
                  {compressionSummary}
                </span>
              )}
            </div>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple
          onChange={handleImageUpload}
          className="hidden"
        />
      </div>

      {/* ─────────────────────────────────────────────────────────────
          UNIVERSAL ENGINE: INTERACTIVE 3D MODEL & 360° STUDIO ASSETS
      ───────────────────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-border/80 bg-neutral-900/40 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/50 pb-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <RotateCw className="w-4 h-4 text-emerald-500" />
              <Box className="w-4 h-4 text-amber-500" />
              <label className="text-sm font-bold text-foreground">
                3D Models &amp; 360° Studio (Universal Engine)
              </label>
              <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/20">
                All Themes
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Provide a real 3D model (.glb / .gltf) or a 360° turntable photo sequence to enable interactive 360° viewing across all storefront themes.
            </p>
          </div>

          {/* Test / Live Preview button if any 3D/360 assets exist */}
          {(model3dImage || pending3dFile || images360List.length > 0 || pending360Files.length > 0 || standardImages.length > 0) && (
            <button
              type="button"
              onClick={() => setShowStudioPreview(!showStudioPreview)}
              className="self-start sm:self-auto px-3 py-1.5 text-xs font-semibold rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white border border-neutral-700 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              {showStudioPreview ? "Hide 3D Preview" : "Live 3D/360 Preview"}
            </button>
          )}
        </div>

        {/* Live Interactive Preview Box */}
        {showStudioPreview && (
          <div className="rounded-xl border border-neutral-800 bg-black/60 p-3 space-y-2">
            <div className="flex items-center justify-between px-2">
              <span className="text-xs font-bold text-neutral-700 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                Storefront Interactive 360° &amp; 3D Studio Preview
              </span>
              <span className="text-[10px] text-neutral-500">
                Drag horizontally to rotate turntable • Pinch to zoom
              </span>
            </div>
            <Product3DViewer
              productName={name || "Product Preview"}
              images={standardImages.map((img) => ({ url: img.url, altText: img.alt_text }))}
              images360={
                images360List.length > 0
                  ? images360List.map((img) => img.url)
                  : pending360Files.map((item) => item.previewUrl)
              }
              model3dUrl={model3dImage?.url || (pending3dFile ? URL.createObjectURL(pending3dFile) : null)}
              heightClass="h-[320px] sm:h-[400px]"
              showModeTabs={true}
            />
          </div>
        )}

        {/* Sub-Tabs: 3D Model vs 360° Turntable Sequence */}
        <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-lg w-fit border border-border/50">
          <button
            type="button"
            onClick={() => setActiveMediaTab("3d")}
            className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeMediaTab === "3d"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Box className="w-3.5 h-3.5 text-amber-500" />
            3D Model (.glb / .gltf)
            {(model3dImage || pending3dFile) && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveMediaTab("360")}
            className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeMediaTab === "360"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <RotateCw className="w-3.5 h-3.5 text-emerald-500" />
            360° Photo Sequence
            {(images360List.length > 0 || pending360Files.length > 0) && (
              <span className="text-[10px] px-1.5 py-0.2 bg-emerald-500/20 text-emerald-400 font-bold rounded-full">
                {images360List.length || pending360Files.length}
              </span>
            )}
          </button>
        </div>

        {/* TAB 1: 3D MODEL CONFIGURATION */}
        {activeMediaTab === "3d" && (
          <div className="space-y-3">
            {model3dImage || pending3dFile ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
                    <Box className="w-5 h-5 text-emerald-500" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-foreground">
                        {pending3dFile ? pending3dFile.name : "3D Model File Attached"}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded">
                        Active .GLB
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate max-w-md mt-0.5">
                      {pending3dFile
                        ? `${(pending3dFile.size / (1024 * 1024)).toFixed(2)} MB • Ready to save`
                        : model3dImage?.url || "Available in 3D & AR Viewer"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => modelInputRef.current?.click()}
                    disabled={isUploading3d}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-border bg-background hover:bg-muted text-foreground transition-colors cursor-pointer"
                  >
                    Replace Model
                  </button>
                  <button
                    type="button"
                    onClick={handleDelete3dModel}
                    disabled={isUploading3d}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-600 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {/* File Upload Box */}
                <div
                  onClick={() => modelInputRef.current?.click()}
                  className="rounded-xl border-2 border-dashed border-border/80 hover:border-primary/80 bg-background/50 hover:bg-muted/40 p-5 text-center cursor-pointer transition-colors flex flex-col items-center justify-center gap-2"
                >
                  <div className="w-10 h-10 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-foreground block">
                      {isUploading3d ? "Uploading 3D Model..." : "Upload 3D Model File (.glb, .gltf)"}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      Maximum 60MB. WebXR and Apple AR QuickLook compatible.
                    </span>
                  </div>
                </div>

                {/* Or paste CDN URL */}
                <div className="flex items-center gap-2 pt-1">
                  <div className="relative flex-1">
                    <LinkIcon className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="url"
                      value={model3dUrlInput}
                      onChange={(e) => setModel3dUrlInput(e.target.value)}
                      placeholder="Or enter external 3D model CDN URL (e.g. https://.../model.glb)"
                      className="block w-full rounded-md border border-input bg-background pl-8 pr-3 py-2 text-xs placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSave3dUrl}
                    disabled={!model3dUrlInput.trim() || isUploading3d}
                    className="px-3.5 py-2 text-xs font-bold rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    Save URL
                  </button>
                </div>
              </div>
            )}

            <input
              ref={modelInputRef}
              type="file"
              accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
              onChange={handle3dModelFileChange}
              className="hidden"
            />
          </div>
        )}

        {/* TAB 2: 360° TURNTABLE PHOTO SEQUENCE */}
        {activeMediaTab === "360" && (
          <div className="space-y-3">
            {images360List.length > 0 || pending360Files.length > 0 ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground flex items-center gap-2">
                    <RotateCw className="w-3.5 h-3.5 text-emerald-500" />
                    {mode === "create" ? pending360Files.length : images360List.length} Rotational Frames Loaded
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => spin360InputRef.current?.click()}
                      disabled={isUploading360}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-border bg-background hover:bg-muted text-foreground transition-colors cursor-pointer"
                    >
                      + Add More Frames
                    </button>
                    <button
                      type="button"
                      onClick={handleDelete360}
                      disabled={isUploading360}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-600 transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Clear All
                    </button>
                  </div>
                </div>

                {/* Horizontal Rotational Filmstrip */}
                <div className="flex items-center gap-2 overflow-x-auto pb-2 border border-border/50 rounded-xl p-2 bg-black/30">
                  {mode === "create"
                    ? pending360Files.map((item, idx) => (
                        <div
                          key={idx}
                          className="relative aspect-square w-14 shrink-0 rounded-md border border-border overflow-hidden bg-black/50"
                        >
                          <img
                            src={item.previewUrl}
                            alt={`Spin frame ${idx + 1}`}
                            className="w-full h-full object-contain p-0.5"
                          />
                          <span className="absolute bottom-0 inset-x-0 bg-black/80 text-[8px] text-center text-neutral-300 font-mono">
                            {idx + 1}
                          </span>
                        </div>
                      ))
                    : images360List.map((img, idx) => (
                        <div
                          key={img.id}
                          className="relative aspect-square w-14 shrink-0 rounded-md border border-border overflow-hidden bg-black/50"
                        >
                          <img
                            src={img.url}
                            alt={`Spin frame ${idx + 1}`}
                            className="w-full h-full object-contain p-0.5"
                          />
                          <span className="absolute bottom-0 inset-x-0 bg-black/80 text-[8px] text-center text-neutral-300 font-mono">
                            {idx + 1}
                          </span>
                        </div>
                      ))}
                </div>
              </div>
            ) : (
              <div
                onClick={() => spin360InputRef.current?.click()}
                className="rounded-xl border-2 border-dashed border-border/80 hover:border-primary/80 bg-background/50 hover:bg-muted/40 p-5 text-center cursor-pointer transition-colors flex flex-col items-center justify-center gap-2"
              >
                <div className="w-10 h-10 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
                  <RotateCw className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs font-bold text-foreground block">
                    {isUploading360 ? "Uploading 360° Spin Photos..." : "Upload 360° Spin Photo Sequence"}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Select 8 to 36 sequential photos captured at rotating angles around the item.
                  </span>
                </div>
              </div>
            )}

            <input
              ref={spin360InputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handle360FileChange}
              className="hidden"
            />
          </div>
        )}
      </div>

      {/* Hero Showcase Option */}
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 flex items-start gap-3">
        <input
          id="hero-featured"
          type="checkbox"
          checked={isHeroFeatured}
          onChange={(e) => setIsHeroFeatured(e.target.checked)}
          className="mt-1 h-4 w-4 rounded border-gray-300 text-amber-600 focus:ring-amber-500"
        />
        <div>
          <label htmlFor="hero-featured" className="text-sm font-semibold text-foreground cursor-pointer flex items-center gap-1.5">
            <span>â˜… Feature in Hero Section / Showcase</span>
          </label>
          <p className="text-xs text-muted-foreground mt-0.5">
            When checked, this product and its photos are prominently showcased in the store&apos;s hero section. Tapping the hero showcase immediately opens this piece for direct ordering.
          </p>
        </div>
      </div>

      {/* Product name */}
      <div>
        <label htmlFor="product-name" className="block text-sm font-medium mb-1.5">
          Product name
        </label>
        <input
          id="product-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={200}
          placeholder="e.g. Black Baggy T-Shirt"
          className="block w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
        />
      </div>

      {/* Price & COGS row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label htmlFor="product-price" className="block text-sm font-medium mb-1.5">
            Selling Price ({CURRENCY_SYMBOL})
          </label>
          <input
            id="product-price"
            type="number"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
            min="0"
            step="0.01"
            placeholder="0"
            className="block w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>
        <div>
          <label htmlFor="product-sale-price" className="block text-sm font-medium mb-1.5">
            Sale Price ({CURRENCY_SYMBOL})
          </label>
          <input
            id="product-sale-price"
            type="number"
            value={salePrice}
            onChange={(e) => setSalePrice(e.target.value)}
            min="0"
            step="0.01"
            placeholder="Optional"
            className="block w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>
        <div>
          <label htmlFor="product-cost-price" className="block text-sm font-medium mb-1.5">
            Cost per item ({CURRENCY_SYMBOL})
          </label>
          <input
            id="product-cost-price"
            type="number"
            value={costPerItem}
            onChange={(e) => setCostPerItem(e.target.value)}
            min="0"
            step="0.01"
            placeholder="Cost to produce/buy"
            className="block w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>

      {/* SKU & Barcode row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="product-sku" className="block text-sm font-medium mb-1.5">
            SKU (Stock Keeping Unit)
          </label>
          <input
            id="product-sku"
            type="text"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            placeholder="e.g. TSH-BLK-001"
            className="block w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>
        <div>
          <label htmlFor="product-barcode" className="block text-sm font-medium mb-1.5">
            Barcode (ISBN, UPC, GTIN)
          </label>
          <input
            id="product-barcode"
            type="text"
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
            placeholder="e.g. 8901234567890"
            className="block w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>

      {/* Category */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label htmlFor="product-category" className="block text-sm font-medium">
            Category
          </label>
          {!isAddingCategory && (
            <button
              type="button"
              onClick={() => {
                setIsAddingCategory(true);
                setCatError(null);
              }}
              className="text-xs text-primary font-medium hover:underline inline-flex items-center gap-1"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              + New Category
            </button>
          )}
        </div>

        {isAddingCategory ? (
          <div className="space-y-2 rounded-md border border-border p-3 bg-muted/40">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Category name (e.g. Summer Collection)"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleCreateCategoryInline();
                  } else if (e.key === "Escape") {
                    setIsAddingCategory(false);
                  }
                }}
                className="flex-1 rounded-md border border-input bg-background px-3 py-1.5 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
              />
              <button
                type="button"
                onClick={handleCreateCategoryInline}
                disabled={catCreating || !newCatName.trim()}
                className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
              >
                {catCreating ? "Creating..." : "Save & Select"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsAddingCategory(false);
                  setNewCatName("");
                  setCatError(null);
                }}
                className="rounded-md border border-border px-2.5 py-1.5 text-xs hover:bg-accent transition-colors"
              >
                Cancel
              </button>
            </div>
            {catError && (
              <p className="text-xs text-destructive">{catError}</p>
            )}
          </div>
        ) : (
          <select
            id="product-category"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="block w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="">No category (Uncategorized)</option>
            {categoryList.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Description */}
      <div>
        <label htmlFor="product-description" className="block text-sm font-medium mb-1.5">
          Description
        </label>
        <textarea
          id="product-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          placeholder="General product description..."
          className="block w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary resize-y"
        />
      </div>

      {/* Product Overview (Bullet points / Highlights) */}
      <div>
        <label htmlFor="product-overview" className="block text-sm font-medium mb-1.5">
          Product Overview &amp; Key Features
        </label>
        <textarea
          id="product-overview"
          value={overview}
          onChange={(e) => setOverview(e.target.value)}
          rows={3}
          placeholder="e.g.&#10;• Tailored relaxed fit for all-day comfort&#10;• Heavyweight 280 GSM cotton blend&#10;• Reinforced double-stitched seams"
          className="block w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary resize-y font-mono text-xs"
        />
        <p className="text-[11px] text-muted-foreground mt-1">
          Each line appears as a curated bullet point in the website&apos;s product modal overview.
        </p>
      </div>

      {/* Product Care Instructions */}
      <div>
        <label htmlFor="product-care" className="block text-sm font-medium mb-1.5">
          Product Care &amp; Washing Instructions
        </label>
        <textarea
          id="product-care"
          value={productCare}
          onChange={(e) => setProductCare(e.target.value)}
          rows={2}
          placeholder="e.g. Machine wash cold with similar colors. Do not bleach. Tumble dry low or hang dry."
          className="block w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary resize-y"
        />
        <p className="text-[11px] text-muted-foreground mt-1">
          Specific washing, drying, and maintenance tips shown directly to shoppers.
        </p>
      </div>

      {/* Variants / Sizes */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="block text-sm font-medium">
            Sizes / Variants
          </label>
          <button
            type="button"
            onClick={addVariant}
            className="text-sm text-primary hover:text-primary/80 font-medium"
          >
            + Add size
          </button>
        </div>
        {formVariants.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No sizes added. Stock will be tracked for the product as a whole.
          </p>
        ) : (
          <div className="space-y-2">
            {formVariants.map((variant, index) => (
              <div key={index} className="flex items-center gap-2">
                <input
                  type="text"
                  value={variant.name}
                  onChange={(e) =>
                    updateVariant(index, "name", e.target.value)
                  }
                  placeholder="Size name (e.g. S, M, L)"
                  required
                  className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
                />
                <input
                  type="number"
                  value={variant.stockQuantity}
                  onChange={(e) =>
                    updateVariant(index, "stockQuantity", e.target.value)
                  }
                  min="0"
                  placeholder="Stock"
                  className="w-20 rounded-md border border-input bg-background px-3 py-2 text-sm text-center focus:border-primary focus:ring-1 focus:ring-primary"
                />
                <button
                  type="button"
                  onClick={() => removeVariant(index)}
                  className="p-2 text-muted-foreground hover:text-red-600 transition-colors"
                  aria-label="Remove variant"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Stock (only when no variants) */}
      {formVariants.length === 0 && (
        <div>
          <div className="flex items-center gap-3 mb-2">
            <input
              id="stock-tracking"
              type="checkbox"
              checked={stockTrackingEnabled}
              onChange={(e) => setStockTrackingEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-input text-primary focus:ring-primary"
            />
            <label htmlFor="stock-tracking" className="text-sm font-medium">
              Track stock
            </label>
          </div>
          {stockTrackingEnabled && (
            <div>
              <label
                htmlFor="product-stock"
                className="block text-sm font-medium mb-1.5"
              >
                Stock quantity
              </label>
              <input
                id="product-stock"
                type="number"
                value={stockQuantity}
                onChange={(e) => setStockQuantity(e.target.value)}
                min="0"
                className="w-32 rounded-md border border-input bg-background px-3 py-2.5 text-sm focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>
          )}
        </div>
      )}

      {/* Publishing & Sales Channels */}
      <div className="rounded-lg border border-border p-4 space-y-3 bg-card">
        <div className="flex items-center justify-between">
          <label className="block text-sm font-semibold">Publishing &amp; Sales Channels</label>
          <span className="text-xs text-muted-foreground">{publishingChannels.length} channels selected</span>
        </div>
        <div className="space-y-2">
          {["Online Store", "Point of Sale", "Shopify Markets"].map((ch) => {
            const isChecked = publishingChannels.includes(ch);
            return (
              <label key={ch} className="flex items-center justify-between text-sm cursor-pointer py-1 border-b border-border/40 last:border-0">
                <span>{ch}</span>
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setPublishingChannels((prev) => [...prev, ch]);
                    } else {
                      setPublishingChannels((prev) => prev.filter((x) => x !== ch));
                    }
                  }}
                  className="h-4 w-4 rounded border-input text-primary focus:ring-primary"
                />
              </label>
            );
          })}
        </div>
      </div>

      {/* Shipping */}
      <div className="rounded-lg border border-border p-4 space-y-3 bg-card">
        <label className="flex items-center justify-between text-sm font-semibold cursor-pointer">
          <span>This is a physical product (requires shipping)</span>
          <input
            type="checkbox"
            checked={shippingRequired}
            onChange={(e) => setShippingRequired(e.target.checked)}
            className="h-4 w-4 rounded border-input text-primary focus:ring-primary"
          />
        </label>
        {shippingRequired && (
          <div className="pt-2">
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              Weight
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                step="0.01"
                min="0"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                placeholder="0.0"
                className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary"
              />
              <select
                value={weightUnit}
                onChange={(e) => setWeightUnit(e.target.value)}
                className="w-24 rounded-md border border-input bg-background px-3 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary"
              >
                <option value="kg">kg</option>
                <option value="g">g</option>
                <option value="lb">lb</option>
                <option value="oz">oz</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Organization: Type, Vendor, Collections, Tags */}
      <div className="rounded-lg border border-border p-4 space-y-4 bg-card">
        <div className="font-semibold text-sm">Product Organization</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="product-type" className="block text-xs font-medium text-muted-foreground mb-1">
              Product Type
            </label>
            <input
              id="product-type"
              type="text"
              value={productType}
              onChange={(e) => setProductType(e.target.value)}
              placeholder="e.g. T-Shirt, Footwear, Perfume"
              className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>
          <div>
            <label htmlFor="product-vendor" className="block text-xs font-medium text-muted-foreground mb-1">
              Vendor / Brand
            </label>
            <input
              id="product-vendor"
              type="text"
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
              placeholder="e.g. My Store"
              className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        <div>
          <label htmlFor="product-collections" className="block text-xs font-medium text-muted-foreground mb-1">
            Collections
          </label>
          <div className="flex flex-wrap gap-2 pt-1">
            {["Home page", "New Arrivals", "Best Sellers", "Summer 2026"].map((col) => {
              const active = selectedCollections.includes(col);
              return (
                <button
                  key={col}
                  type="button"
                  onClick={() => {
                    if (active) {
                      setSelectedCollections((prev) => prev.filter((c) => c !== col));
                    } else {
                      setSelectedCollections((prev) => [...prev, col]);
                    }
                  }}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                    active
                      ? "bg-primary text-primary-foreground border-primary font-medium"
                      : "bg-muted/40 text-muted-foreground border-border hover:bg-muted"
                  }`}
                >
                  {col} {active ? "âœ“" : "+"}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="product-tags" className="block text-xs font-medium text-muted-foreground mb-1">
            Tags (comma-separated)
          </label>
          <input
            id="product-tags"
            type="text"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="cotton, summer, unisex, casual"
            className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>

      {/* Search Engine Optimization (SEO) */}
      <div className="rounded-lg border border-border p-4 space-y-4 bg-card">
        <div className="flex items-center justify-between">
          <div className="font-semibold text-sm">Search Engine Listing</div>
          <span className="text-xs text-muted-foreground">Google preview</span>
        </div>

        {/* Live Search Snippet */}
        <div className="bg-muted/40 border border-border/70 rounded-md p-3 text-xs space-y-1">
          <div className="text-blue-600 dark:text-blue-400 font-medium text-sm truncate">
            {seoTitle || name || "Product Title"}
          </div>
          <div className="text-emerald-700 dark:text-emerald-400 font-mono text-[11px] truncate">
            https://store.zedwix.studio/products/{seoHandle || (name ? name.toLowerCase().replace(/[^a-z0-9]+/g, "-") : "handle")}
          </div>
          <div className="text-muted-foreground line-clamp-2 text-xs">
            {seoDescription || description || "Add a meta description to see how your product listing might look in search results."}
          </div>
        </div>

        <div className="space-y-3 pt-1">
          <div>
            <label htmlFor="seo-title" className="block text-xs font-medium text-muted-foreground mb-1">
              Page title
            </label>
            <input
              id="seo-title"
              type="text"
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              placeholder={name || "SEO Page title"}
              className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>
          <div>
            <label htmlFor="seo-description" className="block text-xs font-medium text-muted-foreground mb-1">
              Meta description
            </label>
            <textarea
              id="seo-description"
              rows={2}
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
              placeholder="Search engine meta description..."
              className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary resize-y"
            />
          </div>
          <div>
            <label htmlFor="seo-handle" className="block text-xs font-medium text-muted-foreground mb-1">
              URL handle
            </label>
            <input
              id="seo-handle"
              type="text"
              value={seoHandle}
              onChange={(e) => setSeoHandle(e.target.value)}
              placeholder="product-url-slug"
              className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>
      </div>

      {/* Status */}
      <div>
        <label className="block text-sm font-medium mb-2">Status</label>
        <div className="flex gap-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="status"
              value="published"
              checked={status === "published"}
              onChange={() => setStatus("published")}
              className="h-4 w-4 text-primary focus:ring-primary"
            />
            <span className="text-sm">Active</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="status"
              value="draft"
              checked={status === "draft"}
              onChange={() => setStatus("draft")}
              className="h-4 w-4 text-primary focus:ring-primary"
            />
            <span className="text-sm">Draft</span>
          </label>
        </div>
      </div>

      {/* Submit */}
      <div className="flex items-center gap-3 pt-2">
        <button
          type="submit"
          disabled={saving}
          className="rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {saving
            ? "Saving..."
            : mode === "create"
            ? "Save product"
            : "Save changes"}
        </button>
        <button
          type="button"
          onClick={() => router.push("/dashboard/products")}
          className="rounded-md border border-border px-4 py-2.5 text-sm font-medium text-muted-foreground hover:bg-accent transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

