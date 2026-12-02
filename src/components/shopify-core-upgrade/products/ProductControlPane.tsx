'use client';

import React, { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAgentPageContext } from '@/components/agent/AgentProvider';
import { VariantInventoryMatrix, GeneratedVariant } from './VariantInventoryMatrix';
import { DragHandleIcon, DeleteIcon, PlusIcon } from '../icons/PolarisIcons';
import { compressImageInBrowser } from '@/lib/client-image-compressor';
import { ContextualSaveBar } from '@/components/ui/contextual-save-bar';
import type { Product, ProductVariant, ProductImage, Category } from '@/lib/types';

interface MediaItem {
  id: string;
  url: string;
  name: string;
  file?: File;
  isExisting?: boolean;
}

interface ProductControlPaneProps {
  product?: Product;
  variants?: ProductVariant[];
  images?: (ProductImage & { url: string })[];
  categories?: Category[];
  mode?: 'create' | 'edit';
  currencyCode?: string;
}

export const ProductControlPane: React.FC<ProductControlPaneProps> = ({
  product,
  variants = [],
  images = [],
  categories = [],
  mode = 'create',
  currencyCode = 'PKR',
}) => {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const normalizeStatus = (raw?: string | null): 'published' | 'draft' =>
    raw === 'draft' ? 'draft' : 'published';

  // Form states
  const [title, setTitle] = useState(product?.name ?? '');
  const [description, setDescription] = useState(product?.description ?? '');
  const [status, setStatus] = useState<'published' | 'draft'>(normalizeStatus(product?.status));

  useAgentPageContext(
    'active_product_editor',
    'Currently viewed or edited product in the product editor.',
    {
      mode,
      productId: product?.id || null,
      title,
      description,
      status,
      price: product?.price ?? null,
      salePrice: product?.sale_price ?? null,
      stockQuantity: product?.stock_quantity ?? null,
      variantsCount: variants.length,
    }
  );
  const [price, setPrice] = useState(product?.price !== undefined && product?.price !== null ? String(product.price) : '');
  const [salePrice, setSalePrice] = useState(product?.sale_price !== undefined && product?.sale_price !== null ? String(product.sale_price) : '');
  const [sku, setSku] = useState(product?.sku ?? '');
  const [barcode, setBarcode] = useState(product?.barcode ?? '');
  const [stockQuantity, setStockQuantity] = useState(
    product?.stock_quantity !== undefined && product?.stock_quantity !== null ? String(product.stock_quantity) : '0'
  );
  const [weight, setWeight] = useState(
    product?.weight !== undefined && product?.weight !== null ? String(product.weight) : '0.5'
  );
  const [productType, setProductType] = useState(product?.product_type ?? '');
  const [vendor, setVendor] = useState(product?.vendor ?? '');
  const [categoryId, setCategoryId] = useState(product?.category_id ?? (categories[0]?.id || ''));
  const [enableVariants, setEnableVariants] = useState(variants.length > 0);

  // Media state
  const initialMedia: MediaItem[] = images.map((img) => ({
    id: img.id,
    url: img.url,
    name: img.alt_text || 'Product image',
    isExisting: true,
  }));
  const [mediaList, setMediaList] = useState<MediaItem[]>(initialMedia);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);

  // Variants state from matrix
  const [generatedVariants, setGeneratedVariants] = useState<GeneratedVariant[]>([]);

  // Feedback & Dirty states
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Drag and drop reordering
  const handleDragStart = (index: number) => {
    setDraggedIdx(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIdx === null || draggedIdx === index) return;
    const items = [...mediaList];
    const draggedItem = items[draggedIdx];
    items.splice(draggedIdx, 1);
    items.splice(index, 0, draggedItem);
    setDraggedIdx(index);
    setMediaList(items);
  };

  // Upload handling
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newItems: MediaItem[] = Array.from(files).map((f) => ({
      id: Math.random().toString(36).substring(2, 9),
      url: URL.createObjectURL(f),
      name: f.name,
      file: f,
      isExisting: false,
    }));

    setMediaList((prev) => [...prev, ...newItems]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemoveMedia = async (item: MediaItem) => {
    if (item.isExisting && product?.id) {
      await fetch(`/api/dashboard/products/${product.id}/images?imageId=${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
      });
    } else if (item.url) {
      URL.revokeObjectURL(item.url);
    }
    setMediaList((prev) => prev.filter((m) => m.id !== item.id));
  };

  // Form Submission
  const handleSaveProduct = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setSaving(true);

    try {
      const existingVariantByTitle = new Map(
        variants.map((ev) => [ev.name.toLowerCase().trim(), ev.id])
      );
      const parsedVariants = enableVariants
        ? generatedVariants.map((v) => {
            const cleanTitle = v.title.toLowerCase().trim();
            const matchedId =
              v.id && !v.id.startsWith('var_') ? v.id : existingVariantByTitle.get(cleanTitle);
            return {
              id: matchedId,
              name: v.title,
              stockQuantity: v.inventoryQuantity || 0,
              costPerItem: null,
              sku: v.sku?.trim() || null,
              barcode: null,
            };
          })
        : [];

      const manualStock = Math.max(0, parseInt(stockQuantity, 10) || 0);
      const computedStock =
        parsedVariants.length > 0
          ? parsedVariants.reduce((sum, v) => sum + v.stockQuantity, 0)
          : manualStock;

      const parsedPrice = parseFloat(price) || 0;
      const parsedSalePrice = salePrice.trim() ? parseFloat(salePrice) : null;
      const parsedWeight = parseFloat(weight);

      const payload = {
        name: title.trim(),
        price: parsedPrice,
        salePrice: parsedSalePrice !== null && !isNaN(parsedSalePrice) ? parsedSalePrice : null,
        costPerItem: null,
        sku: sku.trim() || null,
        barcode: barcode.trim() || null,
        categoryId: categoryId || null,
        description: description.trim() || null,
        overview: null,
        productCare: null,
        stockTrackingEnabled: true,
        stockQuantity: computedStock,
        status,
        isHeroFeatured: false,
        productType: productType.trim() || null,
        vendor: vendor.trim() || null,
        publishingChannels: ['Online Store', 'Point of Sale'],
        catalogs: [],
        shippingRequired: true,
        weight: !isNaN(parsedWeight) && parsedWeight >= 0 ? parsedWeight : 0.5,
        weightUnit: 'kg',
        tags: [],
        collections: ['Home page'],
        seoTitle: title.trim() || null,
        seoDescription: description.trim() || null,
        seoHandle: null,
        variants: parsedVariants,
      };

      let result: { success: boolean; productId?: string; error?: string };
      if (mode === 'create') {
        const res = await fetch('/api/dashboard/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        result = await res.json();
        if (!res.ok || !result.success || !result.productId) {
          throw new Error(result.error || 'Failed to create product.');
        }

        const newProductId = result.productId;

        // Upload any pending media items
        const pendingFiles = mediaList.filter((m) => m.file).map((m) => m.file!);
        if (pendingFiles.length > 0) {
          const uploadData = new FormData();
          for (const file of pendingFiles) {
            const compressed = await compressImageInBrowser(file);
            uploadData.append('images', compressed.file);
          }
          const imgRes = await fetch(`/api/dashboard/products/${newProductId}/images`, {
            method: 'POST',
            body: uploadData,
          });
          if (!imgRes.ok) {
            const imgJson = await imgRes.json().catch(() => ({}));
            console.warn('Image upload warning:', imgJson?.error);
          }
        }

        setSuccessMessage('Product created successfully with variants & media!');
        setIsDirty(false);
        setTimeout(() => {
          router.push('/dashboard/products');
          router.refresh();
        }, 900);
      } else if (product?.id) {
        const res = await fetch(`/api/dashboard/products/${product.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        result = await res.json();
        if (!res.ok || !result.success) {
          throw new Error(result.error || 'Failed to update product.');
        }

        // Upload any new media items
        const pendingFiles = mediaList.filter((m) => m.file).map((m) => m.file!);
        if (pendingFiles.length > 0) {
          const uploadData = new FormData();
          for (const file of pendingFiles) {
            const compressed = await compressImageInBrowser(file);
            uploadData.append('images', compressed.file);
          }
          await fetch(`/api/dashboard/products/${product.id}/images`, {
            method: 'POST',
            body: uploadData,
          });
        }

        setSuccessMessage('Product updated successfully!');
        setIsDirty(false);
        router.refresh();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'An error occurred while saving.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      {/* Messages */}
      {errorMessage && (
        <div className="p-3.5 bg-[#F5F5F5] border border-[#E5E5E5] text-[#7f1d1d] text-xs font-medium rounded-xl">
          {errorMessage}
        </div>
      )}
      {successMessage && (
        <div className="p-3.5 bg-[#F5F5F5] border border-[#E5E5E5] text-black text-xs font-medium rounded-xl">
          {successMessage}
        </div>
      )}

      {/* Top header bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold text-[#000000] tracking-tight">{title || 'Unsaved product'}</h1>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-medium rounded-md capitalize border ${
              status === 'published'
                ? 'bg-[#F5F5F5] text-black border-[#E5E5E5]'
                : 'bg-[#F5F5F5] text-black border-[#E5E5E5]'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${status === 'published' ? 'bg-black text-white' : 'bg-[#E5E5E5]'}`} />
            {status}
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => router.push('/dashboard/products')}
            className="h-9 px-3.5 text-xs font-medium border border-[#E5E5E5] bg-white text-[#000000] rounded-lg hover:bg-white transition-colors"
          >
            Discard
          </button>
          <button
            type="button"
            onClick={() => handleSaveProduct()}
            disabled={saving}
            className="h-9 px-4 text-xs font-medium bg-black text-white hover:bg-neutral-800 text-white rounded-lg transition-colors disabled:opacity-50"
          >
            {saving ? 'Saving...' : mode === 'create' ? 'Save product' : 'Update product'}
          </button>
        </div>
      </div>

      {/* Main split-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column: 2/3 main content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Card 1: Title & description */}
          <div className="bg-white border border-[#E5E5E5] rounded-xl p-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#000000] mb-1.5">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Classic crewneck shirt"
                className="w-full h-9 bg-white border border-[#E5E5E5] rounded-lg px-3 text-xs text-[#000000] placeholder:text-[#A3A3A3] focus:border-black focus:ring-2 focus:ring-[#000000]/15 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#000000] mb-1.5">Description</label>
              <textarea
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Product description, materials, details..."
                className="w-full bg-white border border-[#E5E5E5] rounded-lg px-3 py-2 text-xs text-[#000000] placeholder:text-[#A3A3A3] focus:border-black focus:ring-2 focus:ring-[#000000]/15 focus:outline-none resize-y"
              />
            </div>
          </div>

          {/* Card 2: Media management grid */}
          <div className="bg-white border border-[#E5E5E5] rounded-xl p-5 space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-sm font-semibold text-[#000000]">Media</h2>
                <p className="text-xs text-black mt-0.5">
                  Reorder images by dragging. The first image serves as the product cover.
                </p>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs font-medium text-[#000000] hover:underline inline-flex items-center gap-1"
              >
                <PlusIcon size={14} /> Add files
              </button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*"
                className="hidden"
                onChange={handleFileSelect}
              />
            </div>

            {/* Media grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              {mediaList.map((item, idx) => (
                <div
                  key={item.id}
                  draggable
                  onDragStart={() => handleDragStart(idx)}
                  onDragOver={(e) => handleDragOver(e, idx)}
                  className={`group relative rounded-lg border border-[#E5E5E5] overflow-hidden bg-[#FAFAFA] aspect-square flex items-center justify-center cursor-move transition-opacity ${
                    draggedIdx === idx ? 'opacity-45' : ''
                  }`}
                >
                  <img
                    src={item.url}
                    alt={item.name}
                    className="w-full h-full object-cover pointer-events-none"
                  />
                  {/* Badge for cover image */}
                  {idx === 0 && (
                    <span className="absolute top-2 left-2 bg-black text-white text-[10px] font-medium px-2 py-0.5 rounded-md">
                      Cover
                    </span>
                  )}
                  {/* Hover overlay actions */}
                  <div className="absolute inset-0 bg-[#000000]/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <span className="text-white p-1 hover:bg-neutral-800 rounded cursor-grab">
                      <DragHandleIcon size={16} />
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveMedia(item)}
                      className="text-white p-1 hover:bg-[#641515] rounded transition-colors"
                      title="Delete image"
                      aria-label="Delete image"
                    >
                      <DeleteIcon size={16} />
                    </button>
                  </div>
                </div>
              ))}

              {/* Upload dropzone */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border border-dashed border-[#E5E5E5] hover:border-[#000000] rounded-lg aspect-square flex flex-col items-center justify-center p-3 text-center cursor-pointer transition-colors bg-[#FAFAFA]"
              >
                <PlusIcon size={20} className="text-black" />
                <span className="text-xs font-medium text-[#000000] mt-2">Upload photo</span>
                <span className="text-[11px] text-[#737373]">PNG, JPG, WebP</span>
              </div>
            </div>
          </div>

          {/* Card 3: Variant options & inventory */}
          <div className="bg-white border border-[#E5E5E5] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-[#000000]">Options & variants</h2>
                <p className="text-xs text-black mt-0.5">
                  Enable when this product comes in multiple options such as size or color.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#000000] cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableVariants}
                  onChange={(e) => {
                    setEnableVariants(e.target.checked);
                    setIsDirty(true);
                  }}
                  className="h-4 w-4 accent-black"
                />
                <span>Has variants</span>
              </label>
            </div>
            {enableVariants && (
              <VariantInventoryMatrix
                basePrice={price || '0'}
                baseSku={sku || 'PROD'}
                initialVariants={variants}
                onChange={(vars) => setGeneratedVariants(vars)}
              />
            )}
          </div>
        </div>

        {/* Right column: 1/3 meta & organization cards */}
        <div className="space-y-6">
          {/* Status card */}
          <div className="bg-white border border-[#E5E5E5] rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#000000]">Product status</h2>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as 'published' | 'draft');
                setIsDirty(true);
              }}
              className="w-full h-9 bg-white border border-[#E5E5E5] rounded-lg px-3 text-xs text-[#000000] focus:border-black focus:outline-none"
            >
              <option value="published">Published (live on storefront & channels)</option>
              <option value="draft">Draft (hidden from storefront)</option>
            </select>
          </div>

          {/* Pricing, SKU & inventory card */}
          <div className="bg-white border border-[#E5E5E5] rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#000000]">Pricing & inventory</h2>
            <div>
              <label className="block text-xs font-medium text-[#000000] mb-1.5">
                Regular price ({currencyCode})
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={price}
                onChange={(e) => {
                  setPrice(e.target.value);
                  setIsDirty(true);
                }}
                className="w-full h-9 bg-white border border-[#E5E5E5] rounded-lg px-3 text-xs font-mono tabular-nums text-[#000000] focus:border-black focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#000000] mb-1.5">
                Sale / compare-at price ({currencyCode}, optional)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Leave blank if not on sale"
                value={salePrice}
                onChange={(e) => {
                  setSalePrice(e.target.value);
                  setIsDirty(true);
                }}
                className="w-full h-9 bg-white border border-[#E5E5E5] rounded-lg px-3 text-xs font-mono tabular-nums text-[#000000] focus:border-black focus:outline-none"
              />
            </div>
            {!enableVariants && (
              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1.5">Available stock quantity</label>
                <input
                  type="number"
                  min="0"
                  value={stockQuantity}
                  onChange={(e) => {
                    setStockQuantity(e.target.value);
                    setIsDirty(true);
                  }}
                className="w-full h-9 bg-white border border-[#E5E5E5] rounded-lg px-3 text-xs font-mono tabular-nums text-[#000000] focus:border-black focus:outline-none"
                />
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1.5">SKU</label>
                <input
                  type="text"
                  placeholder="Optional"
                  value={sku}
                  onChange={(e) => {
                    setSku(e.target.value);
                    setIsDirty(true);
                  }}
                  className="w-full h-9 bg-white border border-[#E5E5E5] rounded-lg px-3 text-xs font-mono text-[#000000] focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1.5">Barcode</label>
                <input
                  type="text"
                  placeholder="Optional"
                  value={barcode}
                  onChange={(e) => {
                    setBarcode(e.target.value);
                    setIsDirty(true);
                  }}
                  className="w-full h-9 bg-white border border-[#E5E5E5] rounded-lg px-3 text-xs font-mono text-[#000000] focus:border-black focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#000000] mb-1.5">Shipping weight (kg)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={weight}
                onChange={(e) => {
                  setWeight(e.target.value);
                  setIsDirty(true);
                }}
                className="w-full h-9 bg-white border border-[#E5E5E5] rounded-lg px-3 text-xs font-mono tabular-nums text-[#000000] focus:border-black focus:outline-none"
              />
            </div>
          </div>

          {/* Category & organization card */}
          <div className="bg-white border border-[#E5E5E5] rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#000000]">Product organization</h2>
            <div>
              <label className="block text-xs font-medium text-[#000000] mb-1.5">Category</label>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setIsDirty(true);
                }}
              className="w-full h-9 bg-white border border-[#E5E5E5] rounded-lg px-3 text-xs text-[#000000] focus:border-black focus:outline-none"
              >
                <option value="">Uncategorized</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#000000] mb-1.5">Product type</label>
              <input
                type="text"
                placeholder="e.g. Footwear, Electronics"
                value={productType}
                onChange={(e) => {
                  setProductType(e.target.value);
                  setIsDirty(true);
                }}
              className="w-full h-9 bg-white border border-[#E5E5E5] rounded-lg px-3 text-xs text-[#000000] focus:border-black focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#000000] mb-1.5">Vendor / brand</label>
              <input
                type="text"
                placeholder="Brand or supplier name"
                value={vendor}
                onChange={(e) => {
                  setVendor(e.target.value);
                  setIsDirty(true);
                }}
              className="w-full h-9 bg-white border border-[#E5E5E5] rounded-lg px-3 text-xs text-[#000000] focus:border-black focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>
      <ContextualSaveBar
        isDirty={isDirty}
        isSaving={saving}
        message="Unsaved product changes"
        onSave={() => handleSaveProduct()}
        onDiscard={() => {
          setIsDirty(false);
          router.refresh();
        }}
      />
    </div>
  );
};
