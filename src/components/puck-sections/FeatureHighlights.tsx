"use client";

import React from "react";
import { ShieldCheck, Truck, RefreshCw, Headphones } from "lucide-react";

interface FeaturePill {
  title: string;
  description: string;
  icon?: "shipping" | "shield" | "returns" | "support";
}

interface FeatureHighlightsProps {
  heading?: string;
  features?: FeaturePill[];
}

const DEFAULT_FEATURES: FeaturePill[] = [
  {
    title: "Worldwide Express Shipping",
    description: "Fully tracked DHL & FedEx delivery dispatched in 24 hours.",
    icon: "shipping",
  },
  {
    title: "Verified Authenticity",
    description: "Every item certified and quality assured prior to dispatch.",
    icon: "shield",
  },
  {
    title: "Seamless 14-Day Returns",
    description: "Hassle-free exchanges and instant refunds on all standard orders.",
    icon: "returns",
  },
  {
    title: "Dedicated Concierge",
    description: "Direct assistance available 24/7 via chat and email.",
    icon: "support",
  },
];

export function FeatureHighlights({
  heading = "The Standard of Service",
  features = DEFAULT_FEATURES,
}: FeatureHighlightsProps) {
  const displayFeatures = features && features.length > 0 ? features : DEFAULT_FEATURES;

  function renderIcon(icon?: string) {
    switch (icon) {
      case "shipping":
        return <Truck className="w-5 h-5 text-black" />;
      case "shield":
        return <ShieldCheck className="w-5 h-5 text-black" />;
      case "returns":
        return <RefreshCw className="w-5 h-5 text-black" />;
      default:
        return <Headphones className="w-5 h-5 text-black" />;
    }
  }

  return (
    <section className="w-full bg-white py-14 px-4 sm:px-8 border-b border-[#E5E5E5]/40">
      <div className="max-w-6xl mx-auto space-y-8">
        {heading && (
          <h3 className="text-center text-xs uppercase tracking-widest font-mono text-[#737373] font-semibold">
            {heading}
          </h3>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {displayFeatures.map((f, i) => (
            <div
              key={i}
              className="bg-[#eae6ef] p-5 rounded-xl border border-[#E5E5E5]/50 space-y-2.5 flex flex-col justify-between"
            >
              <div className="h-9 w-9 rounded-lg bg-[#F5F5F5] flex items-center justify-center">
                {renderIcon(f.icon)}
              </div>
              <div>
                <h4 className="text-xs font-bold text-[#000000]">{f.title}</h4>
                <p className="text-[11px] text-[#737373] mt-1 leading-relaxed">
                  {f.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
