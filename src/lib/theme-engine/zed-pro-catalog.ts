import { PublicProduct } from "@/lib/types";

export interface ZedProItemMeta {
  fabricDetails: string[];
  shippingNotice: string;
  sizingTitle: string;
  isSoldOut?: boolean;
}

export const ZED_PRO_DEFAULT_PRODUCTS: (PublicProduct & { meta?: ZedProItemMeta })[] = [
  {
    id: "zp-1",
    name: "11_11 Crew Sweatshirt",
    slug: "11-11-crew-sweatshirt",
    description:
      "A heavyweight architectural crewneck engineered with structured shoulder drops and subtle 3D typographic relief. Produced in limited runs in Portugal using ring compact spun organic cotton.",
    overview: "Heavyweight 500gsm organic cotton · Relaxed boxy drape · Double-needle coverstitched collar · Pre-shrunk finish",
    productCare: "Machine wash cold with like colors. Do not bleach. Lay flat to dry. Cool iron if needed.",
    price: 77.0,
    salePrice: null,
    stock: 18,
    status: "published",
    category: null,
    images: [
      {
        id: "img-1-front",
        url: "https://images.unsplash.com/photo-1578587018452-892bacefd3f2?q=80&w=900&auto=format&fit=crop",
        altText: "11_11 Crew Sweatshirt Front",
        sortOrder: 0,
      },
      {
        id: "img-1-back",
        url: "https://images.unsplash.com/photo-1509631179647-0177331693ae?q=80&w=900&auto=format&fit=crop",
        altText: "11_11 Crew Sweatshirt Back View",
        sortOrder: 1,
      },
    ],
    variants: [
      { id: "v-xs", name: "XS", stock: 5 },
      { id: "v-s", name: "S", stock: 10 },
      { id: "v-m", name: "M", stock: 12 },
      { id: "v-l", name: "L", stock: 8 },
      { id: "v-xl", name: "XL", stock: 6 },
      { id: "v-2xl", name: "2XL", stock: 2 },
    ],
    meta: {
      fabricDetails: [
        "A premium essential, refined to its core. The 11_11 Crew Sweatshirt is crafted in Europe from heavyweight 500gsm organic cotton, delivering a structured silhouette with a soft, elevated finish.",
        "Made using ring compact spun, long staple cotton, it offers superior durability, smoothness, and long-lasting shape retention. Designed with a modern relaxed fit and fully produced in Portugal, it reflects a commitment to craftsmanship, quality, and timeless design.",
      ],
      shippingNotice: "Due to high demand please allow 7 weeks for your order to arrive.",
      sizingTitle: "Sweatshirt Sizing",
    },
  },
  {
    id: "zp-2",
    name: "Research Preview Hoodie",
    slug: "research-preview-hoodie",
    description:
      "Sculpted heavyweight fleece hoodie featuring custom burst typography on the reverse face and a double-layered hood without drawstrings.",
    overview: "European heavyweight 520gsm combed fleece · Boxy tailored silhouette · Custom typographic screenprint",
    productCare: "Wash inside out at 30°C. Gentle cycle. Do not tumble dry.",
    price: 94.0,
    salePrice: null,
    stock: 14,
    status: "published",
    category: null,
    images: [
      {
        id: "img-2-front",
        url: "https://images.unsplash.com/photo-1556905055-8f358a7a47b2?q=80&w=900&auto=format&fit=crop",
        altText: "Research Preview Hoodie Front",
        sortOrder: 0,
      },
      {
        id: "img-2-back",
        url: "https://images.unsplash.com/photo-1509967419530-da38b4704bc6?q=80&w=900&auto=format&fit=crop",
        altText: "Research Preview Hoodie Back",
        sortOrder: 1,
      },
    ],
    variants: [
      { id: "v-xs", name: "XS", stock: 4 },
      { id: "v-s", name: "S", stock: 8 },
      { id: "v-m", name: "M", stock: 15 },
      { id: "v-l", name: "L", stock: 10 },
      { id: "v-xl", name: "XL", stock: 5 },
      { id: "v-2xl", name: "2XL", stock: 3 },
    ],
    meta: {
      fabricDetails: [
        "Crafted with extreme density fleece, the Research Preview Hoodie embodies studio technical prototyping. Every seam is reinforced with double-thread chainstitching.",
        "Milled from combed long-staple cotton in Guimarães, Portugal with a brushed interior for ultimate tactile comfort.",
      ],
      shippingNotice: "Due to high demand please allow 7 weeks for your order to arrive.",
      sizingTitle: "Hoodie Sizing",
    },
  },
  {
    id: "zp-3",
    name: "Core Crew Sweatshirt",
    slug: "core-crew-sweatshirt",
    description:
      "Minimalist stone oatmeal crewneck crafted for daily rotation. Clean chest typography and ribbed micro-cuffs.",
    overview: "460gsm loopback French terry · Neutral stone tint · Garment-dyed for ultra-soft hand feel",
    productCare: "Machine wash cold with mild detergent. Hang to dry in shade.",
    price: 69.0,
    salePrice: null,
    stock: 22,
    status: "published",
    category: null,
    images: [
      {
        id: "img-3-front",
        url: "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?q=80&w=900&auto=format&fit=crop",
        altText: "Core Crew Sweatshirt Front",
        sortOrder: 0,
      },
      {
        id: "img-3-back",
        url: "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?q=80&w=900&auto=format&fit=crop",
        altText: "Core Crew Sweatshirt Back",
        sortOrder: 1,
      },
    ],
    variants: [
      { id: "v-xs", name: "XS", stock: 6 },
      { id: "v-s", name: "S", stock: 12 },
      { id: "v-m", name: "M", stock: 18 },
      { id: "v-l", name: "L", stock: 10 },
      { id: "v-xl", name: "XL", stock: 4 },
      { id: "v-2xl", name: "2XL", stock: 2 },
    ],
    meta: {
      fabricDetails: [
        "The Core Crew Sweatshirt represents our purest baseline piece. Unfussy geometry, balanced proportions, and a structured drape that stays true wash after wash.",
        "Dyed with low-impact certified pigment dyes to preserve the natural softness of unfiltered organic cotton fibers.",
      ],
      shippingNotice: "Due to high demand please allow 7 weeks for your order to arrive.",
      sizingTitle: "Sweatshirt Sizing",
    },
  },
  {
    id: "zp-4",
    name: "Wave Hoodie",
    slug: "wave-hoodie",
    description:
      "Off-white heavyweight luxury hoodie with cobalt blue sculptural typography across the chest and back panel.",
    overview: "500gsm brushed cotton fleece · Double thickness crossover hood · Cobalt blue puff silicone ink",
    productCare: "Machine wash delicate inside out. Do not tumble dry.",
    price: 88.0,
    salePrice: null,
    stock: 16,
    status: "published",
    category: null,
    images: [
      {
        id: "img-4-front",
        url: "https://images.unsplash.com/photo-1509967419530-da38b4704bc6?q=80&w=900&auto=format&fit=crop",
        altText: "Wave Hoodie Front",
        sortOrder: 0,
      },
      {
        id: "img-4-back",
        url: "https://images.unsplash.com/photo-1556905055-8f358a7a47b2?q=80&w=900&auto=format&fit=crop",
        altText: "Wave Hoodie Back",
        sortOrder: 1,
      },
    ],
    variants: [
      { id: "v-xs", name: "XS", stock: 3 },
      { id: "v-s", name: "S", stock: 9 },
      { id: "v-m", name: "M", stock: 14 },
      { id: "v-l", name: "L", stock: 11 },
      { id: "v-xl", name: "XL", stock: 7 },
      { id: "v-2xl", name: "2XL", stock: 2 },
    ],
    meta: {
      fabricDetails: [
        "A premium essential, refined to its core. The Wave Hoodie is crafted in Europe from heavyweight 500gsm organic cotton, delivering a structured silhouette with a soft, elevated finish.",
        "Made using ring compact spun, long staple cotton, it offers superior durability, smoothness, and long-lasting shape retention. Designed with a modern relaxed fit and fully produced in Portugal, it reflects a commitment to craftsmanship, quality, and timeless design.",
      ],
      shippingNotice: "Due to high demand please allow 7 weeks for your order to arrive.",
      sizingTitle: "Hoodie Sizing",
    },
  },
  {
    id: "zp-5",
    name: "Kinetic Tee",
    slug: "kinetic-tee",
    description:
      "A premium essential, refined to its core. Crafted in Europe from heavyweight 270gsm organic cotton, delivering a structured silhouette with a soft, elevated finish.",
    overview: "270gsm heavyweight organic jersey · Relaxed drop-shoulder fit · Sonic wave back print",
    productCare: "Machine wash cold inside out. Tumble dry delicate or hang dry.",
    price: 48.0,
    salePrice: null,
    stock: 35,
    status: "published",
    category: null,
    images: [
      {
        id: "img-5-front",
        url: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?q=80&w=900&auto=format&fit=crop",
        altText: "Kinetic Tee Front",
        sortOrder: 0,
      },
      {
        id: "img-5-back",
        url: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?q=80&w=900&auto=format&fit=crop",
        altText: "Kinetic Tee Back Wave Pattern",
        sortOrder: 1,
      },
    ],
    variants: [
      { id: "v-xs", name: "XS", stock: 6 },
      { id: "v-s", name: "S", stock: 15 },
      { id: "v-m", name: "M", stock: 25 },
      { id: "v-l", name: "L", stock: 18 },
      { id: "v-xl", name: "XL", stock: 10 },
      { id: "v-2xl", name: "2XL", stock: 4 },
    ],
    meta: {
      fabricDetails: [
        "A premium essential, refined to its core. The ElevenLabs Kinetic Tee is crafted in Europe from heavyweight 270gsm organic cotton, delivering a structured silhouette with a soft, elevated finish.",
        "Made using ring compact spun, long staple cotton, it offers superior durability, smoothness, and long-lasting shape retention. Designed with a modern relaxed fit and fully produced in Portugal, it reflects a commitment to craftsmanship, quality, and timeless design.",
      ],
      shippingNotice: "Due to high demand please allow 7 weeks for your order to arrive.",
      sizingTitle: "Tee Sizing",
    },
  },
  {
    id: "zp-6",
    name: "Research Preview Cap",
    slug: "research-preview-cap",
    description:
      "Washed vintage burgundy twill 6-panel unstructured baseball cap with embroidered lettering and antique brass closure.",
    overview: "100% enzyme-washed cotton twill · Embroidered archival front logo · Adjustable strapback with brass clasp",
    productCare: "Spot clean only with cold water and mild soap.",
    price: 38.0,
    salePrice: null,
    stock: 0,
    status: "published",
    category: null,
    images: [
      {
        id: "img-6-front",
        url: "https://images.unsplash.com/photo-1588850561407-ed78c282e89b?q=80&w=900&auto=format&fit=crop",
        altText: "Research Preview Cap Front",
        sortOrder: 0,
      },
      {
        id: "img-6-back",
        url: "https://images.unsplash.com/photo-1575428652377-a2d80e2277fc?q=80&w=900&auto=format&fit=crop",
        altText: "Research Preview Cap Back Strap",
        sortOrder: 1,
      },
    ],
    variants: [{ id: "v-os", name: "One Size", stock: 0 }],
    meta: {
      fabricDetails: [
        "Vintage stone enzyme wash gives this cap an authentic lived-in patina from day one.",
        "Unstructured low-profile crown tailored for timeless casual comfort.",
      ],
      shippingNotice: "Sold out. Sign up for next release notifications.",
      sizingTitle: "Cap Sizing",
      isSoldOut: true,
    },
  },
  {
    id: "zp-7",
    name: "Studio Tote Bag",
    slug: "studio-tote-bag",
    description:
      "Heavyweight 16oz obsidian black canvas utility tote featuring sonic grid typography, reinforced handles, and internal pocket.",
    overview: "16oz organic canvas · Reinforced bar-tack stitching · 18L carrying volume",
    productCare: "Wipe with damp cloth. Do not soak.",
    price: 32.0,
    salePrice: null,
    stock: 24,
    status: "published",
    category: null,
    images: [
      {
        id: "img-7-front",
        url: "https://images.unsplash.com/photo-1544816155-12df9643f363?q=80&w=900&auto=format&fit=crop",
        altText: "Studio Tote Bag Front",
        sortOrder: 0,
      },
      {
        id: "img-7-back",
        url: "https://images.unsplash.com/photo-1597484661643-2f5fef640dd1?q=80&w=900&auto=format&fit=crop",
        altText: "Studio Tote Bag Detail",
        sortOrder: 1,
      },
    ],
    variants: [{ id: "v-os", name: "One Size", stock: 24 }],
    meta: {
      fabricDetails: [
        "Engineered for daily transport with dual-length handles allowing hand-carry or shoulder-sling.",
        "Internal zip compartment accommodates devices up to 14 inches.",
      ],
      shippingNotice: "In stock. Ready for immediate dispatch.",
      sizingTitle: "Accessory Specs",
    },
  },
  {
    id: "zp-8",
    name: "Hydration Flask",
    slug: "hydration-flask",
    description:
      "Wide-mouth 32oz vacuum insulated matte flask with high-contrast architectural time markings.",
    overview: "18/8 food-grade stainless steel · Keeps cold for 24h · BPA-free leakproof loop cap",
    productCare: "Hand wash recommended. Do not microwave.",
    price: 42.0,
    salePrice: null,
    stock: 19,
    status: "published",
    category: null,
    images: [
      {
        id: "img-8-front",
        url: "https://images.unsplash.com/photo-1602143407151-7111542de6e8?q=80&w=900&auto=format&fit=crop",
        altText: "Hydration Flask Front",
        sortOrder: 0,
      },
      {
        id: "img-8-back",
        url: "https://images.unsplash.com/photo-1544816155-12df9643f363?q=80&w=900&auto=format&fit=crop",
        altText: "Hydration Flask Detail",
        sortOrder: 1,
      },
    ],
    variants: [{ id: "v-32oz", name: "32oz (950ml)", stock: 19 }],
    meta: {
      fabricDetails: [
        "Double-wall vacuum insulation prevents condensation and preserves liquid temperature throughout arduous studio shifts.",
        "Powder-coat matte finish for anti-slip grip.",
      ],
      shippingNotice: "Dispatches within 48 hours.",
      sizingTitle: "Capacity Guide",
    },
  },
  {
    id: "zp-9",
    name: "Signature Cobalt Tee",
    slug: "signature-cobalt-tee",
    description:
      "Vibrant cobalt blue luxury jersey tee with micro chest branding and wide neckband ribbing.",
    overview: "260gsm organic jersey · Pigment dyed deep cobalt · Blind-stitch hem",
    productCare: "Wash with similar darks cold. Hang dry.",
    price: 44.0,
    salePrice: null,
    stock: 28,
    status: "published",
    category: null,
    images: [
      {
        id: "img-9-front",
        url: "https://images.unsplash.com/photo-1581655353564-df123a1eb820?q=80&w=900&auto=format&fit=crop",
        altText: "Signature Cobalt Tee Front",
        sortOrder: 0,
      },
      {
        id: "img-9-back",
        url: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?q=80&w=900&auto=format&fit=crop",
        altText: "Signature Cobalt Tee Back",
        sortOrder: 1,
      },
    ],
    variants: [
      { id: "v-xs", name: "XS", stock: 4 },
      { id: "v-s", name: "S", stock: 10 },
      { id: "v-m", name: "M", stock: 18 },
      { id: "v-l", name: "L", stock: 12 },
      { id: "v-xl", name: "XL", stock: 6 },
    ],
    meta: {
      fabricDetails: [
        "Heavyweight hand feel that provides structure without stiffness. Cut for a relaxed silhouette.",
        "Color-fast reactive dye formulation engineered to resist fading through dozens of washes.",
      ],
      shippingNotice: "Due to high demand please allow 7 weeks for your order to arrive.",
      sizingTitle: "Tee Sizing",
    },
  },
  {
    id: "zp-10",
    name: "Archival White Tee",
    slug: "archival-white-tee",
    description:
      "Crisp optical white heavyweight tee with clean center-back typographic identity.",
    overview: "280gsm dense organic cotton · High-collar rib · Boxy silhouette",
    productCare: "Machine wash warm. Non-chlorine bleach when needed. Tumble dry medium.",
    price: 46.0,
    salePrice: null,
    stock: 30,
    status: "published",
    category: null,
    images: [
      {
        id: "img-10-front",
        url: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?q=80&w=900&auto=format&fit=crop",
        altText: "Archival White Tee Front",
        sortOrder: 0,
      },
      {
        id: "img-10-back",
        url: "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?q=80&w=900&auto=format&fit=crop",
        altText: "Archival White Tee Back",
        sortOrder: 1,
      },
    ],
    variants: [
      { id: "v-xs", name: "XS", stock: 5 },
      { id: "v-s", name: "S", stock: 14 },
      { id: "v-m", name: "M", stock: 20 },
      { id: "v-l", name: "L", stock: 16 },
      { id: "v-xl", name: "XL", stock: 8 },
    ],
    meta: {
      fabricDetails: [
        "The ultimate white tee. Substantial density that guarantees complete opacity and an architectural drape.",
        "Combed long staple yarns produce an ultra-smooth surface for supreme day-long wear.",
      ],
      shippingNotice: "Due to high demand please allow 7 weeks for your order to arrive.",
      sizingTitle: "Tee Sizing",
    },
  },
  {
    id: "zp-11",
    name: "Circuit Long Sleeve",
    slug: "circuit-long-sleeve",
    description:
      "Technical deep navy long sleeve with isometric schematics on the sleeve prints and heavyweight ribbing.",
    overview: "300gsm combed cotton jersey · Ribbed cuffs and collar · Discharge screen printed sleeve graphics",
    productCare: "Machine wash cold with like colors. Line dry recommended.",
    price: 58.0,
    salePrice: null,
    stock: 15,
    status: "published",
    category: null,
    images: [
      {
        id: "img-11-front",
        url: "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?q=80&w=900&auto=format&fit=crop",
        altText: "Circuit Long Sleeve Front",
        sortOrder: 0,
      },
      {
        id: "img-11-back",
        url: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?q=80&w=900&auto=format&fit=crop",
        altText: "Circuit Long Sleeve Back",
        sortOrder: 1,
      },
    ],
    variants: [
      { id: "v-xs", name: "XS", stock: 3 },
      { id: "v-s", name: "S", stock: 8 },
      { id: "v-m", name: "M", stock: 12 },
      { id: "v-l", name: "L", stock: 9 },
      { id: "v-xl", name: "XL", stock: 4 },
    ],
    meta: {
      fabricDetails: [
        "Engineered for transitional climates with dense interlock knitting that resists chill while remaining breathable.",
        "Custom sleeve artwork cured with water-based discharge inks for a soft zero-hand feel.",
      ],
      shippingNotice: "Due to high demand please allow 7 weeks for your order to arrive.",
      sizingTitle: "Long Sleeve Sizing",
    },
  },
  {
    id: "zp-12",
    name: "Monochrome Dad Cap",
    slug: "monochrome-dad-cap",
    description:
      "Washed charcoal black twill cap with ton-sur-ton embroidery and curved brim silhouette.",
    overview: "Garment-washed cotton twill · Tonal embroidery · Antiqued metal slider",
    productCare: "Hand wash cold. Shape and air dry.",
    price: 36.0,
    salePrice: null,
    stock: 17,
    status: "published",
    category: null,
    images: [
      {
        id: "img-12-front",
        url: "https://images.unsplash.com/photo-1588850561407-ed78c282e89b?q=80&w=900&auto=format&fit=crop",
        altText: "Monochrome Dad Cap Front",
        sortOrder: 0,
      },
      {
        id: "img-12-back",
        url: "https://images.unsplash.com/photo-1575428652377-a2d80e2277fc?q=80&w=900&auto=format&fit=crop",
        altText: "Monochrome Dad Cap Detail",
        sortOrder: 1,
      },
    ],
    variants: [{ id: "v-os", name: "One Size", stock: 17 }],
    meta: {
      fabricDetails: [
        "Subtle tonal branding offers refined understatement suitable for everyday urban commute.",
        "Pre-curved bill with interior moisture-wicking sweatband.",
      ],
      shippingNotice: "Dispatches within 48 hours.",
      sizingTitle: "Cap Sizing",
    },
  },
];
