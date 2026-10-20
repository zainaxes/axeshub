'use client';

import React, { useState } from 'react';
import {
  ProductControlPane,
  ThemeCustomizerEngine,
  CheckoutFunnel,
  ToastProvider,
  useToast,
  BulkActionBar,
  TableSkeleton,
  CardSkeleton,
  Drawer,
} from '@/components/shopify-core-upgrade';

function ShowcaseHub() {
  const [activeTab, setActiveTab] = useState<'products' | 'customizer' | 'checkout' | 'states'>('products');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedCount, setSelectedCount] = useState(3);
  const { showToast } = useToast();

  return (
    <div className="min-h-screen bg-[#f6f6f7] flex flex-col font-sans">
      {/* Top Polaris Navigation Bar */}
      <header className="bg-[#1a1a1a] text-white px-6 py-3 flex items-center justify-between border-b border-black/20 shadow-md">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded bg-[#008060] flex items-center justify-center font-black text-xs">
              S
            </span>
            <span className="font-bold text-sm tracking-wide">Shopify Architecture Suite</span>
          </div>

          <nav className="flex items-center gap-1 bg-white/10 p-1 rounded-md ml-6 text-xs">
            <button
              onClick={() => setActiveTab('products')}
              className={`px-3 py-1.5 rounded transition font-medium ${
                activeTab === 'products' ? 'bg-white text-[#202223] shadow-xs' : 'text-white/80 hover:text-white'
              }`}
            >
              Module A: Products & Variants
            </button>
            <button
              onClick={() => setActiveTab('customizer')}
              className={`px-3 py-1.5 rounded transition font-medium ${
                activeTab === 'customizer' ? 'bg-white text-[#202223] shadow-xs' : 'text-white/80 hover:text-white'
              }`}
            >
              Module B: Theme Customizer
            </button>
            <button
              onClick={() => setActiveTab('checkout')}
              className={`px-3 py-1.5 rounded transition font-medium ${
                activeTab === 'checkout' ? 'bg-white text-[#202223] shadow-xs' : 'text-white/80 hover:text-white'
              }`}
            >
              Module C: Checkout Funnel
            </button>
            <button
              onClick={() => setActiveTab('states')}
              className={`px-3 py-1.5 rounded transition font-medium ${
                activeTab === 'states' ? 'bg-white text-[#202223] shadow-xs' : 'text-white/80 hover:text-white'
              }`}
            >
              Phase 1: States & Feedback
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => showToast('Changes published to live storefront!', 'success')}
            className="px-3 py-1.5 bg-[#008060] hover:bg-[#006e52] text-white text-xs font-semibold rounded shadow-xs transition"
          >
            Trigger Success Toast
          </button>
        </div>
      </header>

      {/* Main Tab View Canvas */}
      <main className="flex-1 overflow-auto">
        {activeTab === 'products' && <ProductControlPane />}
        {activeTab === 'customizer' && <ThemeCustomizerEngine />}
        {activeTab === 'checkout' && <CheckoutFunnel />}
        {activeTab === 'states' && (
          <div className="max-w-5xl mx-auto p-8 space-y-8">
            <div className="bg-white border border-[#e1e3e5] rounded-lg p-6 shadow-sm space-y-4">
              <h2 className="text-base font-bold text-[#202223]">Transactional Micro-Interactions</h2>
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => showToast('Order item updated successfully', 'success')}
                  className="px-3.5 py-2 bg-[#008060] text-white text-xs font-semibold rounded hover:bg-[#006e52]"
                >
                  Show Success Toast
                </button>
                <button
                  onClick={() => showToast('Failed to fulfill tracking line item', 'critical')}
                  className="px-3.5 py-2 bg-[#d82c0d] text-white text-xs font-semibold rounded hover:bg-[#bc2200]"
                >
                  Show Critical Toast
                </button>
                <button
                  onClick={() => setDrawerOpen(true)}
                  className="px-3.5 py-2 border border-[#c9cccf] bg-white text-xs font-semibold rounded hover:bg-[#f6f6f7]"
                >
                  Open Resource Drawer
                </button>
                <button
                  onClick={() => setSelectedCount(selectedCount > 0 ? 0 : 4)}
                  className="px-3.5 py-2 border border-[#c9cccf] bg-white text-xs font-semibold rounded hover:bg-[#f6f6f7]"
                >
                  {selectedCount > 0 ? 'Hide Bulk Action Bar' : 'Simulate 4 Rows Selected'}
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-bold text-[#202223]">Polaris Table Skeleton Loader</h3>
              <TableSkeleton rows={4} columns={5} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <h3 className="text-sm font-bold text-[#202223] mb-3">Card Skeleton 1</h3>
                <CardSkeleton />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#202223] mb-3">Card Skeleton 2</h3>
                <CardSkeleton />
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Floating Contextual Bulk Action Bar */}
      <BulkActionBar
        selectedCount={selectedCount}
        totalCount={25}
        onClearSelection={() => setSelectedCount(0)}
        actions={[
          {
            content: 'Set as Active',
            onAction: () => showToast('Items marked as Active', 'success'),
          },
          {
            content: 'Archive Products',
            onAction: () => showToast('Items archived', 'info'),
          },
          {
            content: 'Delete',
            destructive: true,
            onAction: () => {
              setSelectedCount(0);
              showToast('Selected items permanently deleted', 'critical');
            },
          },
        ]}
      />

      {/* Slide-out Drawer */}
      <Drawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Edit Inventory Location Meta"
        footer={
          <div className="flex gap-2">
            <button
              onClick={() => setDrawerOpen(false)}
              className="px-3 py-1.5 border border-[#c9cccf] rounded text-xs font-medium text-[#202223] hover:bg-white"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                setDrawerOpen(false);
                showToast('Inventory location updated', 'success');
              }}
              className="px-3.5 py-1.5 bg-[#008060] text-white rounded text-xs font-semibold hover:bg-[#006e52]"
            >
              Save Changes
            </button>
          </div>
        }
      >
        <div className="space-y-4 text-xs">
          <div>
            <label className="block text-[#6d7175] font-medium mb-1">Warehouse Location Code</label>
            <input
              type="text"
              defaultValue="WH-US-EAST-01"
              className="w-full border border-[#c9cccf] rounded p-2 focus:ring-1 focus:ring-[#458fff] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[#6d7175] font-medium mb-1">Bin Shelf Designation</label>
            <input
              type="text"
              defaultValue="ROW-12-TIER-3"
              className="w-full border border-[#c9cccf] rounded p-2 focus:ring-1 focus:ring-[#458fff] focus:outline-none"
            />
          </div>
        </div>
      </Drawer>
    </div>
  );
}

export default function UpgradeShowcasePage() {
  return (
    <ToastProvider>
      <ShowcaseHub />
    </ToastProvider>
  );
}
