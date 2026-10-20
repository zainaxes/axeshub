"use client";

import React, { useState } from "react";
import { 
  GripVertical, 
  Eye, 
  EyeOff, 
  Plus, 
  Trash2, 
  Smartphone, 
  Monitor, 
  Settings2, 
  Sparkles,
  ShoppingBag,
  ArrowRight,
  LayoutTemplate
} from "lucide-react";
import { PolarisBadge } from "./polaris-core-elements";

export interface StorefrontSection {
  id: string;
  type: "hero" | "collection" | "richText" | "newsletter" | "banner";
  title: string;
  visible: boolean;
  settings: {
    headline?: string;
    subheading?: string;
    ctaText?: string;
    columns?: number;
    backgroundColor?: string;
    textColor?: string;
  };
}

export function StorefrontCustomizer() {
  const [deviceView, setDeviceView] = useState<"desktop" | "mobile">("desktop");
  const [activeSectionId, setActiveSectionId] = useState<string>("sec-1");

  const [sections, setSections] = useState<StorefrontSection[]>([
    {
      id: "sec-1",
      type: "hero",
      title: "Hero Banner",
      visible: true,
      settings: {
        headline: "Winter Solstice Drop '26",
        subheading: "Engineered thermal outerwear with precision-tailored modular insulation.",
        ctaText: "Shop Collection",
        backgroundColor: "#111111",
        textColor: "#ffffff",
      },
    },
    {
      id: "sec-2",
      type: "collection",
      title: "Featured Collection",
      visible: true,
      settings: {
        headline: "Trending Techwear",
        columns: 4,
        backgroundColor: "#ffffff",
        textColor: "#111111",
      },
    },
    {
      id: "sec-3",
      type: "richText",
      title: "Brand Manifesto",
      visible: true,
      settings: {
        headline: "Sustainable Architecture Meets Apparel",
        subheading: "Every garment in our catalog is built with circular lifecycle polymers.",
        backgroundColor: "#f7f7f8",
        textColor: "#202223",
      },
    },
  ]);

  const activeSection = sections.find((s) => s.id === activeSectionId) || sections[0];

  const handleToggleVisibility = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSections((prev) =>
      prev.map((s) => (s.id === id ? { ...s, visible: !s.visible } : s))
    );
  };

  const handleUpdateActiveSettings = (field: string, val: any) => {
    setSections((prev) =>
      prev.map((s) =>
        s.id === activeSectionId
          ? { ...s, settings: { ...s.settings, [field]: val } }
          : s
      )
    );
  };

  const handleMoveSection = (index: number, direction: "up" | "down") => {
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= sections.length) return;
    const clone = [...sections];
    const [moved] = clone.splice(index, 1);
    clone.splice(targetIdx, 0, moved);
    setSections(clone);
  };

  const handleAddSection = (type: StorefrontSection["type"]) => {
    const id = `sec-${Date.now()}`;
    const newSec: StorefrontSection = {
      id,
      type,
      title: type === "newsletter" ? "Newsletter Signup" : "Promo Banner",
      visible: true,
      settings: {
        headline: type === "newsletter" ? "Join the Vanguard" : "Special Announcement",
        subheading: "Get priority access to restricted seasonal runs.",
        ctaText: "Subscribe",
        backgroundColor: "#0a0a0a",
        textColor: "#ffffff",
      },
    };
    setSections((prev) => [...prev, newSec]);
    setActiveSectionId(id);
  };

  return (
    <div className="flex flex-col h-[740px] border border-[#e1e3e5] rounded-xl overflow-hidden bg-white shadow-sm">
      {/* Top Header Bar */}
      <div className="h-12 border-b border-[#e1e3e5] bg-[#fafbfc] px-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <LayoutTemplate className="w-4 h-4 text-[#008060]" />
          <span className="text-xs font-semibold text-[#202223]">Live Theme Customizer</span>
          <PolarisBadge status="success" size="small">Production Sandbox</PolarisBadge>
        </div>

        {/* Viewport switchers */}
        <div className="flex items-center gap-1 bg-[#ebebeb] p-0.5 rounded-lg">
          <button
            onClick={() => setDeviceView("desktop")}
            className={`p-1.5 rounded-md text-xs font-medium flex items-center gap-1 transition-all ${
              deviceView === "desktop"
                ? "bg-white shadow-xs text-[#202223]"
                : "text-[#6d7175] hover:text-[#202223]"
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span className="text-[11px]">Desktop</span>
          </button>
          <button
            onClick={() => setDeviceView("mobile")}
            className={`p-1.5 rounded-md text-xs font-medium flex items-center gap-1 transition-all ${
              deviceView === "mobile"
                ? "bg-white shadow-xs text-[#202223]"
                : "text-[#6d7175] hover:text-[#202223]"
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span className="text-[11px]">Mobile App</span>
          </button>
        </div>

        <button className="px-3 py-1 bg-[#008060] hover:bg-[#006e52] text-white rounded-md text-xs font-medium shadow-xs transition-colors">
          Publish Changes
        </button>
      </div>

      {/* Main Split-Screen Workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Sidebar: Reorderable Sections & Property Inspector */}
        <div className="w-80 border-r border-[#e1e3e5] bg-[#fafbfc] flex flex-col justify-between">
          <div className="p-4 overflow-y-auto space-y-5">
            {/* Sections Hierarchy */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-[#6d7175] uppercase tracking-wider">
                  Template Sections
                </span>
                <span className="text-[11px] text-[#8c9196]">
                  {sections.filter((s) => s.visible).length}/{sections.length} active
                </span>
              </div>

              <div className="space-y-1.5">
                {sections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    onClick={() => setActiveSectionId(sec.id)}
                    className={`group flex items-center justify-between px-3 py-2 rounded-lg border text-xs cursor-pointer transition-all ${
                      activeSectionId === sec.id
                        ? "bg-white border-[#008060] shadow-xs text-[#202223] font-medium"
                        : "bg-white/60 hover:bg-white border-[#e1e3e5] text-[#454f5b]"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <div className="flex flex-col gap-0.5">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveSection(idx, "up");
                          }}
                          disabled={idx === 0}
                          className="text-[9px] text-gray-400 hover:text-gray-900 disabled:opacity-20"
                        >
                          ▲
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveSection(idx, "down");
                          }}
                          disabled={idx === sections.length - 1}
                          className="text-[9px] text-gray-400 hover:text-gray-900 disabled:opacity-20"
                        >
                          ▼
                        </button>
                      </div>
                      <span className={!sec.visible ? "line-through text-[#8c9196]" : ""}>
                        {sec.title}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => handleToggleVisibility(sec.id, e)}
                        className="p-1 text-[#6d7175] hover:text-[#202223] rounded"
                      >
                        {sec.visible ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 text-[#8c9196]" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add Section Quick Bar */}
              <div className="mt-3 flex items-center gap-1.5">
                <button
                  onClick={() => handleAddSection("newsletter")}
                  className="flex-1 py-1.5 bg-white border border-[#c4cdd5] hover:bg-gray-50 rounded text-[11px] font-medium text-[#202223] flex items-center justify-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Newsletter
                </button>
                <button
                  onClick={() => handleAddSection("banner")}
                  className="flex-1 py-1.5 bg-white border border-[#c4cdd5] hover:bg-gray-50 rounded text-[11px] font-medium text-[#202223] flex items-center justify-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Banner
                </button>
              </div>
            </div>

            {/* Active Section Property Editor */}
            {activeSection && (
              <div className="pt-4 border-t border-[#e1e3e5] space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#202223]">
                  <Settings2 className="w-3.5 h-3.5 text-[#008060]" />
                  <span>Configure {activeSection.title}</span>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-[#6d7175]">Headline</label>
                  <input
                    type="text"
                    value={activeSection.settings.headline || ""}
                    onChange={(e) => handleUpdateActiveSettings("headline", e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-[#e1e3e5] rounded bg-white focus:border-[#008060] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-[#6d7175]">Subheading / Copy</label>
                  <textarea
                    rows={2}
                    value={activeSection.settings.subheading || ""}
                    onChange={(e) => handleUpdateActiveSettings("subheading", e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-[#e1e3e5] rounded bg-white focus:border-[#008060] focus:outline-none resize-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#6d7175]">Background Color</label>
                    <div className="flex items-center gap-2 border border-[#e1e3e5] rounded p-1 bg-white">
                      <input
                        type="color"
                        value={activeSection.settings.backgroundColor || "#ffffff"}
                        onChange={(e) => handleUpdateActiveSettings("backgroundColor", e.target.value)}
                        className="w-5 h-5 rounded cursor-pointer border-0 p-0"
                      />
                      <span className="text-[11px] font-mono text-[#454f5b]">
                        {activeSection.settings.backgroundColor}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#6d7175]">Text Color</label>
                    <div className="flex items-center gap-2 border border-[#e1e3e5] rounded p-1 bg-white">
                      <input
                        type="color"
                        value={activeSection.settings.textColor || "#111111"}
                        onChange={(e) => handleUpdateActiveSettings("textColor", e.target.value)}
                        className="w-5 h-5 rounded cursor-pointer border-0 p-0"
                      />
                      <span className="text-[11px] font-mono text-[#454f5b]">
                        {activeSection.settings.textColor}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Canvas: Live Modular Rendered Preview */}
        <div className="flex-1 bg-[#edeeef] p-6 overflow-y-auto flex justify-center items-start">
          <div
            className={`transition-all duration-300 bg-white shadow-xl overflow-hidden rounded-xl border border-[#d2d5d8] ${
              deviceView === "mobile"
                ? "w-[375px] min-h-[640px] border-[8px] border-[#111111] rounded-[36px]"
                : "w-full max-w-4xl min-h-[580px]"
            }`}
          >
            {/* Mobile App Camera Notch simulation */}
            {deviceView === "mobile" && (
              <div className="w-full bg-[#111111] h-6 flex justify-center items-center">
                <div className="w-20 h-3.5 bg-black rounded-b-lg" />
              </div>
            )}

            {/* Storefront Mock Header */}
            <div className="border-b border-gray-100 px-5 py-3 flex items-center justify-between">
              <span className="font-extrabold text-sm tracking-tight">ZEDOT STUDIO</span>
              <div className="flex items-center gap-3 text-xs text-gray-500">
                <span>Catalog</span>
                <span>Collections</span>
                <ShoppingBag className="w-4 h-4 text-black cursor-pointer" />
              </div>
            </div>

            {/* Rendered Modules in Reordered Sequence */}
            <div className="divide-y divide-gray-100">
              {sections
                .filter((s) => s.visible)
                .map((sec) => (
                  <div
                    key={sec.id}
                    onClick={() => setActiveSectionId(sec.id)}
                    className={`cursor-pointer transition-all ${
                      activeSectionId === sec.id
                        ? "outline-2 outline-[#008060] outline-offset-[-2px]"
                        : "hover:outline-1 hover:outline-dashed hover:outline-gray-400"
                    }`}
                  >
                    {/* HERO BANNER SECTION */}
                    {sec.type === "hero" && (
                      <div
                        style={{
                          backgroundColor: sec.settings.backgroundColor,
                          color: sec.settings.textColor,
                        }}
                        className="p-8 sm:p-12 text-center flex flex-col items-center justify-center space-y-3"
                      >
                        <PolarisBadge status="neutral" size="small">
                          Autumn/Winter Edition
                        </PolarisBadge>
                        <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
                          {sec.settings.headline}
                        </h1>
                        <p className="max-w-md text-xs sm:text-sm opacity-80">
                          {sec.settings.subheading}
                        </p>
                        <button className="mt-2 px-5 py-2 bg-white text-black font-semibold rounded-full text-xs shadow-md hover:bg-gray-100 flex items-center gap-1.5 transition-transform hover:scale-105">
                          {sec.settings.ctaText || "Shop Now"}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* FEATURED COLLECTION SECTION */}
                    {sec.type === "collection" && (
                      <div
                        style={{
                          backgroundColor: sec.settings.backgroundColor,
                          color: sec.settings.textColor,
                        }}
                        className="p-6"
                      >
                        <div className="flex items-center justify-between mb-4">
                          <h2 className="text-sm font-bold tracking-tight">
                            {sec.settings.headline}
                          </h2>
                          <span className="text-xs text-gray-500 hover:text-black cursor-pointer">
                            View All →
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {[
                            { name: "Arc Thermal Parka", price: "$280.00" },
                            { name: "Acro Cargo Trousers", price: "$165.00" },
                            { name: "Zero Modular Hood", price: "$95.00" },
                            { name: "Grid Tech Belt", price: "$42.00" },
                          ].map((item, i) => (
                            <div
                              key={i}
                              className="border border-gray-100 rounded-lg p-2.5 bg-white shadow-2xs hover:shadow-xs transition-shadow"
                            >
                              <div className="aspect-square bg-gray-100 rounded-md mb-2 flex items-center justify-center text-gray-400 text-xs">
                                Item {i + 1}
                              </div>
                              <p className="text-xs font-semibold text-gray-900 truncate">
                                {item.name}
                              </p>
                              <p className="text-[11px] text-gray-500">{item.price}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* BRAND MANIFESTO / RICH TEXT SECTION */}
                    {sec.type === "richText" && (
                      <div
                        style={{
                          backgroundColor: sec.settings.backgroundColor,
                          color: sec.settings.textColor,
                        }}
                        className="p-8 text-center space-y-2"
                      >
                        <h3 className="text-base font-bold">{sec.settings.headline}</h3>
                        <p className="text-xs max-w-lg mx-auto opacity-75 leading-relaxed">
                          {sec.settings.subheading}
                        </p>
                      </div>
                    )}

                    {/* NEWSLETTER OR BANNER FALLBACK */}
                    {(sec.type === "newsletter" || sec.type === "banner") && (
                      <div
                        style={{
                          backgroundColor: sec.settings.backgroundColor,
                          color: sec.settings.textColor,
                        }}
                        className="p-6 text-center space-y-2"
                      >
                        <h4 className="text-xs font-bold uppercase tracking-widest">
                          {sec.settings.headline}
                        </h4>
                        <p className="text-xs opacity-80">{sec.settings.subheading}</p>
                      </div>
                    )}
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
