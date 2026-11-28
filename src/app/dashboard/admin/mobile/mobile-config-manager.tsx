"use client";

import React, { useState } from "react";
import type { MobileRemoteConfig, RemoteNavItem } from "@/lib/mobile/remote-config";
import { Download, Plus, Trash2, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

const TOGGLEABLE_MODULES = [
  { slug: "orders", label: "Orders" },
  { slug: "products", label: "Products" },
  { slug: "categories", label: "Collections" },
  { slug: "customers", label: "Customers" },
  { slug: "analytics", label: "Analytics" },
  { slug: "marketing", label: "Marketing" },
  { slug: "discounts", label: "Discounts" },
  { slug: "theme", label: "Online Store" },
  { slug: "builder", label: "Page Builder" },
  { slug: "pos", label: "Point of Sale" },
  { slug: "apps", label: "App Store" },
  { slug: "bundles", label: "Bundles" },
  { slug: "upsells", label: "Upsells" },
  { slug: "reviews", label: "Reviews" },
  { slug: "loyalty", label: "Loyalty" },
  { slug: "support", label: "Support" },
];

export function MobileConfigManager({
  initialConfig,
  r2Configured,
}: {
  initialConfig: MobileRemoteConfig;
  r2Configured: boolean;
}) {
  const [config, setConfig] = useState<MobileRemoteConfig>(initialConfig);
  const [newLabel, setNewLabel] = useState("");
  const [newHref, setNewHref] = useState("");
  const [newSection, setNewSection] = useState<RemoteNavItem["section"]>("apps");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const toggleDisabled = (slug: string) => {
    setConfig((prev) => {
      const exists = prev.disabledFeatures.includes(slug);
      return {
        ...prev,
        disabledFeatures: exists
          ? prev.disabledFeatures.filter((s) => s !== slug)
          : [...prev.disabledFeatures, slug],
      };
    });
  };

  const addCustomNav = () => {
    if (!newLabel.trim() || !newHref.trim()) return;
    setConfig((prev) => ({
      ...prev,
      customNavItems: [
        ...prev.customNavItems,
        {
          label: newLabel.trim(),
          href: newHref.trim(),
          section: newSection,
          external: newHref.trim().startsWith("http"),
        },
      ],
    }));
    setNewLabel("");
    setNewHref("");
  };

  const removeCustomNav = (idx: number) => {
    setConfig((prev) => ({
      ...prev,
      customNavItems: prev.customNavItems.filter((_, i) => i !== idx),
    }));
  };

  const handlePublish = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/mobile-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      const data = await res.json();
      if (res.ok && data.published) {
        setConfig(data.config);
        setStatus({
          type: "success",
          text: "Published to Cloudflare R2 (updates/mobile-config.json). Live on web & mobile within 30s.",
        });
      } else {
        setStatus({
          type: "error",
          text: data.error || "Could not publish directly to R2.",
        });
      }
    } catch {
      setStatus({ type: "error", text: "Network error publishing remote config." });
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "mobile-config.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="border-b border-[#E5E5E5] pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-black">
            Mobile & Remote OTA Control
          </h1>
          <p className="text-xs text-[#737373] mt-0.5">
            Package <span className="font-mono text-black">{config.appId}</span> · Source:{" "}
            <span className="font-mono text-black">{config.source}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadJson}
            className="h-9 px-3 border border-[#E5E5E5] bg-white text-black text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#FAFAFA] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 stroke-[1.75]" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={handlePublish}
            disabled={saving}
            className="h-9 px-4 bg-black text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin stroke-[1.75]" />}
            <span>Publish to Cloudflare R2</span>
          </button>
        </div>
      </div>

      {!r2Configured && (
        <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-4 text-xs text-[#525252]">
          R2 credentials (<span className="font-mono text-black">R2_ACCOUNT_ID</span>,{" "}
          <span className="font-mono text-black">R2_ACCESS_KEY_ID</span>,{" "}
          <span className="font-mono text-black">R2_SECRET_ACCESS_KEY</span>) are not set on this
          server. Use <strong>Export JSON</strong> and upload{" "}
          <span className="font-mono text-black">updates/mobile-config.json</span> to Cloudflare R2
          manually, or set <span className="font-mono text-black">MOBILE_REMOTE_CONFIG_JSON</span>{" "}
          in Cloudflare Workers variables.
        </div>
      )}

      {status && (
        <div
          className={`border p-3 text-xs flex items-center gap-2 ${
            status.type === "success"
              ? "border-black bg-[#FAFAFA] text-black"
              : "border-[#E5E5E5] bg-[#fee2e2] text-[#7f1d1d]"
          }`}
        >
          {status.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 stroke-[1.75]" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 stroke-[1.75]" />
          )}
          <span>{status.text}</span>
        </div>
      )}

      {/* Module Visibility */}
      <section className="border border-[#E5E5E5] bg-white p-5 space-y-3">
        <div>
          <h2 className="text-sm font-medium text-black">Active Navigation Modules</h2>
          <p className="text-xs text-[#737373]">
            Uncheck any module to remove it across all Android apps and web sessions immediately without rebuilding the APK.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
          {TOGGLEABLE_MODULES.map((m) => {
            const enabled = !config.disabledFeatures.includes(m.slug);
            return (
              <label
                key={m.slug}
                className="flex items-center gap-2 border border-[#E5E5E5] px-3 py-2 text-xs cursor-pointer hover:bg-[#FAFAFA]"
              >
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={() => toggleDisabled(m.slug)}
                  className="accent-black"
                />
                <span className={enabled ? "text-black font-medium" : "text-[#737373] line-through"}>
                  {m.label}
                </span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Custom Remote Menu Items */}
      <section className="border border-[#E5E5E5] bg-white p-5 space-y-4">
        <div>
          <h2 className="text-sm font-medium text-black">Custom Remote Links</h2>
          <p className="text-xs text-[#737373]">
            Add new routes or external links into the mobile drawer and sidebar remotely.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="Label (e.g. Wholesale)"
            className="h-9 px-3 border border-[#E5E5E5] text-xs text-black"
          />
          <input
            type="text"
            value={newHref}
            onChange={(e) => setNewHref(e.target.value)}
            placeholder="Route or URL (/dashboard/...)"
            className="h-9 px-3 border border-[#E5E5E5] text-xs text-black sm:col-span-2"
          />
          <div className="flex gap-2">
            <select
              value={newSection}
              onChange={(e) => setNewSection(e.target.value as RemoteNavItem["section"])}
              className="h-9 px-2 border border-[#E5E5E5] text-xs text-black bg-white flex-1"
            >
              <option value="core">Core</option>
              <option value="channels">Channels</option>
              <option value="apps">Apps</option>
            </select>
            <button
              type="button"
              onClick={addCustomNav}
              className="h-9 px-3 bg-black text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>
        {config.customNavItems.length > 0 && (
          <div className="divide-y divide-[#E5E5E5] border border-[#E5E5E5]">
            {config.customNavItems.map((item, idx) => (
              <div key={`${item.href}-${idx}`} className="px-3 py-2 flex items-center justify-between text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 border border-[#E5E5E5] text-[#737373]">
                    {item.section}
                  </span>
                  <span className="font-medium text-black">{item.label}</span>
                  <span className="font-mono text-[#737373] truncate">{item.href}</span>
                </div>
                <button
                  type="button"
                  onClick={() => removeCustomNav(idx)}
                  aria-label="Remove custom link"
                  className="p-1 text-[#737373] hover:text-[#7f1d1d] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* APK Version & Announcement */}
      <section className="border border-[#E5E5E5] bg-white p-5 space-y-4">
        <h2 className="text-sm font-medium text-black">Cloudflare OTA APK & Notices</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="space-y-1 text-xs">
            <span className="text-[#737373]">Latest Version Code</span>
            <input
              type="number"
              value={config.latestVersionCode}
              onChange={(e) =>
                setConfig((p) => ({ ...p, latestVersionCode: Number(e.target.value) || 1 }))
              }
              className="w-full h-9 px-3 border border-[#E5E5E5] text-xs font-mono text-black"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-[#737373]">Latest Version Name</span>
            <input
              type="text"
              value={config.latestVersionName}
              onChange={(e) => setConfig((p) => ({ ...p, latestVersionName: e.target.value }))}
              className="w-full h-9 px-3 border border-[#E5E5E5] text-xs font-mono text-black"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-[#737373]">Minimum Supported Code</span>
            <input
              type="number"
              value={config.minSupportedVersionCode}
              onChange={(e) =>
                setConfig((p) => ({ ...p, minSupportedVersionCode: Number(e.target.value) || 1 }))
              }
              className="w-full h-9 px-3 border border-[#E5E5E5] text-xs font-mono text-black"
            />
          </label>
        </div>
        <label className="block space-y-1 text-xs">
          <span className="text-[#737373]">Cloudflare R2 APK Download URL</span>
          <input
            type="url"
            value={config.apkUrl}
            onChange={(e) => setConfig((p) => ({ ...p, apkUrl: e.target.value }))}
            className="w-full h-9 px-3 border border-[#E5E5E5] text-xs font-mono text-black"
          />
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <label className="space-y-1 text-xs">
            <span className="text-[#737373]">Announcement Banner (optional)</span>
            <input
              type="text"
              value={config.announcement.text}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  announcement: {
                    ...p.announcement,
                    enabled: Boolean(e.target.value.trim()),
                    text: e.target.value,
                  },
                }))
              }
              placeholder="Leave blank to hide"
              className="w-full h-9 px-3 border border-[#E5E5E5] text-xs text-black"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-[#737373]">Maintenance Notice (optional)</span>
            <input
              type="text"
              value={config.maintenanceMode.message}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  maintenanceMode: {
                    enabled: Boolean(e.target.value.trim()),
                    message: e.target.value,
                  },
                }))
              }
              placeholder="Leave blank when normal"
              className="w-full h-9 px-3 border border-[#E5E5E5] text-xs text-black"
            />
          </label>
        </div>
      </section>
    </div>
  );
}
