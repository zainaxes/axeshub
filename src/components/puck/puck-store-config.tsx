import React from "react";
import type { Config } from "@measured/puck";
import { 
  PuckSpatialProductShowcase, 
  type PuckSpatialProductShowcaseProps 
} from "./PuckSpatialProductShowcase";

export type PuckComponents = {
  Hero3D: PuckSpatialProductShowcaseProps;
  ProductGrid: {
    title: string;
    columns: number;
    showPrice: boolean;
    category?: string;
  };
  FeatureCallout: {
    headline: string;
    description: string;
    iconName?: string;
    badge?: string;
  };
  PricingTable: {
    title: string;
    tiers: Array<{
      name: string;
      price: string;
      features: string[];
      highlighted?: boolean;
    }>;
  };
  FaqAccordion: {
    title: string;
    items: Array<{ question: string; answer: string }>;
  };
  FooterSection: {
    brandName: string;
    copyrightText: string;
  };
};

export const puckStoreConfig: Config<PuckComponents> = {
  components: {
    Hero3D: {
      label: "3D Spatial Showcase",
      fields: {
        headline: { type: "text" },
        subheadline: { type: "textarea" },
        badge: { type: "text" },
        price: { type: "text" },
        ctaText: { type: "text" },
        ctaLink: { type: "text" },
        theme: {
          type: "select",
          options: [
            { label: "Dark Modern", value: "dark" },
            { label: "Luxury Gold", value: "luxury_gold" },
            { label: "Cyber Neon", value: "cyber_neon" },
            { label: "Minimal Light", value: "minimal_light" },
          ],
        },
        pedestalType: {
          type: "select",
          options: [
            { label: "Glass Pedestal", value: "glass" },
            { label: "Matte Carbon", value: "matte_carbon" },
            { label: "Brushed Gold", value: "brushed_gold" },
            { label: "Obsidian", value: "obsidian" },
          ],
        },
        showcaseGeometry: {
          type: "select",
          options: [
            { label: "Luxury Watch", value: "watch" },
            { label: "Sneaker Edition", value: "sneaker" },
            { label: "Geometric Crystal", value: "crystal" },
            { label: "Minimal Cube", value: "cube" },
            { label: "Torus Sculpture", value: "torus" },
          ],
        },
        accentColor: { type: "text" },
        autoRotateSpeed: { type: "number" },
        environmentPreset: {
          type: "select",
          options: [
            { label: "Studio Lighting", value: "studio" },
            { label: "City Skylight", value: "city" },
            { label: "Warm Sunset", value: "sunset" },
            { label: "Night Ambient", value: "night" },
          ],
        },
      },
      render: (props) => <PuckSpatialProductShowcase {...props} />,
    },

    ProductGrid: {
      label: "Product Catalog Grid",
      fields: {
        title: { type: "text" },
        columns: { type: "number" },
        showPrice: {
          type: "radio",
          options: [
            { label: "Yes", value: true },
            { label: "No", value: false },
          ],
        },
        category: { type: "text" },
      },
      render: ({ title, columns = 3 }) => (
        <section className="py-12 px-4 max-w-7xl mx-auto">
          <h2 className="text-2xl font-bold text-zinc-100 mb-8">{title || "Featured Catalog"}</h2>
          <div
            className="grid gap-6"
            style={{
              gridTemplateColumns: `repeat(${Math.min(Math.max(columns, 1), 4)}, minmax(0, 1fr))`,
            }}
          >
            {[1, 2, 3, 4, 5, 6].slice(0, columns * 2).map((idx) => (
              <div
                key={idx}
                className="bg-[#181820] border border-zinc-800 rounded-xl p-4 flex flex-col justify-between hover:border-zinc-700 transition-colors"
              >
                <div className="aspect-square bg-zinc-900 rounded-lg mb-3 flex items-center justify-center text-zinc-600 font-mono text-xs">
                  Product Image #{idx}
                </div>
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-zinc-200">Catalog Item {idx}</div>
                  <div className="text-xs text-zinc-400 font-mono">$199.00</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ),
    },

    FeatureCallout: {
      label: "Feature Callout",
      fields: {
        headline: { type: "text" },
        description: { type: "textarea" },
        badge: { type: "text" },
      },
      render: ({ headline, description, badge }) => (
        <section className="py-16 px-4 max-w-5xl mx-auto text-center space-y-4">
          {badge && (
            <span className="px-3 py-1 rounded-full text-xs font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
              {badge}
            </span>
          )}
          <h2 className="text-3xl font-bold text-zinc-100">{headline || "Engineered for Excellence"}</h2>
          <p className="text-zinc-400 text-sm max-w-2xl mx-auto">{description || "Discover seamless shopping."}</p>
        </section>
      ),
    },

    PricingTable: {
      label: "Pricing Table",
      fields: {
        title: { type: "text" },
        tiers: {
          type: "array",
          arrayFields: {
            name: { type: "text" },
            price: { type: "text" },
            features: { type: "array", arrayFields: { feature: { type: "text" } } } as any,
          },
        },
      },
      render: ({ title, tiers = [] }) => (
        <section className="py-16 px-4 max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-center text-zinc-100 mb-10">{title || "Transparent Pricing"}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {(tiers.length > 0
              ? tiers
              : [
                  { name: "Starter", price: "$29" },
                  { name: "Pro", price: "$79", highlighted: true },
                  { name: "Enterprise", price: "$199" },
                ]
            ).map((t: any, idx: number) => (
              <div
                key={idx}
                className={`p-6 rounded-2xl border ${
                  t.highlighted
                    ? "bg-[#1f1d2b] border-emerald-500/50 shadow-xl"
                    : "bg-[#181820] border-zinc-800"
                } flex flex-col justify-between`}
              >
                <div>
                  <h3 className="text-lg font-semibold text-zinc-100">{t.name}</h3>
                  <div className="text-3xl font-bold font-mono text-white mt-2 mb-4">{t.price}</div>
                </div>
                <button
                  type="button"
                  className={`w-full py-2.5 rounded-lg text-xs font-semibold ${
                    t.highlighted
                      ? "bg-emerald-500 text-black hover:bg-emerald-400"
                      : "bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
                  }`}
                >
                  Choose {t.name}
                </button>
              </div>
            ))}
          </div>
        </section>
      ),
    },

    FaqAccordion: {
      label: "FAQ Accordion",
      fields: {
        title: { type: "text" },
        items: {
          type: "array",
          arrayFields: {
            question: { type: "text" },
            answer: { type: "textarea" },
          },
        },
      },
      render: ({ title, items = [] }) => (
        <section className="py-16 px-4 max-w-3xl mx-auto space-y-6">
          <h2 className="text-2xl font-bold text-zinc-100 text-center">{title || "Frequently Asked Questions"}</h2>
          <div className="space-y-3">
            {(items.length > 0
              ? items
              : [
                  { question: "What are your shipping times?", answer: "We deliver globally within 3-5 business days." },
                  { question: "What is your refund policy?", answer: "30-day money-back guarantee on all orders." },
                ]
            ).map((item, idx) => (
              <div key={idx} className="bg-[#181820] border border-zinc-800 rounded-xl p-4">
                <h4 className="text-sm font-semibold text-zinc-200 mb-1">{item.question}</h4>
                <p className="text-xs text-zinc-400">{item.answer}</p>
              </div>
            ))}
          </div>
        </section>
      ),
    },

    FooterSection: {
      label: "Storefront Footer",
      fields: {
        brandName: { type: "text" },
        copyrightText: { type: "text" },
      },
      render: ({ brandName = "Axes Hub Store", copyrightText = "© 2026. All rights reserved." }) => (
        <footer className="py-8 px-4 border-t border-zinc-800 bg-[#0d0d12] text-center text-xs text-zinc-500">
          <p className="font-semibold text-zinc-400">{brandName}</p>
          <p className="mt-1">{copyrightText}</p>
        </footer>
      ),
    },
  },
};
