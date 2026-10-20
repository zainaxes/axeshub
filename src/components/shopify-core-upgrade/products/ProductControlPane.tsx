'use client';

import React, { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { VariantInventoryMatrix, GeneratedVariant } from './VariantInventoryMatrix';
import { DragHandleIcon, DeleteIcon, PlusIcon } from '../icons/PolarisIcons';
import { createProduct, updateProduct } from '@/app/dashboard/products/actions';
import {
  uploadProductImages,
  deleteProductImage,
} from '@/app/dashboard/products/image-actions';
import { compressImageInBrowser } from '@/lib/client-image-compressor';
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
}

export const ProductControlPane: React.FC<ProductControlPaneProps> = ({
  product,
  variants = [],
  images = [],
  categories = [],
  mode = 'create',
}) => {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form states
  const [title, setTitle] = useState(product?.name ?? '');
  const [description, setDescription] = useState(product?.description ?? '');
  const [status, setStatus] = useState<'active' | 'draft'>(
    (product?.status as 'active' | 'draft') ?? 'active'
  );
  const [price, setPrice] = useState(product?.price?.toString() ?? '29.00');
  const [sku, setSku] = useState(product?.sku ?? 'PROD');
  const [productType, setProductType] = useState(product?.product_type ?? 'Apparel');
  const [vendor, setVendor] = useState(product?.vendor ?? 'My Store');
  const [categoryId, setCategoryId] = useState(product?.category_id ?? (categories[0]?.id || ''));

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

  // Feedback states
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
      await deleteProductImage(item.id);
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
      const parsedVariants = generatedVariants.map((v) => ({
        id: undefined,
        name: v.title,
        stockQuantity: v.inventoryQuantity || 0,
        costPerItem: null,
        sku: v.sku?.trim() || null,
        barcode: null,
      }));

      const computedStock =
        parsedVariants.length > 0
          ? parsedVariants.reduce((sum, v) => sum + v.stockQuantity, 0)
          : 10;

      const payload = {
        name: title.trim(),
        price: parseFloat(price) || 0,
        salePrice: null,
        costPerItem: null,
        sku: sku.trim() || null,
        barcode: null,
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
        weight: 0.5,
        weightUnit: 'kg',
        tags: [],
        collections: ['Home page'],
        seoTitle: title.trim() || null,
        seoDescription: description.trim() || null,
        seoHandle: null,
        variants: parsedVariants,
      };

      let result;
      if (mode === 'create') {
        result = await createProduct(payload);
        if (!result.success || !result.productId) {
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
          await uploadProductImages(newProductId, uploadData);
        }

        setSuccessMessage('Product created successfully with variants & media!');
        setTimeout(() => {
          router.push('/dashboard/products');
          router.refresh();
        }, 1200);
      } else if (product?.id) {
        result = await updateProduct(product.id, payload);
        if (!result.success) {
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
          await uploadProductImages(product.id, uploadData);
        }

        setSuccessMessage('Product updated successfully!');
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
        <div className="p-4 bg-[#fed3d3] border border-[#d82c0d] text-[#8a1f11] text-xs font-semibold rounded-lg">
          {errorMessage}
        </div>
      )}
      {successMessage && (
        <div className="p-4 bg-[#aee9d1] border border-[#008060] text-[#005e46] text-xs font-semibold rounded-lg">
          {successMessage}
        </div>
      )}

      {/* Top Header Bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-[#202223]">{title || 'Unsaved Product'}</h1>
          <span
            className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${
              status === 'active'
                ? 'bg-[#aee9d1] text-[#005e46]'
                : 'bg-[#ffd79d] text-[#5c3b00]'
            }`}
          >
            {status.toUpperCase()}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push('/dashboard/products')}
            className="px-3.5 py-2 text-xs font-semibold border border-[#c9cccf] bg-white text-[#202223] rounded shadow-sm hover:bg-[#f6f6f7]"
          >
            Discard
          </button>
          <button
            type="button"
            onClick={() => handleSaveProduct()}
            disabled={saving}
            className="px-4 py-2 text-xs font-semibold bg-[#008060] hover:bg-[#006e52] text-white rounded shadow-sm transition disabled:opacity-50"
          >
            {saving ? 'Saving...' : mode === 'create' ? 'Save Product' : 'Update Product'}
          </button>
        </div>
      </div>

      {/* Main Split-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: 2/3 Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Card 1: Title & Description */}
          <div className="bg-white border border-[#e1e3e5] rounded-lg p-5 shadow-sm space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#202223] mb-1">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Classic Crewneck T-Shirt"
                className="w-full border border-[#c9cccf] rounded px-3 py-2 text-sm focus:ring-2 focus:ring-[#458fff] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202223] mb-1">Description</label>
              <textarea
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Product description, materials, details..."
                className="w-full border border-[#c9cccf] rounded px-3 py-2 text-sm focus:ring-2 focus:ring-[#458fff] focus:outline-none resize-y"
              />
            </div>
          </div>

          {/* Card 2: Media Management Grid with Real Uploads & Drag & Drop */}
          <div className="bg-white border border-[#e1e3e5] rounded-lg p-5 shadow-sm space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-base font-semibold text-[#202223]">Media</h3>
                <p className="text-xs text-[#6d7175]">
                  Reorder images by dragging. First image serves as the product cover hero.
                </p>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs font-semibold text-[#008060] hover:underline inline-flex items-center gap-1"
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

            {/* Media Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {mediaList.map((item, idx) => (
                <div
                  key={item.id}
                  draggable
                  onDragStart={() => handleDragStart(idx)}
                  onDragOver={(e) => handleDragOver(e, idx)}
                  className={`group relative rounded-lg border border-[#e1e3e5] overflow-hidden bg-[#f6f6f7] aspect-square flex items-center justify-center cursor-move transition-transform ${
                    draggedIdx === idx ? 'scale-95 opacity-50' : 'hover:shadow-md'
                  }`}
                >
                  <img
                    src={item.url}
                    alt={item.name}
                    className="w-full h-full object-cover pointer-events-none"
                  />
                  {/* Badge for cover image */}
                  {idx === 0 && (
                    <span className="absolute top-2 left-2 bg-[#202223]/80 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded">
                      Cover
                    </span>
                  )}
                  {/* Hover Overlay Actions */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <span className="text-white p-1 hover:bg-white/20 rounded cursor-grab">
                      <DragHandleIcon size={18} />
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveMedia(item)}
                      className="text-white p-1 hover:bg-white/20 rounded transition"
                      title="Delete image"
                    >
                      <DeleteIcon size={18} />
                    </button>
                  </div>
                </div>
              ))}

              {/* Upload Dropzone */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-[#c9cccf] hover:border-[#008060] rounded-lg aspect-square flex flex-col items-center justify-center p-3 text-center cursor-pointer transition bg-[#fcfcfd]"
              >
                <PlusIcon size={24} className="text-[#6d7175]" />
                <span className="text-xs font-medium text-[#202223] mt-2">Upload photo</span>
                <span className="text-[10px] text-[#8c9196]">PNG, JPG, WebP</span>
              </div>
            </div>
          </div>

          {/* Card 3: Dynamic Variant Matrix Engine */}
          <VariantInventoryMatrix
            basePrice={price}
            baseSku={sku}
            onChange={(vars) => setGeneratedVariants(vars)}
          />
        </div>

        {/* Right Column: 1/3 Meta & Organization Cards */}
        <div className="space-y-6">
          {/* Status Card */}
          <div className="bg-white border border-[#e1e3e5] rounded-lg p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-semibold text-[#202223]">Product Status</h3>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as any)}
              className="w-full border border-[#c9cccf] rounded px-3 py-2 text-xs focus:ring-2 focus:ring-[#458fff] focus:outline-none"
            >
              <option value="active">Active (Available on sales channels)</option>
              <option value="draft">Draft (Hidden from storefront)</option>
            </select>
          </div>

          {/* Base Pricing Card */}
          <div className="bg-white border border-[#e1e3e5] rounded-lg p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-semibold text-[#202223]">Base Pricing</h3>
            <div>
              <label className="block text-xs font-medium text-[#202223] mb-1">Base Price ($)</label>
              <input
                type="number"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full border border-[#c9cccf] rounded px-3 py-1.5 text-xs focus:ring-2 focus:ring-[#458fff] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202223] mb-1">Base SKU</label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full border border-[#c9cccf] rounded px-3 py-1.5 text-xs focus:ring-2 focus:ring-[#458fff] focus:outline-none"
              />
            </div>
          </div>

          {/* Category & Organization Card */}
          <div className="bg-white border border-[#e1e3e5] rounded-lg p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-semibold text-[#202223]">Product Organization</h3>
            <div>
              <label className="block text-xs font-medium text-[#202223] mb-1">Category</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full border border-[#c9cccf] rounded px-3 py-1.5 text-xs focus:ring-2 focus:ring-[#458fff] focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202223] mb-1">Product Type</label>
              <input
                type="text"
                value={productType}
                onChange={(e) => setProductType(e.target.value)}
                className="w-full border border-[#c9cccf] rounded px-3 py-1.5 text-xs focus:ring-2 focus:ring-[#458fff] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202223] mb-1">Vendor / Brand</label>
              <input
                type="text"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                className="w-full border border-[#c9cccf] rounded px-3 py-1.5 text-xs focus:ring-2 focus:ring-[#458fff] focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
