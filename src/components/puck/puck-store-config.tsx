import React from "react";
import type { Config } from "@measured/puck";
import { 
  PuckSpatialProductShowcase, 
  type PuckSpatialProductShowcaseProps 
} from "./PuckSpatialProductShowcase";
import { HeroFloatingStage } from "@/components/storefront-3d/HeroFloatingStage";
import { PBRProductTurntable } from "@/components/storefront-3d/PBRProductTurntable";
import { InteractiveClothTryOn } from "@/components/storefront-3d/InteractiveClothTryOn";
import { ShaderBackdrop } from "@/components/storefront-3d/ShaderBackdrop";
import type {
  HeroFloatingStageProps,
  PBRProductTurntableProps,
  InteractiveClothTryOnProps,
  ShaderBackdropProps,
} from "@/components/storefront-3d/registry";

export type PuckComponents = {
  Hero3D: PuckSpatialProductShowcaseProps;
  HeroFloatingStage: HeroFloatingStageProps;
  PBRProductTurntable: PBRProductTurntableProps;
  InteractiveClothTryOn: InteractiveClothTryOnProps;
  ShaderBackdrop: ShaderBackdropProps;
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
      features?: string[];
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
      label: "3D Spatial Showcase (Legacy)",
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

    HeroFloatingStage: {
      label: "60 FPS 3D Floating Stage",
      fields: {
        headline: { type: "text" },
        subheadline: { type: "textarea" },
        badge: { type: "text" },
        price: { type: "text" },
        ctaText: { type: "text" },
        ctaLink: { type: "text" },
        accentHex: { type: "text" },
        modelUrl: { type: "text" },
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
            { label: "Watch", value: "watch" },
            { label: "Sneaker", value: "sneaker" },
            { label: "Crystal", value: "crystal" },
            { label: "Cube", value: "cube" },
            { label: "Torus", value: "torus" },
          ],
        },
        hdrEnv: {
          type: "select",
          options: [
            { label: "Studio", value: "studio" },
            { label: "City", value: "city" },
            { label: "Sunset", value: "sunset" },
            { label: "Night", value: "night" },
            { label: "Warehouse", value: "warehouse" },
          ],
        },
        cameraOrbitSpeed: { type: "number" },
        floatIntensity: { type: "number" },
      },
      render: (props) => <HeroFloatingStage {...props} />,
    },

    PBRProductTurntable: {
      label: "360° PBR Product Turntable",
      fields: {
        title: { type: "text" },
        subtitle: { type: "text" },
        accentHex: { type: "text" },
        modelUrl: { type: "text" },
        fallbackGeometry: {
          type: "select",
          options: [
            { label: "Watch", value: "watch" },
            { label: "Sneaker", value: "sneaker" },
            { label: "Luxury Ring", value: "ring" },
            { label: "Perfume Bottle", value: "perfume" },
          ],
        },
        lightingPreset: {
          type: "select",
          options: [
            { label: "Cyber Studio", value: "cyber-studio" },
            { label: "Warm Editorial", value: "warm-editorial" },
            { label: "High Contrast", value: "high-contrast" },
            { label: "Neon Glow", value: "neon-glow" },
          ],
        },
        materialRoughness: { type: "number" },
        materialMetalness: { type: "number" },
        autoRotate: {
          type: "radio",
          options: [
            { label: "Enabled", value: true },
            { label: "Disabled", value: false },
          ],
        },
        autoRotateSpeed: { type: "number" },
        enableZoom: {
          type: "radio",
          options: [
            { label: "Yes", value: true },
            { label: "No", value: false },
          ],
        },
        showPedestal: {
          type: "radio",
          options: [
            { label: "Yes", value: true },
            { label: "No", value: false },
          ],
        },
      },
      render: (props) => <PBRProductTurntable {...props} />,
    },

    InteractiveClothTryOn: {
      label: "Interactive Fabric & Cloth Try-On",
      fields: {
        heading: { type: "text" },
        subheading: { type: "text" },
        colorHex: { type: "text" },
        fabricType: {
          type: "select",
          options: [
            { label: "Pure Silk", value: "silk" },
            { label: "Cashmere", value: "cashmere" },
            { label: "Luxury Leather", value: "leather" },
            { label: "Raw Denim", value: "denim" },
            { label: "Technical Nylon", value: "technical-nylon" },
          ],
        },
        windVelocity: { type: "number" },
        roughness: { type: "number" },
        sheenIntensity: { type: "number" },
        allowInteractiveStretch: {
          type: "radio",
          options: [
            { label: "Yes", value: true },
            { label: "No", value: false },
          ],
        },
      },
      render: (props) => <InteractiveClothTryOn {...props} />,
    },

    ShaderBackdrop: {
      label: "Dynamic GPU Shader Backdrop",
      fields: {
        primaryColor: { type: "text" },
        secondaryColor: { type: "text" },
        variant: {
          type: "select",
          options: [
            { label: "Aurora Flow", value: "aurora-flow" },
            { label: "Particle Wave", value: "particle-wave" },
            { label: "Cyber Grid", value: "cyber-grid" },
            { label: "Dark Nebula", value: "dark-nebula" },
          ],
        },
        particleDensity: { type: "number" },
        animationSpeed: { type: "number" },
        interactiveMouseDrift: {
          type: "radio",
          options: [
            { label: "Yes", value: true },
            { label: "No", value: false },
          ],
        },
      },
      render: (props) => <ShaderBackdrop {...props} />,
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
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-bold tracking-tight text-zinc-100">{title || "Catalog"}</h2>
            <span className="text-xs text-zinc-400 uppercase tracking-widest font-mono">Curated Selection</span>
          </div>
          <div
            className="grid gap-6"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {[1, 2, 3].map((i) => (
              <div key={i} className="group relative rounded-2xl bg-[#14141c] border border-zinc-800 p-4 transition-all hover:border-zinc-700">
                <div className="aspect-square w-full rounded-xl bg-zinc-900 mb-4 flex items-center justify-center text-zinc-600 text-xs font-mono">
                  [Product Item #{i}]
                </div>
                <h3 className="text-sm font-semibold text-zinc-200">Signature Piece #{i}</h3>
                <p className="text-xs text-zinc-500 mt-1">Physically-based spatial luxury item.</p>
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-sm font-bold text-emerald-400">$890.00</span>
                  <button className="text-xs px-2.5 py-1 rounded bg-zinc-800 text-zinc-300 hover:bg-zinc-700">
                    Inspect
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ),
    },

    FeatureCallout: {
      label: "Feature Highlight Callout",
      fields: {
        headline: { type: "text" },
        description: { type: "textarea" },
        badge: { type: "text" },
      },
      render: ({ headline, description, badge }) => (
        <section className="py-16 px-4 max-w-5xl mx-auto text-center space-y-4">
          {badge && (
            <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              {badge}
            </span>
          )}
          <h2 className="text-3xl sm:text-4xl font-extrabold text-zinc-100 tracking-tight">
            {headline || "Elevate Your Reality"}
          </h2>
          <p className="text-sm sm:text-base text-zinc-400 max-w-2xl mx-auto leading-relaxed">
            {description || "Designed with immaculate detail to transform modern e-commerce into a spatial experience."}
          </p>
        </section>
      ),
    },

    PricingTable: {
      label: "Pricing Tier Cards",
      fields: {
        title: { type: "text" },
        tiers: {
          type: "array",
          arrayFields: {
            name: { type: "text" },
            price: { type: "text" },
          },
        },
      },
      render: ({ title, tiers = [] }) => (
        <section className="py-16 px-4 max-w-6xl mx-auto space-y-8">
          <h2 className="text-2xl font-bold text-zinc-100 text-center">{title || "Membership & Tiers"}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {(tiers.length > 0
              ? tiers
              : [
                  { name: "Silver Tier", price: "$490" },
                  { name: "Gold Tier", price: "$1,290" },
                  { name: "Obsidian VIP", price: "$3,500" },
                ]
            ).map((t, idx) => (
              <div
                key={idx}
                className="bg-[#14141c] border border-zinc-800 rounded-2xl p-6 flex flex-col justify-between"
              >
                <div>
                  <h3 className="text-lg font-bold text-zinc-200">{t.name}</h3>
                  <div className="text-3xl font-extrabold text-white my-4">{t.price}</div>
                  <ul className="text-xs text-zinc-400 space-y-2 mb-6">
                    <li>• Authenticated Certificate</li>
                    <li>• Dedicated Concierge</li>
                    <li>• Global Insured Transit</li>
                  </ul>
                </div>
                <button
                  className={`w-full py-2 rounded-xl text-xs font-semibold transition-all ${
                    idx === 1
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
