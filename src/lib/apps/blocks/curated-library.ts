export interface CuratedSection {
  id: string;
  name: string;
  category: "hero" | "features" | "testimonials" | "faq" | "trust" | "cta";
  tagline: string;
  puckComponent: {
    type: string;
    props: Record<string, any>;
  };
}

export interface CuratedTemplate {
  id: string;
  slug: string;
  name: string;
  category: "landing" | "launch" | "story" | "faq";
  description: string;
  sectionsCount: number;
  puckData: {
    content: Array<{ type: string; props: Record<string, any> }>;
    root: { props: { title: string } };
  };
}

export const CURATED_SECTIONS: CuratedSection[] = [
  {
    id: "hero-split-minimal",
    name: "Minimal Split Hero",
    category: "hero",
    tagline: "High-contrast split headline with badge and direct CTA button",
    puckComponent: {
      type: "FeatureCallout",
      props: {
        id: "hero_split_minimal",
        badge: "New Release",
        headline: "Engineered for High Performance",
        description: "Minimalist craftsmanship designed for modern commerce. Explore the collection with zero friction.",
      },
    },
  },
  {
    id: "hero-spatial-showcase",
    name: "3D Spatial Product Showcase",
    category: "hero",
    tagline: "Interactive 3D WebGL rotation pedestal for hero products",
    puckComponent: {
      type: "Hero3D",
      props: {
        id: "hero_spatial_block",
        headline: "Precision Spatial Horology",
        subheadline: "Direct WebGL inspection. Examine physical finishes and rotating complications in real time.",
        badge: "Limited Edition",
        price: "$1,850",
        ctaText: "Acquire Now",
        ctaLink: "#order",
        theme: "dark",
        pedestalType: "glass",
        showcaseGeometry: "watch",
        accentColor: "#10b981",
        autoRotateSpeed: 0.8,
        environmentPreset: "studio",
      },
    },
  },
  {
    id: "features-3col-value",
    name: "Three-Column Core Values",
    category: "features",
    tagline: "Tri-card layout highlighting craftsmanship, speed, and durability",
    puckComponent: {
      type: "FeatureCallout",
      props: {
        id: "features_value_tri",
        badge: "Why Axes",
        headline: "Uncompromising Precision and Delivery",
        description: "Built with premium grade components, instant global express shipping, and verifiable warranty support.",
      },
    },
  },
  {
    id: "catalog-featured-grid",
    name: "Curated 3-Column Product Grid",
    category: "features",
    tagline: "Displays active store catalog products in responsive 3-column rows",
    puckComponent: {
      type: "ProductGrid",
      props: {
        id: "catalog_grid_curated",
        title: "Selected Catalog Releases",
        columns: 3,
        showPrice: true,
      },
    },
  },
  {
    id: "faq-accordion-standard",
    name: "Four-Item FAQ Accordion",
    category: "faq",
    tagline: "Clean, accessible collapsible questions addressing shipping, returns, and authenticity",
    puckComponent: {
      type: "FaqAccordion",
      props: {
        id: "faq_standard_block",
        title: "Frequently Asked Questions",
        items: [
          { question: "What are your delivery estimates?", answer: "Orders are processed within 24 hours. Express global shipping delivers in 3-5 business days." },
          { question: "What is your return policy?", answer: "We provide 30-day hassle-free returns on all unopened and original-condition items." },
          { question: "Are payments encrypted and secure?", answer: "Yes, all transactions are processed via PCI-DSS Level 1 certified gateways with AES-256 encryption." },
          { question: "How can I track my shipment?", answer: "You will receive an automated tracking link with live carrier milestones as soon as your parcel departs." },
        ],
      },
    },
  },
  {
    id: "trust-guarantee-bar",
    name: "Four-Point Merchant Assurance Bar",
    category: "trust",
    tagline: "Conversion reassurance highlighting shipping, returns, security, and warranty",
    puckComponent: {
      type: "FeatureCallout",
      props: {
        id: "trust_assurance_bar",
        badge: "Guaranteed Satisfaction",
        headline: "Our Service Commitments",
        description: "Free express shipping over $100 · 30-day return window · Encrypted checkout · 24/7 concierge support.",
      },
    },
  },
  {
    id: "cta-high-impact-banner",
    name: "High-Impact Direct CTA Banner",
    category: "cta",
    tagline: "Conversion closeout banner designed to guide visitors to shop",
    puckComponent: {
      type: "FeatureCallout",
      props: {
        id: "cta_closeout_banner",
        badge: "Exclusive Access",
        headline: "Discover the Autumn/Winter Edit",
        description: "Strictly limited quantities crafted for this season. Reserve yours while availability lasts.",
      },
    },
  },
  {
    id: "footer-clean-brand",
    name: "Minimalist Brand Footer",
    category: "features",
    tagline: "Clean closing footer with copyright and brand identifier",
    puckComponent: {
      type: "FooterSection",
      props: {
        id: "footer_brand_block",
        brandName: "Axes Hub Commerce",
        copyrightText: "© 2026. All rights reserved.",
      },
    },
  },
];

export const CURATED_TEMPLATES: CuratedTemplate[] = [
  {
    id: "template-product-launch",
    slug: "product-launch",
    name: "Product Launch Landing",
    category: "launch",
    description: "Full-page launch sequence with 3D spatial hero, feature breakdowns, product grid, and reassurance FAQ.",
    sectionsCount: 5,
    puckData: {
      content: [
        CURATED_SECTIONS[1].puckComponent, // 3D Hero
        CURATED_SECTIONS[2].puckComponent, // Features
        CURATED_SECTIONS[3].puckComponent, // Product Grid
        CURATED_SECTIONS[4].puckComponent, // FAQ
        CURATED_SECTIONS[7].puckComponent, // Footer
      ],
      root: { props: { title: "Product Launch" } },
    },
  },
  {
    id: "template-brand-story",
    slug: "brand-story",
    name: "Brand Story & Heritage",
    category: "story",
    description: "Editorial layout presenting brand origins, materials, craftsmanship values, and customer assurances.",
    sectionsCount: 4,
    puckData: {
      content: [
        CURATED_SECTIONS[0].puckComponent, // Split Hero
        CURATED_SECTIONS[2].puckComponent, // Features
        CURATED_SECTIONS[5].puckComponent, // Trust
        CURATED_SECTIONS[7].puckComponent, // Footer
      ],
      root: { props: { title: "About Our Brand" } },
    },
  },
  {
    id: "template-help-center",
    slug: "help-center",
    name: "FAQ & Help Center",
    category: "faq",
    description: "Customer service and self-service hub with categorized question accordions and service commitments.",
    sectionsCount: 3,
    puckData: {
      content: [
        CURATED_SECTIONS[0].puckComponent, // Header
        CURATED_SECTIONS[4].puckComponent, // FAQ Accordion
        CURATED_SECTIONS[5].puckComponent, // Trust Guarantees
      ],
      root: { props: { title: "Help & Inquiries" } },
    },
  },
];
