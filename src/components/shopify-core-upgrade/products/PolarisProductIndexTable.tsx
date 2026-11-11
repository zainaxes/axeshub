'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search, Plus, Image as ImageIcon } from 'lucide-react';
import { BulkActionBar } from '../feedback/BulkActionBar';
import {
  bulkUpdateProductStatusAction,
  bulkDeleteProductsAction,
  toggleProductStock,
} from '@/app/dashboard/products/actions';
import { CURRENCY_SYMBOL } from '@/lib/constants';

export interface ProductRowItem {
  id: string;
  name: string;
  slug: string;
  price: number;
  sale_price: number | null;
  stock_quantity: number;
  stock_tracking_enabled: boolean;
  status: string;
  created_at: string;
  category_id: string | null;
  category_name?: string | null;
  image_url?: string | null;
}

interface PolarisProductIndexTableProps {
  products: ProductRowItem[];
  totalCount: number;
  categories: { id: string; name: string }[];
  currentPage: number;
  pageSize: number;
}

export function PolarisProductIndexTable({
  products,
  totalCount,
  categories,
  currentPage,
  pageSize,
}: PolarisProductIndexTableProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const activeStatus = searchParams.get('status') || '';
  const activeCategory = searchParams.get('category') || '';
  const activeStock = searchParams.get('stock') || '';
  const searchQuery = searchParams.get('q') || '';

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(products.map((p) => p.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelectRow = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const handleBulkStatus = (status: 'published' | 'draft') => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    startTransition(async () => {
      const res = await bulkUpdateProductStatusAction(ids, status);
      if (res.success) {
        setFeedback({ msg: `Updated ${ids.length} product(s) to ${status}.`, type: 'success' });
        setSelectedIds(new Set());
        router.refresh();
      } else {
        setFeedback({ msg: res.error || 'Failed to update products.', type: 'error' });
      }
      setTimeout(() => setFeedback(null), 3500);
    });
  };

  const handleBulkDelete = () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    if (!confirm(`Delete ${ids.length} selected product(s)?`)) return;

    startTransition(async () => {
      const res = await bulkDeleteProductsAction(ids);
      if (res.success) {
        setFeedback({ msg: `Removed ${ids.length} product(s).`, type: 'success' });
        setSelectedIds(new Set());
        router.refresh();
      } else {
        setFeedback({ msg: res.error || 'Failed to delete products.', type: 'error' });
      }
      setTimeout(() => setFeedback(null), 3500);
    });
  };

  const handleToggleStock = async (productId: string) => {
    startTransition(async () => {
      const res = await toggleProductStock(productId);
      if (res.success) {
        router.refresh();
      }
    });
  };

  const updateFilter = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    params.set('page', '1');
    router.push(`/dashboard/products?${params.toString()}`);
  };

  const isAllSelected = products.length > 0 && selectedIds.size === products.length;
  const isPartiallySelected = selectedIds.size > 0 && selectedIds.size < products.length;

  return (
    <div className="space-y-6 text-[#1a1917]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#e4e2da]">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.02em] leading-[1.15] text-[#1a1917]">
            Products
          </h1>
          <p className="text-xs text-[#68645b] mt-1 font-mono tabular-nums">
            {totalCount} {totalCount === 1 ? 'product' : 'products'} in catalog
          </p>
        </div>

        <Link
          href="/dashboard/products/new"
          className="inline-flex items-center gap-1.5 h-9 px-3.5 bg-[#1a1917] hover:bg-[#2e2c28] text-[#fdfcf9] text-xs font-medium rounded-lg transition-colors shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[1.5]" />
          <span>Add product</span>
        </Link>
      </div>

      {feedback && (
        <div
          className={`p-3 text-xs font-medium rounded-lg border ${
            feedback.type === 'success'
              ? 'bg-[#ecfdf3] text-[#166534] border-[#bbf7d0]'
              : 'bg-[#fef2f2] text-[#991b1b] border-[#fecaca]'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      <div className="bg-[#fdfcf9] border border-[#e4e2da] rounded-xl overflow-hidden">
        {/* Segmented Filter Tabs */}
        <div className="flex items-center border-b border-[#e4e2da] px-4 gap-2 overflow-x-auto">
          {[
            { label: 'All', value: '', stock: '' },
            { label: 'Active', value: 'published', stock: '' },
            { label: 'Draft', value: 'draft', stock: '' },
            { label: 'Out of stock', value: '', stock: 'out' },
          ].map((tab) => {
            const isTabActive = tab.stock
              ? activeStock === tab.stock
              : activeStatus === tab.value && !activeStock;

            return (
              <button
                key={tab.label}
                onClick={() => {
                  const params = new URLSearchParams(searchParams.toString());
                  if (tab.value) params.set('status', tab.value);
                  else params.delete('status');
                  if (tab.stock) params.set('stock', tab.stock);
                  else params.delete('stock');
                  params.set('page', '1');
                  router.push(`/dashboard/products?${params.toString()}`);
                }}
                className={`h-10 px-3 text-xs font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  isTabActive
                    ? 'border-[#1a1917] text-[#1a1917]'
                    : 'border-transparent text-[#68645b] hover:text-[#1a1917]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Search & Category Filter */}
        <div className="p-3 border-b border-[#e4e2da] bg-[#f7f6f2] flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-[#68645b] stroke-[1.5] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              defaultValue={searchQuery}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  updateFilter('q', (e.target as HTMLInputElement).value);
                }
              }}
              placeholder="Search"
              className="w-full h-9 text-xs bg-[#fdfcf9] border border-[#dcd9cf] rounded-lg pl-8 pr-3 text-[#1a1917] placeholder:text-[#68645b] focus:border-[#1a1917] outline-none"
            />
          </div>

          <select
            value={activeCategory}
            onChange={(e) => updateFilter('category', e.target.value)}
            className="h-9 text-xs bg-[#fdfcf9] border border-[#dcd9cf] rounded-lg px-3 text-[#1a1917] outline-none focus:border-[#1a1917]"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#e4e2da] bg-[#f7f6f2] text-[#68645b] font-medium select-none">
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = isPartiallySelected;
                    }}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    className="h-4 w-4 rounded border-[#dcd9cf] accent-[#1a1917] cursor-pointer"
                  />
                </th>
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Inventory</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-right">Price</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4e2da]">
              {products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-[#68645b]">
                    No products match the current filters.
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const isChecked = selectedIds.has(p.id);
                  const isPublished = p.status === 'published';
                  const isOutOfStock = p.stock_tracking_enabled && p.stock_quantity <= 0;

                  return (
                    <tr
                      key={p.id}
                      className={`hover:bg-[#f7f6f2] transition-colors ${
                        isChecked ? 'bg-[#efeee8]' : ''
                      }`}
                    >
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => handleSelectRow(p.id, e.target.checked)}
                          className="h-4 w-4 rounded border-[#dcd9cf] accent-[#1a1917] cursor-pointer"
                        />
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-[#efeee8] border border-[#e4e2da] overflow-hidden shrink-0 relative flex items-center justify-center">
                            {p.image_url ? (
                              <Image
                                src={p.image_url}
                                alt={p.name}
                                fill
                                sizes="40px"
                                className="object-cover"
                              />
                            ) : (
                              <ImageIcon className="w-4 h-4 text-[#68645b] stroke-[1.5]" />
                            )}
                          </div>
                          <Link
                            href={`/dashboard/products/${p.id}/edit`}
                            className="font-medium text-[#1a1917] hover:underline max-w-[260px] truncate block"
                          >
                            {p.name}
                          </Link>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium ${
                            isPublished
                              ? 'bg-[#ecfdf3] text-[#166534] border border-[#bbf7d0]'
                              : 'bg-[#efeee8] text-[#5c5952] border border-[#e4e2da]'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isPublished ? 'bg-[#15803d]' : 'bg-[#68645b]'
                            }`}
                          />
                          {isPublished ? 'Active' : 'Draft'}
                        </span>
                      </td>

                      <td className="py-3 px-4 font-mono tabular-nums">
                        {p.stock_tracking_enabled ? (
                          <span className={isOutOfStock ? 'text-[#b91c1c] font-medium' : 'text-[#1a1917]'}>
                            {p.stock_quantity} in stock
                          </span>
                        ) : (
                          <span className="text-[#68645b]">Not tracked</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-[#5c5952]">
                        {p.category_name || 'Uncategorized'}
                      </td>

                      <td className="py-3 px-4 text-right font-mono font-medium text-[#1a1917] tabular-nums">
                        {CURRENCY_SYMBOL} {Number(p.sale_price ?? p.price).toLocaleString()}
                        {p.sale_price && (
                          <span className="line-through ml-1.5 text-[#68645b] text-[11px] font-normal">
                            {CURRENCY_SYMBOL} {Number(p.price).toLocaleString()}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-3">
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleToggleStock(p.id)}
                            className="text-xs text-[#5c5952] hover:text-[#1a1917] font-medium cursor-pointer"
                          >
                            {isOutOfStock ? 'Set in stock' : 'Set out of stock'}
                          </button>
                          <Link
                            href={`/dashboard/products/${p.id}/edit`}
                            className="text-xs text-[#166534] font-medium hover:underline"
                          >
                            Edit
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="p-3.5 border-t border-[#e4e2da] bg-[#f7f6f2] flex items-center justify-between text-xs text-[#68645b] tabular-nums">
          <div>
            Showing {products.length > 0 ? (currentPage - 1) * pageSize + 1 : 0} to{' '}
            {Math.min(currentPage * pageSize, totalCount)} of {totalCount} products
          </div>

          <div className="flex items-center gap-2">
            <button
              disabled={currentPage <= 1}
              onClick={() => {
                const params = new URLSearchParams(searchParams.toString());
                params.set('page', String(currentPage - 1));
                router.push(`/dashboard/products?${params.toString()}`);
              }}
              className="h-8 px-3 border border-[#dcd9cf] bg-[#fdfcf9] rounded-lg hover:bg-[#efeee8] text-[#1a1917] font-medium disabled:opacity-40 transition-colors cursor-pointer"
            >
              Previous
            </button>
            <span className="font-mono text-[#1a1917]">Page {currentPage}</span>
            <button
              disabled={currentPage * pageSize >= totalCount}
              onClick={() => {
                const params = new URLSearchParams(searchParams.toString());
                params.set('page', String(currentPage + 1));
                router.push(`/dashboard/products?${params.toString()}`);
              }}
              className="h-8 px-3 border border-[#dcd9cf] bg-[#fdfcf9] rounded-lg hover:bg-[#efeee8] text-[#1a1917] font-medium disabled:opacity-40 transition-colors cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <BulkActionBar
        selectedCount={selectedIds.size}
        totalCount={products.length}
        onClearSelection={() => setSelectedIds(new Set())}
        actions={[
          { content: 'Set active', onAction: () => handleBulkStatus('published') },
          { content: 'Set draft', onAction: () => handleBulkStatus('draft') },
          { content: 'Delete products', destructive: true, onAction: handleBulkDelete },
        ]}
      />
    </div>
  );
}
