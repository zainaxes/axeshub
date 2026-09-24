"use client";

import { useState, useTransition } from "react";
import { ThemeConfig, ReviewItem } from "@/lib/types";
import { saveThemeData } from "./actions";

interface ThemeCustomizerProps {
  initialConfig: ThemeConfig;
  products: { id: string; name: string; slug: string; price: number; salePrice?: number | null; imageUrl?: string }[];
  storeName: string;
  storeSlug: string;
}

const COLOR_PRESETS = [
  { name: "Emerald Green", hex: "#00e575" },
  { name: "Architectural Gold", hex: "#d4af37" },
  { name: "Clean Monochrome", hex: "#ffffff" },
  { name: "High-Fashion Cobalt", hex: "#3b82f6" },
  { name: "Minimalist Crimson", hex: "#e63946" },
];

export function ThemeCustomizer({ initialConfig, products, storeName, storeSlug }: ThemeCustomizerProps) {
  const [config, setConfig] = useState<ThemeConfig>(initialConfig);
  const [activeTab, setActiveTab] = useState<"announcement" | "hero" | "branding" | "reviews">("hero");
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Helper updaters
  const updateAnnouncement = (patch: Partial<ThemeConfig["announcement"]>) => {
    setConfig((prev) => ({ ...prev, announcement: { ...prev.announcement, ...patch } }));
    setSavedSuccess(false);
  };

  const updateHero = (patch: Partial<ThemeConfig["hero"]>) => {
    setConfig((prev) => ({ ...prev, hero: { ...prev.hero, ...patch } }));
    setSavedSuccess(false);
  };

  const updateBranding = (patch: Partial<ThemeConfig["branding"]>) => {
    setConfig((prev) => ({ ...prev, branding: { ...prev.branding, ...patch } }));
    setSavedSuccess(false);
  };

  const updateSocialProof = (patch: Partial<ThemeConfig["socialProof"]>) => {
    setConfig((prev) => ({ ...prev, socialProof: { ...prev.socialProof, ...patch } }));
    setSavedSuccess(false);
  };

  const handleAddReview = () => {
    const newRev: ReviewItem = {
      name: "Client Name",
      city: "City",
      rating: 5,
      comment: "Exceptional garment construction and prompt delivery.",
    };
    updateSocialProof({ reviews: [...config.socialProof.reviews, newRev] });
  };

  const handleUpdateReview = (idx: number, patch: Partial<ReviewItem>) => {
    const next = [...config.socialProof.reviews];
    next[idx] = { ...next[idx], ...patch };
    updateSocialProof({ reviews: next });
  };

  const handleDeleteReview = (idx: number) => {
    const next = config.socialProof.reviews.filter((_, i) => i !== idx);
    updateSocialProof({ reviews: next });
  };

  async function handleSave() {
    setErrorMessage(null);
    startTransition(async () => {
      const res = await saveThemeData(config);
      if (!res.success) {
        setErrorMessage(res.error || "Failed to save theme configuration.");
      } else {
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 3500);
      }
    });
  }

  // Find active hero product
  const featuredProd =
    products.find((p) => p.id === config.hero.featuredProductId) ||
    products[0] ||
    null;

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Storefront Visual Customizer</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Visually manage your announcements, hero editorial copy, and brand styling for <strong>{storeName}</strong>.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {savedSuccess && (
            <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-emerald-500 bg-emerald-500/10 px-3 py-1.5 rounded-md border border-emerald-500/30">
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              PUBLISHED LIVE
            </span>
          )}

          {errorMessage && (
            <span className="text-xs font-mono text-red-500 bg-red-500/10 px-3 py-1.5 rounded-md border border-red-500/30">
              {errorMessage}
            </span>
          )}

          <button
            onClick={handleSave}
            disabled={isPending}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold uppercase tracking-wider bg-primary text-primary-foreground hover:bg-primary/90 rounded-md transition-colors disabled:opacity-50"
          >
            {isPending ? (
              <>
                <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Publishing...
              </>
            ) : (
              <>
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                Save & Publish
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Grid: Left Controls, Right Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Form Controls (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Navigation Tabs */}
          <div className="flex border border-border rounded-lg p-1 bg-card/60 overflow-x-auto">
            <button
              onClick={() => setActiveTab("hero")}
              className={`flex-1 py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeTab === "hero" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Hero Editorial
            </button>
            <button
              onClick={() => setActiveTab("announcement")}
              className={`flex-1 py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeTab === "announcement" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Announcement Bar
            </button>
            <button
              onClick={() => setActiveTab("branding")}
              className={`flex-1 py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeTab === "branding" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Colors & Accents
            </button>
            <button
              onClick={() => setActiveTab("reviews")}
              className={`flex-1 py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeTab === "reviews" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Social Proof ({config.socialProof?.reviews?.length || 0})
            </button>
          </div>

          {/* TAB 1: HERO EDITORIAL */}
          {activeTab === "hero" && (
            <div className="border border-border rounded-lg p-5 bg-card space-y-4">
              <div className="border-b border-border pb-3">
                <h3 className="text-sm font-bold uppercase tracking-wider text-foreground">Hero Section Presentation</h3>
                <p className="text-xs text-muted-foreground">Customize the primary headlines and body copy displayed at the top of your store.</p>
              </div>

              <div>
                <label className="text-xs font-mono font-semibold text-muted-foreground">Eyebrow Tagline</label>
                <input
                  type="text"
                  value={config.hero.eyebrow}
                  onChange={(e) => updateHero({ eyebrow: e.target.value })}
                  placeholder="e.g. CONTEMPORARY LUXURY // EST. 2026"
                  className="w-full mt-1.5 text-xs font-mono border border-border bg-background px-3 py-2 rounded-md focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-mono font-semibold text-muted-foreground">Headline Line 1</label>
                  <input
                    type="text"
                    value={config.hero.headingLine1}
                    onChange={(e) => updateHero({ headingLine1: e.target.value })}
                    placeholder="e.g. ARCHITECTURAL"
                    className="w-full mt-1.5 text-xs font-mono border border-border bg-background px-3 py-2 rounded-md focus:outline-none focus:ring-1 focus:ring-primary uppercase"
                  />
                </div>
                <div>
                  <label className="text-xs font-mono font-semibold text-muted-foreground">Headline Line 2</label>
                  <input
                    type="text"
                    value={config.hero.headingLine2}
                    onChange={(e) => updateHero({ headingLine2: e.target.value })}
                    placeholder="e.g. ESSENTIALS"
                    className="w-full mt-1.5 text-xs font-mono border border-border bg-background px-3 py-2 rounded-md focus:outline-none focus:ring-1 focus:ring-primary uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-mono font-semibold text-muted-foreground">Description Copy</label>
                <textarea
                  rows={3}
                  value={config.hero.description}
                  onChange={(e) => updateHero({ description: e.target.value })}
                  placeholder="Describe your brand aesthetics, craftsmanship, and ordering details..."
                  className="w-full mt-1.5 text-xs border border-border bg-background px-3 py-2 rounded-md focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label className="text-xs font-mono font-semibold text-muted-foreground">Featured Hero Product Piece</label>
                <select
                  value={config.hero.featuredProductId || ""}
                  onChange={(e) => updateHero({ featuredProductId: e.target.value || null })}
                  className="w-full mt-1.5 text-xs border border-border bg-background px-3 py-2 rounded-md focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                >
                  <option value="">Auto-Detect (First Product / New Arrival)</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — Rs. {p.price.toLocaleString()}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Selecting a product here pins it to the hero showcase card with an editorial photo.
                </p>
              </div>

              {/* Hero Background Images (Slideshow / Beautification) */}
              <div className="border-t border-border pt-4 mt-4">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-mono font-semibold text-muted-foreground">
                    Hero Section Background Images (Animated Carousel)
                  </label>
                  <span className="text-[11px] text-muted-foreground">Pure background beautification</span>
                </div>
                
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
                  {(config.hero.backgroundImages || []).map((bgUrl, idx) => (
                    <div key={idx} className="relative aspect-video rounded-lg overflow-hidden border border-border group bg-black/40">
                      <img src={bgUrl} alt={`Hero background ${idx + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => {
                          const updated = (config.hero.backgroundImages || []).filter((_, i) => i !== idx);
                          updateHero({ backgroundImages: updated });
                        }}
                        className="absolute top-1 right-1 bg-black/70 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Delete background"
                      >
                        ✕
                      </button>
                    </div>
                  ))}

                  <label className="aspect-video rounded-lg border-2 border-dashed border-border flex flex-col items-center justify-center cursor-pointer hover:border-primary transition-colors text-muted-foreground hover:text-foreground">
                    <span className="text-sm font-bold">+</span>
                    <span className="text-[11px] font-medium">Add Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = (event) => {
                          const dataUrl = event.target?.result as string;
                          if (dataUrl) {
                            const current = config.hero.backgroundImages || [];
                            updateHero({ backgroundImages: [...current, dataUrl] });
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Upload multiple background photos for your hero section. On your storefront, they smoothly fade and cycle automatically as ambient background artwork.
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: ANNOUNCEMENT BAR */}
          {activeTab === "announcement" && (
            <div className="border border-border rounded-lg p-5 bg-card space-y-4">
              <div className="border-b border-border pb-3">
                <h3 className="text-sm font-bold uppercase tracking-wider text-foreground">Top Announcement Ticker</h3>
                <p className="text-xs text-muted-foreground">Displays a clean marquee alert bar at the very top of your storefront.</p>
              </div>

              <div className="flex items-center justify-between border border-border p-3 rounded-lg bg-background">
                <div>
                  <div className="text-xs font-semibold text-foreground">Enable Announcement Bar</div>
                  <div className="text-[11px] text-muted-foreground">Turn on to show delivery alerts or promotional notices.</div>
                </div>
                <input
                  type="checkbox"
                  checked={config.announcement.enabled}
                  onChange={(e) => updateAnnouncement({ enabled: e.target.checked })}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                />
              </div>

              {config.announcement.enabled && (
                <>
                  <div>
                    <label className="text-xs font-mono font-semibold text-muted-foreground">Announcement Message</label>
                    <input
                      type="text"
                      value={config.announcement.text}
                      onChange={(e) => updateAnnouncement({ text: e.target.value })}
                      placeholder="e.g. COMPLIMENTARY EXPRESS DELIVERY ACROSS PAKISTAN"
                      className="w-full mt-1.5 text-xs font-mono border border-border bg-background px-3 py-2 rounded-md focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>

                  <div>
                    <span className="text-[11px] font-mono text-muted-foreground">Quick Presets:</span>
                    <div className="flex flex-wrap gap-2 mt-1.5">
                      <button
                        type="button"
                        onClick={() => updateAnnouncement({ text: "FREE EXPRESS NATIONWIDE DELIVERY ON ALL ORDERS // CASH ON DELIVERY" })}
                        className="text-[11px] px-2.5 py-1 border border-border rounded bg-muted/50 hover:bg-muted font-mono"
                      >
                        Free Delivery COD
                      </button>
                      <button
                        type="button"
                        onClick={() => updateAnnouncement({ text: "NEW SEASONAL DROP LIVE // LIMITED RUN ARCHITECTURAL APPAREL" })}
                        className="text-[11px] px-2.5 py-1 border border-border rounded bg-muted/50 hover:bg-muted font-mono"
                      >
                        Seasonal Drop Live
                      </button>
                      <button
                        type="button"
                        onClick={() => updateAnnouncement({ text: "LIMITED TIME SALE // USE PROMO CODE LEGACY10 AT CHECKOUT" })}
                        className="text-[11px] px-2.5 py-1 border border-border rounded bg-muted/50 hover:bg-muted font-mono"
                      >
                        Promo Code Alert
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 3: BRANDING & COLORS */}
          {activeTab === "branding" && (
            <div className="border border-border rounded-lg p-5 bg-card space-y-5">
              <div className="border-b border-border pb-3">
                <h3 className="text-sm font-bold uppercase tracking-wider text-foreground">Brand Palette & Accents</h3>
                <p className="text-xs text-muted-foreground">Choose the highlight accent color used for buttons, badges, and delivery indicators.</p>
              </div>

              <div>
                <label className="text-xs font-mono font-semibold text-muted-foreground">Architectural Preset Colors</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-2">
                  {COLOR_PRESETS.map((p) => {
                    const isSelected = config.branding.accentColor.toLowerCase() === p.hex.toLowerCase();
                    return (
                      <button
                        key={p.hex}
                        type="button"
                        onClick={() => updateBranding({ accentColor: p.hex })}
                        className={`flex items-center gap-2.5 p-2.5 border rounded-lg text-left transition-all ${
                          isSelected ? "border-primary bg-primary/10 shadow-sm" : "border-border hover:bg-muted"
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-full border border-black/20 flex-shrink-0"
                          style={{ backgroundColor: p.hex }}
                        />
                        <span className="text-xs font-mono font-medium">{p.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <div className="flex-1">
                  <label className="text-xs font-mono font-semibold text-muted-foreground">Custom Hex Color</label>
                  <input
                    type="text"
                    value={config.branding.accentColor}
                    onChange={(e) => updateBranding({ accentColor: e.target.value })}
                    className="w-full mt-1.5 text-xs font-mono border border-border bg-background px-3 py-2 rounded-md focus:outline-none focus:ring-1 focus:ring-primary uppercase"
                  />
                </div>
                <div className="pt-6">
                  <input
                    type="color"
                    value={config.branding.accentColor}
                    onChange={(e) => updateBranding({ accentColor: e.target.value })}
                    className="w-10 h-9 p-0.5 border border-border rounded bg-background cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: CLIENT REVIEWS */}
          {activeTab === "reviews" && (
            <div className="border border-border rounded-lg p-5 bg-card space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-foreground">Verified Client Experiences</h3>
                  <p className="text-xs text-muted-foreground">Social proof reviews shown on your storefront to build customer trust.</p>
                </div>
                <button
                  type="button"
                  onClick={handleAddReview}
                  className="px-2.5 py-1.5 text-xs font-semibold border border-border rounded-md hover:bg-muted font-mono"
                >
                  + Add Review
                </button>
              </div>

              <div className="flex items-center justify-between border border-border p-3 rounded-lg bg-background">
                <div>
                  <div className="text-xs font-semibold text-foreground">Enable Reviews Section</div>
                  <div className="text-[11px] text-muted-foreground">Display verified quotes on the storefront.</div>
                </div>
                <input
                  type="checkbox"
                  checked={config.socialProof.enabled}
                  onChange={(e) => updateSocialProof({ enabled: e.target.checked })}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                />
              </div>

              {config.socialProof.enabled && (
                <div className="space-y-3">
                  {config.socialProof.reviews.map((rev, idx) => (
                    <div key={idx} className="border border-border rounded-lg p-3.5 bg-background space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="grid grid-cols-2 gap-2 flex-1">
                          <input
                            type="text"
                            value={rev.name}
                            onChange={(e) => handleUpdateReview(idx, { name: e.target.value })}
                            placeholder="Customer Name"
                            className="text-xs border border-border bg-card px-2.5 py-1 rounded"
                          />
                          <input
                            type="text"
                            value={rev.city}
                            onChange={(e) => handleUpdateReview(idx, { city: e.target.value })}
                            placeholder="City"
                            className="text-xs border border-border bg-card px-2.5 py-1 rounded"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteReview(idx)}
                          className="text-xs text-muted-foreground hover:text-red-500 px-2 py-1 font-mono"
                        >
                          ✕
                        </button>
                      </div>

                      <textarea
                        rows={2}
                        value={rev.comment}
                        onChange={(e) => handleUpdateReview(idx, { comment: e.target.value })}
                        placeholder="Review quote..."
                        className="w-full text-xs border border-border bg-card px-2.5 py-1.5 rounded focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Live Preview Frame (5 cols) */}
        <div className="lg:col-span-5 sticky top-6 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
              Live Storefront Simulator
            </span>
            <span className="text-[10px] font-mono text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
              Interactive Preview
            </span>
          </div>

          {/* Miniature Simulated Store Window */}
          <div className="border border-border/80 rounded-xl overflow-hidden shadow-2xl bg-[#070707] text-white">
            {/* Simulated Browser Bar */}
            <div className="bg-[#111] px-3 py-2 border-b border-white/10 flex items-center gap-2">
              <div className="flex gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-red-500/60" />
                <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/60" />
                <div className="w-2.5 h-2.5 rounded-full bg-green-500/60" />
              </div>
              <div className="flex-1 bg-[#1a1a1a] text-[10px] font-mono text-white/50 px-2 py-0.5 rounded text-center truncate">
                https://{storeSlug}.zedwix.shop
              </div>
            </div>

            {/* Simulated Announcement Bar */}
            {config.announcement.enabled && (
              <div
                className="py-1 px-3 text-[10px] font-mono font-bold text-center truncate text-black transition-colors"
                style={{ backgroundColor: config.branding.accentColor }}
              >
                {config.announcement.text || "ANNOUNCEMENT BAR"}
              </div>
            )}

            {/* Simulated Header */}
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <span className="font-extrabold text-sm tracking-tight font-display">{storeName}</span>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono border border-white/20 px-1.5 py-0.5 rounded text-white/70">
                  BAG [ 0 ]
                </span>
              </div>
            </div>

            {/* Simulated Hero Section */}
            <div className="p-4 space-y-4">
              <div className="space-y-1">
                <span
                  className="block text-[9px] font-mono tracking-wider font-semibold transition-colors"
                  style={{ color: config.branding.accentColor }}
                >
                  {config.hero.eyebrow}
                </span>
                <h2 className="text-xl font-extrabold leading-none tracking-tight font-display">
                  <div>{config.hero.headingLine1 || "LINE 1"}</div>
                  <div>{config.hero.headingLine2 || "LINE 2"}</div>
                </h2>
                <p className="text-[10px] text-white/70 line-clamp-2 pt-1 font-body">
                  {config.hero.description}
                </p>
              </div>

              {/* Simulated Hero Product Card */}
              {featuredProd && (
                <div className="border border-white/15 rounded-lg p-2.5 bg-[#0e0e0e] flex gap-3 items-center">
                  <div className="w-14 h-16 bg-black border border-white/10 rounded overflow-hidden flex items-center justify-center flex-shrink-0">
                    {featuredProd.imageUrl ? (
                      <img src={featuredProd.imageUrl} alt={featuredProd.name} className="w-full h-full object-contain" />
                    ) : (
                      <span className="text-[9px] font-mono text-white/30">PHOTO</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="text-[8px] font-mono text-white/50 uppercase">FEATURED PIECE</span>
                    <h4 className="text-xs font-bold text-white truncate">{featuredProd.name}</h4>
                    <span className="text-[11px] font-mono font-bold text-white">
                      Rs. {featuredProd.price.toLocaleString()}
                    </span>
                  </div>
                </div>
              )}

              {/* Simulated Reviews Block */}
              {config.socialProof.enabled && config.socialProof.reviews.length > 0 && (
                <div className="border-t border-white/10 pt-3 space-y-1.5">
                  <span className="text-[8px] font-mono text-white/50 uppercase">
                    {config.socialProof.badge}
                  </span>
                  <div className="bg-[#0f0f0f] border border-white/10 p-2 rounded text-[9px] text-white/80">
                    <div className="font-semibold text-white">
                      {config.socialProof.reviews[0].name} ({config.socialProof.reviews[0].city})
                    </div>
                    <div className="italic text-white/60 line-clamp-1">
                      "{config.socialProof.reviews[0].comment}"
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-[#111] p-2 text-center text-[9px] font-mono text-white/40 border-t border-white/10">
              © {new Date().getFullYear()} {storeName}. ALL RIGHTS RESERVED.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
