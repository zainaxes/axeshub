"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ConversionWidget,
  SizeGuide,
  NudgeAnalytics,
  WidgetType,
} from "@/lib/apps/nudge/service";
import {
  createWidgetAction,
  updateWidgetAction,
  deleteWidgetAction,
  createSizeGuideAction,
} from "./actions";

interface NudgeViewProps {
  storeId: string;
  initialWidgets: ConversionWidget[];
  initialSizeGuides: SizeGuide[];
  initialAnalytics: NudgeAnalytics;
}

export function NudgeView({
  storeId,
  initialWidgets,
  initialSizeGuides,
  initialAnalytics,
}: NudgeViewProps) {
  const [widgets, setWidgets] = useState<ConversionWidget[]>(initialWidgets);
  const [sizeGuides, setSizeGuides] = useState<SizeGuide[]>(initialSizeGuides);
  const [analytics, setAnalytics] = useState<NudgeAnalytics>(initialAnalytics);
  const [activeTab, setActiveTab] = useState<"widgets" | "catalog" | "sizeguides">("widgets");
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // New size guide form
  const [guideTitle, setGuideTitle] = useState("");
  const [guideCols, setGuideCols] = useState("Size,Chest (in),Waist (in),Length (in)");
  const [guideRows, setGuideRows] = useState(
    "S,36-38,28-30,28\nM,39-41,31-33,29\nL,42-44,34-36,30\nXL,45-47,37-39,31"
  );

  const handleToggleWidget = async (widget: ConversionWidget) => {
    const nextEnabled = !widget.is_enabled;
    const res = await updateWidgetAction(storeId, widget.id, { is_enabled: nextEnabled });
    if (res.success && res.widget) {
      setWidgets(widgets.map((w) => (w.id === widget.id ? res.widget : w)));
      setAnalytics((prev) => ({
        ...prev,
        activeWidgetsCount: nextEnabled
          ? prev.activeWidgetsCount + 1
          : Math.max(0, prev.activeWidgetsCount - 1),
      }));
    }
  };

  const handleDeleteWidget = async (widgetId: string) => {
    if (!confirm("Delete this storefront conversion widget?")) return;
    const res = await deleteWidgetAction(storeId, widgetId);
    if (res.success) {
      setWidgets(widgets.filter((w) => w.id !== widgetId));
    }
  };

  const handleAddFromCatalog = async (
    type: WidgetType,
    title: string,
    defaultSettings: Record<string, any>
  ) => {
    setSaving(true);
    setStatusMessage(null);
    const res = await createWidgetAction(storeId, {
      widget_type: type,
      title,
      settings: defaultSettings,
      is_enabled: true,
      target_device: "all",
      target_pages: "all",
    });
    setSaving(false);
    if (res.success && res.widget) {
      setWidgets([res.widget, ...widgets]);
      setAnalytics((prev) => ({
        ...prev,
        activeWidgetsCount: prev.activeWidgetsCount + 1,
      }));
      setStatusMessage(`Added "${title}" to your active widgets.`);
      setActiveTab("widgets");
      setTimeout(() => setStatusMessage(null), 3000);
    } else {
      setStatusMessage("Failed to add widget: " + res.error);
    }
  };

  const handleCreateSizeGuide = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMessage(null);

    const cols = guideCols.split(",").map((c) => c.trim()).filter(Boolean);
    const rows = guideRows.split("\n").map((line) => {
      const parts = line.split(",").map((p) => p.trim());
      const rowObj: Record<string, string> = {};
      cols.forEach((col, idx) => {
        rowObj[col] = parts[idx] || "";
      });
      return rowObj;
    });

    const res = await createSizeGuideAction(storeId, {
      title: guideTitle,
      columns: cols,
      rows,
    });

    setSaving(false);
    if (res.success && res.guide) {
      setSizeGuides([res.guide, ...sizeGuides]);
      setGuideTitle("");
      setStatusMessage("Size chart saved successfully.");
      setTimeout(() => setStatusMessage(null), 3000);
    } else {
      setStatusMessage("Failed to save size guide: " + res.error);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-4 pb-4 border-b border-[#E7E3D8]">
        <div>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/apps"
              className="text-xs text-[#68665D] hover:text-[#292923] transition-colors"
            >
              Apps
            </Link>
            <span className="text-xs text-[#E7E3D8]">/</span>
            <span className="text-xs text-[#292923] font-medium">Nudge</span>
          </div>
          <h1 className="text-xl font-semibold text-[#292923] mt-1 tracking-tight">
            Nudge
          </h1>
          <p className="text-xs text-[#68665D] mt-0.5">
            Storefront conversion cues, real stock thresholds, and sizing charts.
          </p>
        </div>

        <Link
          href="/dashboard/apps/nudge"
          className="text-xs text-[#68665D] hover:text-[#292923] transition-colors self-start"
        >
          App details
        </Link>
      </div>

      {statusMessage && (
        <div className="py-2 px-3 text-xs border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]">
          {statusMessage}
        </div>
      )}

      {/* Horizontal Metric Ledger */}
      <div className="py-2.5 px-4 bg-[#FFFEFA] border border-[#E7E3D8] flex flex-wrap items-center gap-6 text-xs">
        <div>
          <span className="text-[#68665D]">Active cues: </span>
          <span className="font-semibold text-[#292923]">{analytics.activeWidgetsCount}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Impressions: </span>
          <span className="font-semibold text-[#292923]">{analytics.totalImpressions.toLocaleString()}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Interactions: </span>
          <span className="font-semibold text-[#292923]">{analytics.totalInteractions.toLocaleString()}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Urgency baseline: </span>
          <span className="font-medium text-[#292923]">Real stock only</span>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="border-b border-[#E7E3D8] flex items-center gap-6 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab("widgets")}
          className={`pb-2.5 transition-colors ${
            activeTab === "widgets"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Active widgets ({widgets.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("catalog")}
          className={`pb-2.5 transition-colors ${
            activeTab === "catalog"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Widget catalog
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("sizeguides")}
          className={`pb-2.5 transition-colors ${
            activeTab === "sizeguides"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Size charts ({sizeGuides.length})
        </button>
      </div>

      {/* Tab: Widgets */}
      {activeTab === "widgets" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#68665D]">
              Configured storefront cues rendered directly in storefront templates.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("catalog")}
              className="px-3 py-1.5 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors"
            >
              Add widget
            </button>
          </div>

          <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
            {widgets.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#68665D]">
                No widgets active. Select a widget from the Catalog tab to get started.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                    <th className="py-2.5 px-4 font-medium">Widget</th>
                    <th className="py-2.5 px-4 font-medium">Component type</th>
                    <th className="py-2.5 px-4 font-medium">Target device</th>
                    <th className="py-2.5 px-4 font-medium">Target pages</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E3D8]">
                  {widgets.map((widget) => (
                    <tr key={widget.id} className="hover:bg-[#F7F5EE]/40 transition-colors">
                      <td className="py-3 px-4 font-medium text-[#292923]">{widget.title}</td>
                      <td className="py-3 px-4 text-[#68665D] font-mono text-[11px]">
                        {widget.widget_type.replace(/_/g, " ")}
                      </td>
                      <td className="py-3 px-4 text-[#292923] capitalize">{widget.target_device}</td>
                      <td className="py-3 px-4 text-[#292923] capitalize">{widget.target_pages.replace("_", " ")}</td>
                      <td className="py-3 px-4">
                        <span className="text-[#292923]">
                          {widget.is_enabled ? "Enabled" : "Disabled"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-3">
                        <button
                          type="button"
                          onClick={() => handleToggleWidget(widget)}
                          className="text-xs text-[#68665D] hover:text-[#292923] underline"
                        >
                          {widget.is_enabled ? "Disable" : "Enable"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteWidget(widget.id)}
                          className="text-xs text-[#68665D] hover:text-red-700 underline"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Tab: Catalog */}
      {activeTab === "catalog" && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                <th className="py-2.5 px-4 font-medium">Widget cue</th>
                <th className="py-2.5 px-4 font-medium">Description</th>
                <th className="py-2.5 px-4 font-medium">Default settings</th>
                <th className="py-2.5 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E3D8]">
              <tr className="hover:bg-[#F7F5EE]/40 transition-colors">
                <td className="py-3 px-4 font-medium text-[#292923]">Free Shipping Goal Bar</td>
                <td className="py-3 px-4 text-[#68665D]">
                  Dynamic cart threshold banner indicating how much more customer needs to add to cart to unlock free delivery.
                </td>
                <td className="py-3 px-4 font-mono text-[11px] text-[#68665D]">
                  Threshold: $75.00
                </td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() =>
                      handleAddFromCatalog("free_shipping_bar", "Free Shipping Goal Bar", {
                        threshold_cents: 7500,
                      })
                    }
                    disabled={saving}
                    className="px-3 py-1 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
                  >
                    Add
                  </button>
                </td>
              </tr>
              <tr className="hover:bg-[#F7F5EE]/40 transition-colors">
                <td className="py-3 px-4 font-medium text-[#292923]">Sticky Add to Cart</td>
                <td className="py-3 px-4 text-[#68665D]">
                  Appears fixed at bottom of screen when shopper scrolls past product description CTA on mobile and desktop.
                </td>
                <td className="py-3 px-4 font-mono text-[11px] text-[#68665D]">
                  Quantity selector: Yes
                </td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() =>
                      handleAddFromCatalog("sticky_add_to_cart", "Sticky Add to Cart", {
                        show_quantity: true,
                      })
                    }
                    disabled={saving}
                    className="px-3 py-1 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
                  >
                    Add
                  </button>
                </td>
              </tr>
              <tr className="hover:bg-[#F7F5EE]/40 transition-colors">
                <td className="py-3 px-4 font-medium text-[#292923]">Authentic Stock Counter</td>
                <td className="py-3 px-4 text-[#68665D]">
                  Alerts shoppers when actual remaining stock falls under 5 units. Real inventory only, no fake timers.
                </td>
                <td className="py-3 px-4 font-mono text-[11px] text-[#68665D]">
                  Low stock alert: &lt; 5 units
                </td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() =>
                      handleAddFromCatalog("stock_counter", "Low Stock Indicator", {
                        low_stock_threshold: 5,
                      })
                    }
                    disabled={saving}
                    className="px-3 py-1 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
                  >
                    Add
                  </button>
                </td>
              </tr>
              <tr className="hover:bg-[#F7F5EE]/40 transition-colors">
                <td className="py-3 px-4 font-medium text-[#292923]">Payment &amp; Trust Badges</td>
                <td className="py-3 px-4 text-[#68665D]">
                  Reassuring payment and security icons rendered neatly underneath the primary checkout button.
                </td>
                <td className="py-3 px-4 font-mono text-[11px] text-[#68665D]">
                  Visa, MC, Amex, Apple Pay
                </td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() =>
                      handleAddFromCatalog("trust_badges", "Verified Payment Badges", {
                        methods: ["visa", "mastercard", "amex", "applepay"],
                      })
                    }
                    disabled={saving}
                    className="px-3 py-1 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
                  >
                    Add
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* Tab: Size Guides */}
      {activeTab === "sizeguides" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <form
            onSubmit={handleCreateSizeGuide}
            className="border border-[#E7E3D8] bg-[#FFFEFA] p-4 space-y-4"
          >
            <div className="border-b border-[#E7E3D8] pb-2">
              <h2 className="text-xs font-semibold text-[#292923]">New size &amp; fit chart</h2>
              <p className="text-xs text-[#68665D] mt-0.5">
                Define measurement dimensions and sizing rows.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#292923] mb-1">
                Chart title
              </label>
              <input
                type="text"
                placeholder="e.g. Men's Tops & Outerwear"
                value={guideTitle}
                onChange={(e) => setGuideTitle(e.target.value)}
                className="w-full text-xs px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#292923] mb-1">
                Columns (comma-separated)
              </label>
              <input
                type="text"
                value={guideCols}
                onChange={(e) => setGuideCols(e.target.value)}
                className="w-full text-xs px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923] font-mono text-[11px]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#292923] mb-1">
                Measurement rows (one row per line, comma-separated)
              </label>
              <textarea
                value={guideRows}
                onChange={(e) => setGuideRows(e.target.value)}
                rows={5}
                className="w-full text-xs px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923] font-mono text-[11px]"
                required
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save size chart"}
            </button>
          </form>

          <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-4 space-y-4">
            <div className="border-b border-[#E7E3D8] pb-2">
              <h2 className="text-xs font-semibold text-[#292923]">Configured size charts</h2>
              <p className="text-xs text-[#68665D] mt-0.5">
                Existing tables linked to products by category or tag.
              </p>
            </div>

            {sizeGuides.length === 0 ? (
              <p className="text-xs text-[#68665D]">No size charts created yet.</p>
            ) : (
              <div className="space-y-4">
                {sizeGuides.map((guide) => (
                  <div key={guide.id} className="border border-[#E7E3D8]">
                    <div className="px-3 py-2 bg-[#F7F5EE] border-b border-[#E7E3D8] font-medium text-xs text-[#292923]">
                      {guide.title}
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[11px]">
                        <thead>
                          <tr className="border-b border-[#E7E3D8] text-[#68665D]">
                            {guide.columns.map((col, idx) => (
                              <th key={idx} className="p-2 font-medium">{col}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E7E3D8]">
                          {guide.rows.map((row, idx) => (
                            <tr key={idx} className="hover:bg-[#F7F5EE]/40 transition-colors">
                              {guide.columns.map((col, cIdx) => (
                                <td key={cIdx} className="p-2 font-mono text-[#292923]">{row[col] || "—"}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
