"use client";

import React, { useState } from "react";
import { 
  ToastProvider, 
  useToast, 
  PolarisBadge, 
  PolarisDrawer, 
  ContextualActionBar, 
  PolarisSkeletonTable,
  AdvancedProductInventoryEngine,
  StorefrontCustomizer,
  CheckoutOrdersProcessingWorkspace
} from "@/components/upgraded";
import { 
  Layers, 
  Store, 
  CreditCard, 
  SlidersHorizontal, 
  Sparkles, 
  Check, 
  Trash2, 
  RefreshCw,
  Edit3
} from "lucide-react";

function PolarisDashboardClient() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"product" | "storefront" | "checkout">("product");
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [isLoadingSkeleton, setIsLoadingSkeleton] = useState(false);

  const handleSimulateSelect = () => {
    setSelectedItems(["prod-101", "prod-102", "prod-103"]);
    toast("3 inventory items selected into contextual batch", "info");
  };

  const handleTriggerSkeleton = () => {
    setIsLoadingSkeleton(true);
    setTimeout(() => {
      setIsLoadingSkeleton(false);
      toast("Polaris telemetry data re-indexed", "success");
    }, 1200);
  };

  return (
    <div className="min-h-screen bg-[#f1f2f4] p-4 sm:p-8 font-sans text-[#202223]">
      {/* Top Admin Header Bar */}
      <div className="max-w-6xl mx-auto mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-[#e1e3e5] shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-[#202223]">
                Shopify Polaris Production Engine
              </h1>
              <PolarisBadge status="success">High Fidelity</PolarisBadge>
            </div>
            <p className="text-xs text-[#6d7175] mt-1">
              Live operational workspaces: Advanced Multi-variant Matrix, Split-screen Customizer, & 3-Step Checkout.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleTriggerSkeleton}
              className="px-3 py-1.5 bg-[#f1f2f3] hover:bg-[#e4e5e7] text-[#202223] rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Simulate Reload
            </button>
            <button
              onClick={() => setIsDrawerOpen(true)}
              className="px-3 py-1.5 bg-[#f1f2f3] hover:bg-[#e4e5e7] text-[#202223] rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Slide-Out Drawer
            </button>
            <button
              onClick={() => toast("Synchronized with Android Capacitor bridge (#0a0a0a)", "success")}
              className="px-3.5 py-1.5 bg-[#008060] hover:bg-[#006e52] text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
            >
              Sync Channels
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto space-y-6">
        {/* Contextual Action Bar demonstration */}
        <ContextualActionBar
          selectedCount={selectedItems.length}
          onClear={() => setSelectedItems([])}
          actions={[
            {
              label: "Bulk Adjust Stock",
              onClick: () => {
                toast("Batch inventory modal queued", "info");
                setSelectedItems([]);
              },
            },
            {
              label: "Archive Selected",
              destructive: true,
              icon: <Trash2 className="w-3.5 h-3.5" />,
              onClick: () => {
                toast("Items archived successfully", "error");
                setSelectedItems([]);
              },
            },
          ]}
        />

        {/* Workspace Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-[#e1e3e5] pb-2">
          <button
            onClick={() => setActiveTab("product")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeTab === "product"
                ? "bg-white text-[#008060] shadow-xs border border-[#e1e3e5]"
                : "text-[#6d7175] hover:text-[#202223]"
            }`}
          >
            <Layers className="w-4 h-4" />
            Block A: Product & Inventory Engine
          </button>
          <button
            onClick={() => setActiveTab("storefront")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeTab === "storefront"
                ? "bg-white text-[#008060] shadow-xs border border-[#e1e3e5]"
                : "text-[#6d7175] hover:text-[#202223]"
            }`}
          >
            <Store className="w-4 h-4" />
            Block B: Storefront Customizer
          </button>
          <button
            onClick={() => setActiveTab("checkout")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeTab === "checkout"
                ? "bg-white text-[#008060] shadow-xs border border-[#e1e3e5]"
                : "text-[#6d7175] hover:text-[#202223]"
            }`}
          >
            <CreditCard className="w-4 h-4" />
            Block C: Expressive Checkout & Orders
          </button>
        </div>

        {/* Loading state skeleton fallback or tab content */}
        {isLoadingSkeleton ? (
          <PolarisSkeletonTable rows={6} />
        ) : (
          <div>
            {activeTab === "product" && (
              <div className="space-y-4">
                <div className="flex justify-end">
                  <button
                    onClick={handleSimulateSelect}
                    className="text-xs text-[#008060] font-medium hover:underline"
                  >
                    Simulate row multi-selection (contextual bar)
                  </button>
                </div>
                <AdvancedProductInventoryEngine />
              </div>
            )}
            {activeTab === "storefront" && <StorefrontCustomizer />}
            {activeTab === "checkout" && <CheckoutOrdersProcessingWorkspace />}
          </div>
        )}
      </div>

      {/* Slide-out Drawer for resource editing */}
      <PolarisDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        title="Quick Product Edit Drawer"
        footerActions={
          <>
            <button
              onClick={() => setIsDrawerOpen(false)}
              className="px-3 py-1.5 border border-[#c4cdd5] hover:bg-gray-50 rounded-lg text-xs font-medium text-[#202223]"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                setIsDrawerOpen(false);
                toast("Saved changes from drawer", "success");
              }}
              className="px-3.5 py-1.5 bg-[#008060] hover:bg-[#006e52] text-white rounded-lg text-xs font-semibold shadow-xs"
            >
              Save Attributes
            </button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          <div>
            <label className="text-[11px] font-medium text-[#6d7175]">Product Title</label>
            <input
              type="text"
              defaultValue="Arc Thermal Modular Parka"
              className="w-full mt-1 px-3 py-2 border border-[#e1e3e5] rounded-md focus:border-[#008060] focus:outline-none"
            />
          </div>
          <div>
            <label className="text-[11px] font-medium text-[#6d7175]">Vendor / Manufacturer</label>
            <input
              type="text"
              defaultValue="Zedot Vanguard Labs"
              className="w-full mt-1 px-3 py-2 border border-[#e1e3e5] rounded-md focus:border-[#008060] focus:outline-none"
            />
          </div>
          <div>
            <label className="text-[11px] font-medium text-[#6d7175]">Taxonomy Category</label>
            <select className="w-full mt-1 px-3 py-2 border border-[#e1e3e5] rounded-md focus:border-[#008060] focus:outline-none bg-white">
              <option>Apparel &gt; Outerwear &gt; Parkas</option>
              <option>Apparel &gt; Technical &gt; Vests</option>
            </select>
          </div>
        </div>
      </PolarisDrawer>
    </div>
  );
}

export default function PolarisUpgradePage() {
  return (
    <ToastProvider>
      <PolarisDashboardClient />
    </ToastProvider>
  );
}
