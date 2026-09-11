"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { createProduct, updateProduct } from "@/app/dashboard/products/actions";
import { createCategory } from "@/app/dashboard/categories/actions";
import {
  uploadProductImages,
  deleteProductImage,
} from "@/app/dashboard/products/image-actions";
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

  const [name, setName] = useState(product?.name ?? "");
  const [price, setPrice] = useState(product?.price?.toString() ?? "");
  const [salePrice, setSalePrice] = useState(
    product?.sale_price?.toString() ?? ""
  );
  const [categoryList, setCategoryList] = useState(categories);
  const [categoryId, setCategoryId] = useState(product?.category_id ?? "");
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [catCreating, setCatCreating] = useState(false);
  const [catError, setCatError] = useState<string | null>(null);
  const [description, setDescription] = useState(product?.description ?? "");
  const [stockTrackingEnabled, setStockTrackingEnabled] = useState(
    product?.stock_tracking_enabled ?? true
  );
  const [stockQuantity, setStockQuantity] = useState(
    product?.stock_quantity?.toString() ?? "0"
  );
  const [status, setStatus] = useState(product?.status ?? "draft");

  // Variants
  const [formVariants, setFormVariants] = useState<
    { id?: string; name: string; stockQuantity: string }[]
  >(
    variants.map((v) => ({
      id: v.id,
      name: v.name,
      stockQuantity: v.stock_quantity.toString(),
    }))
  );

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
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
    }));

    const totalVariantStock = parsedVariants.reduce((sum, v) => sum + v.stockQuantity, 0);
    const computedStock = parsedVariants.length > 0 ? totalVariantStock : parseInt(stockQuantity) || 0;

    const formData = {
      name,
      price: parseFloat(price) || 0,
      salePrice: salePrice ? parseFloat(salePrice) : null,
      categoryId: categoryId || null,
      description: description || null,
      stockTrackingEnabled,
      stockQuantity: stockTrackingEnabled ? computedStock : 0,
      status,
      variants: parsedVariants,
    };

    let result;
    if (mode === "create") {
      result = await createProduct(formData);
      if (result.success && result.productId) {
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
    const files = e.target.files;
    if (!files || files.length === 0 || !product) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    for (const file of Array.from(files)) {
      formData.append("images", file);
    }

    const result = await uploadProductImages(product.id, formData);
    if (!result.success) {
      setError(result.error ?? "Failed to upload images.");
    }

    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
    router.refresh();
  }

  async function handleDeleteImage(imageId: string) {
    const result = await deleteProductImage(imageId);
    if (!result.success) {
      setError(result.error ?? "Failed to delete image.");
    }
    router.refresh();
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

      {/* Images (edit mode only) */}
      {mode === "edit" && product && (
        <div>
          <label className="block text-sm font-medium mb-2">Photos</label>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 mb-3">
            {images.map((img) => (
              <div
                key={img.id}
                className="relative group aspect-square rounded-md overflow-hidden border border-border bg-muted"
              >
                <img
                  src={img.url}
                  alt={img.alt_text ?? "Product image"}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => handleDeleteImage(img.id)}
                  className="absolute top-1 right-1 rounded-full bg-white/90 p-1 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-50"
                  aria-label="Delete image"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-red-600">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            ))}

            {images.length < MAX_IMAGES_PER_PRODUCT && (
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
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                    <span className="text-xs mt-1">Add photo</span>
                  </>
                )}
              </button>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            onChange={handleImageUpload}
            className="hidden"
          />
        </div>
      )}

      {mode === "create" && (
        <p className="text-sm text-muted-foreground">
          You can add photos after saving the product.
        </p>
      )}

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

      {/* Price row */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="product-price" className="block text-sm font-medium mb-1.5">
            Price ({CURRENCY_SYMBOL})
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
            Sale price ({CURRENCY_SYMBOL})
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
          rows={4}
          placeholder="Describe your product..."
          className="block w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary resize-y"
        />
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
            <span className="text-sm">Published</span>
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
