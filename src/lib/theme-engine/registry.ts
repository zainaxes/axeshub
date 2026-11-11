/**
 * Axes Hub SECTION & BLOCK REGISTRY
 * 
 * Formal definitions for all production sections and blocks supported by Axes Hub themes.
 */

import { SectionDefinition } from "./types";

export const SECTION_REGISTRY: Record<string, SectionDefinition> = {
  // ─────────────────────────────────────────────────────────────
  // 1. HEADER & NAVIGATION
  // ─────────────────────────────────────────────────────────────
  "announcement-bar": {
    type: "announcement-bar",
    name: "Announcement Bar",
    category: "header",
    description: "Top-level promotional or informational message strip.",
    settings: [
      { id: "text", type: "text", label: "Announcement Text", default: "COMPLIMENTARY EXPRESS DELIVERY ON ORDERS OVER PKR 3,000 // CASH ON DELIVERY AVAILABLE" },
      { id: "linkUrl", type: "text", label: "Link URL", default: "/collections" },
      { id: "bgColor", type: "color", label: "Background Color", default: "#0f172a" },
      { id: "textColor", type: "color", label: "Text Color", default: "#f8fafc" },
      { id: "showCloseButton", type: "toggle", label: "Dismissable", default: false },
    ],
  },

  "main-header": {
    type: "main-header",
    name: "Store Header",
    category: "header",
    description: "Primary store navigation, brand mark, search, and cart drawer trigger.",
    settings: [
      { id: "layout", type: "select", label: "Logo Position", default: "left", options: [{ label: "Logo Left / Nav Center", value: "left" }, { label: "Logo Center / Nav Split", value: "center" }, { label: "Minimal Inline", value: "minimal" }] },
      { id: "isSticky", type: "toggle", label: "Sticky on Scroll", default: true },
      { id: "enableSearch", type: "toggle", label: "Show Search Bar", default: true },
      { id: "enableCartDrawer", type: "toggle", label: "Slide-Out Cart Drawer", default: true },
      { id: "navLinks", type: "textarea", label: "Menu Items (comma-separated)", default: "Home, Catalogue, New Drops, Best Sellers, About" },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  // 2. HERO SECTIONS
  // ─────────────────────────────────────────────────────────────
  "hero-full-bleed": {
    type: "hero-full-bleed",
    name: "Full-Bleed Editorial Hero",
    category: "hero",
    description: "High-impact cinematic image with overlaid typography and primary/secondary CTAs.",
    settings: [
      { id: "eyebrow", type: "text", label: "Eyebrow Tagline", default: "AUTUMN / WINTER 2026 DROP" },
      { id: "heading", type: "text", label: "Heading Line", default: "Architectural Caliber Silhouettes" },
      { id: "subheading", type: "textarea", label: "Description", default: "Engineered heavyweight fabrics and calibrated tailoring. Every piece is crafted for permanent rotation." },
      { id: "desktopImage", type: "image", label: "Desktop Image URL", default: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=1600&auto=format&fit=crop" },
      { id: "mobileImage", type: "image", label: "Mobile Image URL (Optional)", default: "" },
      { id: "height", type: "select", label: "Hero Height", default: "large", options: [{ label: "Full Viewport (100vh)", value: "screen" }, { label: "Large (720px)", value: "large" }, { label: "Medium (540px)", value: "medium" }] },
      { id: "textAlignment", type: "select", label: "Text Alignment", default: "center", options: [{ label: "Left Aligned", value: "left" }, { label: "Center Aligned", value: "center" }, { label: "Right Aligned", value: "right" }] },
      { id: "overlayStrength", type: "range", label: "Dark Overlay (%)", default: 45, min: 0, max: 90, step: 5 },
      { id: "primaryCtaText", type: "text", label: "Primary Button Text", default: "Shop New Collection" },
      { id: "primaryCtaLink", type: "text", label: "Primary Button Link", default: "#catalog" },
      { id: "secondaryCtaText", type: "text", label: "Secondary Button Text", default: "Explore New Drops →" },
      { id: "secondaryCtaLink", type: "text", label: "Secondary Button Link", default: "/new-drops" },
    ],
  },

  "hero-split": {
    type: "hero-split",
    name: "Editorial Split Hero",
    category: "hero",
    description: "Side-by-side asymmetric layout with editorial copy on one side and showcase visual on the other.",
    settings: [
      { id: "eyebrow", type: "text", label: "Category / Label", default: "LIMITED DROP PIECE" },
      { id: "heading", type: "text", label: "Title", default: "Engineered For The Everyday Merchant" },
      { id: "bodyText", type: "textarea", label: "Body Copy", default: "Crafted without compromise. Direct courier integration and instant WhatsApp styling on demand." },
      { id: "imageSide", type: "select", label: "Image Position", default: "right", options: [{ label: "Image Right / Text Left", value: "right" }, { label: "Image Left / Text Right", value: "left" }] },
      { id: "imageUrl", type: "image", label: "Showcase Image", default: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=80&w=1200&auto=format&fit=crop" },
      { id: "ctaText", type: "text", label: "Action Button", default: "Discover The Drop" },
      { id: "ctaLink", type: "text", label: "Action Link", default: "#catalog" },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  // 3. MERCHANDISING
  // ─────────────────────────────────────────────────────────────
  "featured-collection": {
    type: "featured-collection",
    name: "Featured Collection Grid",
    category: "merchandising",
    description: "Grid of real store products from a selected collection or all active inventory.",
    settings: [
      { id: "heading", type: "text", label: "Section Title", default: "Featured Arrivals" },
      { id: "subheading", type: "text", label: "Subtitle", default: "Carefully curated pieces ready for immediate dispatch." },
      { id: "collectionId", type: "collection", label: "Source Collection", default: "all" },
      { id: "productLimit", type: "range", label: "Product Limit", default: 8, min: 4, max: 24, step: 2 },
      { id: "columnsDesktop", type: "select", label: "Desktop Columns", default: "4", options: [{ label: "3 Columns", value: "3" }, { label: "4 Columns", value: "4" }, { label: "5 Columns", value: "5" }] },
      { id: "showQuickAdd", type: "toggle", label: "Show Quick Add", default: true },
      { id: "showSaleBadges", type: "toggle", label: "Show Discount Badges", default: true },
    ],
  },

  "product-spotlight": {
    type: "product-spotlight",
    name: "Single Product Spotlight",
    category: "merchandising",
    description: "Deep-dive feature on a flagship signature product with buy controls.",
    settings: [
      { id: "badge", type: "text", label: "Spotlight Tag", default: "FLAGSHIP RELEASE" },
      { id: "productId", type: "product", label: "Selected Product", default: "" },
      { id: "customTitle", type: "text", label: "Custom Override Title (Optional)", default: "" },
      { id: "customDescription", type: "textarea", label: "Custom Story (Optional)", default: "" },
      { id: "showVariants", type: "toggle", label: "Show Size/Color Options", default: true },
    ],
  },

  "new-drops-section": {
    type: "new-drops-section",
    name: "Dynamic New Drops Showcase",
    category: "merchandising",
    description: "Automatically pulls products launched within the last 30 days.",
    settings: [
      { id: "heading", type: "text", label: "Section Title", default: "Latest Drops" },
      { id: "subheading", type: "text", label: "Subtitle", default: "Products released in the last 30 days." },
      { id: "daysWindow", type: "range", label: "Days Window", default: 30, min: 7, max: 90, step: 7 },
      { id: "limit", type: "range", label: "Max Items", default: 6, min: 3, max: 12, step: 3 },
      { id: "viewAllLink", type: "text", label: "View All Route", default: "/new-drops" },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  // 4. COLLECTIONS / CATEGORIES
  // ─────────────────────────────────────────────────────────────
  "collection-list": {
    type: "collection-list",
    name: "Collection Cards & Categories",
    category: "collections",
    description: "Visual navigation tiles for browsing by category or collection.",
    settings: [
      { id: "heading", type: "text", label: "Heading", default: "Shop by Category" },
      { id: "subheading", type: "text", label: "Subtitle", default: "Find precisely what you are searching for." },
      { id: "cardStyle", type: "select", label: "Card Style", default: "overlay", options: [{ label: "Text Below Image", value: "standard" }, { label: "Text Over Image", value: "overlay" }, { label: "Minimal Circular", value: "circle" }] },
      { id: "columns", type: "select", label: "Columns", default: "4", options: [{ label: "3 Columns", value: "3" }, { label: "4 Columns", value: "4" }, { label: "6 Columns", value: "6" }] },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  // 5. EDITORIAL & BRAND STORY
  // ─────────────────────────────────────────────────────────────
  "image-with-text": {
    type: "image-with-text",
    name: "Image with Text (Editorial)",
    category: "editorial",
    description: "Rich editorial narrative block paired with high-resolution imagery.",
    settings: [
      { id: "eyebrow", type: "text", label: "Eyebrow", default: "OUR CRAFT & PHILOSOPHY" },
      { id: "heading", type: "text", label: "Heading", default: "Built For Timeless Utility" },
      { id: "body", type: "textarea", label: "Editorial Story", default: "We design essential garments that exist outside the trend cycle. Calibrated proportions, durable heavyweight stitching, and uncompromising attention to hardware." },
      { id: "imageUrl", type: "image", label: "Image URL", default: "https://images.unsplash.com/photo-1469334031218-e382a71b716b?q=80&w=1200&auto=format&fit=crop" },
      { id: "imageAlignment", type: "select", label: "Image Side", default: "left", options: [{ label: "Left", value: "left" }, { label: "Right", value: "right" }] },
      { id: "ctaLabel", type: "text", label: "Button Label", default: "Read Full Brand Story" },
      { id: "ctaLink", type: "text", label: "Button Link", default: "/about" },
    ],
  },

  "quote-banner": {
    type: "quote-banner",
    name: "Editorial Quote / Manifest",
    category: "editorial",
    description: "Bold typography statement celebrating the brand ethos.",
    settings: [
      { id: "quote", type: "textarea", label: "Quote Text", default: "“Luxury is not about excess. It is about precision, restraint, and the confidence to leave what is unnecessary behind.”" },
      { id: "author", type: "text", label: "Author / Attribution", default: "Axes Hub Design Atelier" },
      { id: "themeMode", type: "select", label: "Color Treatment", default: "dark", options: [{ label: "Dark Noir", value: "dark" }, { label: "Clean Muted", value: "muted" }] },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  // 6. PROMOTION & CONVERSION
  // ─────────────────────────────────────────────────────────────
  "promo-countdown": {
    type: "promo-countdown",
    name: "Flash Sale & Countdown Banner",
    category: "promotion",
    description: "Urgency banner with real-time countdown clocks and promo code pill.",
    settings: [
      { id: "heading", type: "text", label: "Promo Heading", default: "SEASONAL ARCHIVE RELEASE" },
      { id: "discountText", type: "text", label: "Discount Offer", default: "UP TO 40% OFF SELECT ESSENTIALS" },
      { id: "promoCode", type: "text", label: "Voucher Code", default: "AXESHUB40" },
      { id: "targetDate", type: "text", label: "End Date (YYYY-MM-DD)", default: "2026-12-31" },
      { id: "ctaText", type: "text", label: "Button Text", default: "Shop Archive Sale" },
      { id: "ctaLink", type: "text", label: "Button Link", default: "#catalog" },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  // 7. TRUST & SOCIAL PROOF
  // ─────────────────────────────────────────────────────────────
  "testimonials-grid": {
    type: "testimonials-grid",
    name: "Customer Reviews & Social Proof",
    category: "social-proof",
    description: "Verified customer testimonials, ratings, and client experiences.",
    settings: [
      { id: "heading", type: "text", label: "Section Heading", default: "Verified Client Experiences" },
      { id: "subheading", type: "text", label: "Subtitle", default: "Authentic feedback from discerning patrons." },
    ],
    blocks: [
      {
        type: "review-card",
        name: "Testimonial Card",
        settings: [
          { id: "clientName", type: "text", label: "Client Name", default: "Hamza K." },
          { id: "location", type: "text", label: "City / Location", default: "Lahore" },
          { id: "rating", type: "range", label: "Star Rating", default: 5, min: 1, max: 5, step: 1 },
          { id: "quote", type: "textarea", label: "Comment", default: "The heavyweight fabric and stitching quality far exceeded expectations. Delivered in 2 business days via Trax." },
        ],
      },
    ],
  },

  "trust-features-strip": {
    type: "trust-features-strip",
    name: "Trust Badges & Value Strip",
    category: "social-proof",
    description: "4-column guarantee icons: Cash on Delivery, Free Exchanges, Express Shipping, Authentic.",
    settings: [
      { id: "feature1Title", type: "text", label: "Feature 1 Title", default: "Nationwide Cash on Delivery" },
      { id: "feature1Desc", type: "text", label: "Feature 1 Subtitle", default: "Inspect upon doorstep receipt" },
      { id: "feature2Title", type: "text", label: "Feature 2 Title", default: "Express Dispatch" },
      { id: "feature2Desc", type: "text", label: "Feature 2 Subtitle", default: "24-48 hour courier processing" },
      { id: "feature3Title", type: "text", label: "Feature 3 Title", default: "7-Day Seamless Exchanges" },
      { id: "feature3Desc", type: "text", label: "Feature 3 Subtitle", default: "Hassle-free size & fit replacement" },
      { id: "feature4Title", type: "text", label: "Feature 4 Title", default: "WhatsApp Concierge Support" },
      { id: "feature4Desc", type: "text", label: "Feature 4 Subtitle", default: "Personalized styling team on call" },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  // 8. CONTENT & COMMUNITY
  // ─────────────────────────────────────────────────────────────
  "faq-accordion": {
    type: "faq-accordion",
    name: "FAQ & Customer Care Accordion",
    category: "content",
    description: "Collapsible answers to frequent ordering, shipping, and sizing queries.",
    settings: [
      { id: "heading", type: "text", label: "Title", default: "Frequently Asked Questions" },
      { id: "subheading", type: "text", label: "Subtitle", default: "Everything you need to know about ordering and shipping." },
    ],
    blocks: [
      {
        type: "faq-item",
        name: "Question & Answer",
        settings: [
          { id: "question", type: "text", label: "Question", default: "How long does delivery take?" },
          { id: "answer", type: "textarea", label: "Answer", default: "Orders are processed within 24 hours. Standard delivery is 2-4 business days via our courier partners." },
        ],
      },
    ],
  },

  "newsletter-signup": {
    type: "newsletter-signup",
    name: "Newsletter & VIP Access",
    category: "content",
    description: "Subscription block inviting customers to join private releases.",
    settings: [
      { id: "heading", type: "text", label: "Headline", default: "Join The Inner Circle" },
      { id: "subheading", type: "textarea", label: "Subtext", default: "Receive early private access to limited capsule releases, secret discounts, and editorial previews." },
      { id: "buttonText", type: "text", label: "Submit Button", default: "Subscribe" },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  // 9. FOOTER
  // ─────────────────────────────────────────────────────────────
  "site-footer": {
    type: "site-footer",
    name: "Multi-Column Store Footer",
    category: "footer",
    description: "Brand links, customer care, policy navigation, social handles, and copyright.",
    settings: [
      { id: "aboutText", type: "textarea", label: "Brand Summary", default: "Axes Hub delivers architectural silhouettes, curated craftsmanship, and commerce built in." },
      { id: "col1Title", type: "text", label: "Column 1 Title", default: "Explore" },
      { id: "col1Links", type: "textarea", label: "Column 1 Links", default: "Catalogue, New Drops, Best Sellers, Lookbook" },
      { id: "col2Title", type: "text", label: "Column 2 Title", default: "Client Care" },
      { id: "col2Links", type: "textarea", label: "Column 2 Links", default: "Order Tracking, Shipping Policy, Exchanges, Contact" },
      { id: "showPaymentIcons", type: "toggle", label: "Show Payment / COD Badges", default: true },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  // 10. PRODUCT TEMPLATE SPECIFIC SECTIONS
  // ─────────────────────────────────────────────────────────────
  "product-main": {
    type: "product-main",
    name: "Product Showcase & Purchase Controls",
    category: "merchandising",
    allowedTemplates: ["product"],
    description: "Main product media gallery, pricing, variant pickers, and purchase action buttons.",
    settings: [
      { id: "galleryLayout", type: "select", label: "Media Gallery Layout", default: "stacked", options: [{ label: "Stacked Vertical (Editorial)", value: "stacked" }, { label: "Thumbnails + Main Stage", value: "thumbnails" }, { label: "2-Column Grid", value: "grid" }] },
      { id: "enableStickyCart", type: "toggle", label: "Sticky Add to Cart Bar", default: true },
      { id: "showEstimatedDelivery", type: "toggle", label: "Show Estimated Delivery Badge", default: true },
      { id: "showStockCount", type: "toggle", label: "Show Low Stock Warning", default: true },
    ],
  },

  "product-recommendations": {
    type: "product-recommendations",
    name: "Related & Recommended Pieces",
    category: "merchandising",
    allowedTemplates: ["product"],
    description: "Smart product recommendations based on category and style.",
    settings: [
      { id: "heading", type: "text", label: "Title", default: "Complete The Look" },
      { id: "limit", type: "range", label: "Product Count", default: 4, min: 2, max: 8, step: 2 },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  // 11. COLLECTION TEMPLATE SPECIFIC SECTIONS
  // ─────────────────────────────────────────────────────────────
  "collection-hero": {
    type: "collection-hero",
    name: "Collection Banner & Description",
    category: "collections",
    allowedTemplates: ["collection"],
    description: "Header banner showing collection title, editorial summary, and hero image.",
    settings: [
      { id: "showImage", type: "toggle", label: "Show Collection Hero Image", default: true },
      { id: "overlayStrength", type: "range", label: "Overlay (%)", default: 35, min: 0, max: 80, step: 5 },
      { id: "showProductCount", type: "toggle", label: "Display Item Count", default: true },
    ],
  },

  "collection-grid": {
    type: "collection-grid",
    name: "Collection Filterable Grid",
    category: "collections",
    allowedTemplates: ["collection"],
    description: "Main collection catalog with price filters, sorting options, and pagination.",
    settings: [
      { id: "columns", type: "select", label: "Grid Columns", default: "4", options: [{ label: "3 Columns", value: "3" }, { label: "4 Columns", value: "4" }] },
      { id: "enableSorting", type: "toggle", label: "Allow Price/Date Sorting", default: true },
      { id: "enablePriceFilter", type: "toggle", label: "Enable Price Range Filter", default: true },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  // 12. SHOP HUB TEMPLATE SECTIONS
  // ─────────────────────────────────────────────────────────────
  "shop-hub-header": {
    type: "shop-hub-header",
    name: "Shop Hub Banner & Intro",
    category: "header",
    allowedTemplates: ["shop"],
    description: "Curated shopping hub intro banner with campaign badge and navigation destinations.",
    settings: [
      { id: "title", type: "text", label: "Hub Title", default: "Curated Shopping Hub" },
      { id: "subtitle", type: "textarea", label: "Description", default: "Browse departments, capsule drops, and seasonal collections." },
      { id: "showCampaignBanner", type: "toggle", label: "Show Campaign Badge", default: true },
      { id: "bannerText", type: "text", label: "Campaign Pill Text", default: "SPRING / SUMMER 2026 CAPSULE AVAILABLE NOW" },
    ],
  },

  "shop-departments": {
    type: "shop-departments",
    name: "Department Cards Grid",
    category: "collections",
    allowedTemplates: ["shop"],
    description: "Visual navigation tiles for curated shopping departments.",
    settings: [
      { id: "heading", type: "text", label: "Heading", default: "Featured Departments" },
      { id: "columns", type: "select", label: "Columns", default: "4", options: [{ label: "3 Columns", value: "3" }, { label: "4 Columns", value: "4" }] },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  // 13. ALL-PRODUCTS CATALOG SECTIONS
  // ─────────────────────────────────────────────────────────────
  "catalog-browse": {
    type: "catalog-browse",
    name: "All Products Filterable Grid",
    category: "merchandising",
    allowedTemplates: ["products"],
    description: "Complete store catalog with category pills, in-stock toggle, price sorting, and quick add.",
    settings: [
      { id: "title", type: "text", label: "Catalog Title", default: "All Products Catalog" },
      { id: "subtitle", type: "text", label: "Subtitle", default: "Explore our complete selection of apparel, accessories, and essentials." },
      { id: "columns", type: "select", label: "Columns", default: "4", options: [{ label: "3 Columns", value: "3" }, { label: "4 Columns", value: "4" }] },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  // 14. CART REVIEW TEMPLATE
  // ─────────────────────────────────────────────────────────────
  "cart-page-main": {
    type: "cart-page-main",
    name: "Full Cart Review & Checkout",
    category: "merchandising",
    allowedTemplates: ["cart"],
    description: "Authoritative order line item review, free-delivery indicator, promo voucher, and WhatsApp/COD checkout.",
    settings: [
      { id: "showShippingThreshold", type: "toggle", label: "Show Free Shipping Progress", default: true },
      { id: "showOrderNotes", type: "toggle", label: "Enable Delivery Instructions Box", default: true },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  // 15. CONTACT & CONCIERGE TEMPLATE
  // ─────────────────────────────────────────────────────────────
  "contact-form-main": {
    type: "contact-form-main",
    name: "Contact Concierge & Inquiry Form",
    category: "content",
    allowedTemplates: ["contact"],
    description: "Validated client inquiry form, WhatsApp priority helpline, operating hours, and atelier address.",
    settings: [
      { id: "showLocation", type: "toggle", label: "Show Physical Address", default: true },
      { id: "showHours", type: "toggle", label: "Show Operating Schedule", default: true },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  // 16. SEARCH CATALOG TEMPLATE
  // ─────────────────────────────────────────────────────────────
  "search-page-main": {
    type: "search-page-main",
    name: "Instant Catalog Search & Results",
    category: "merchandising",
    allowedTemplates: ["search"],
    description: "Debounced live search input, query trending pills, and responsive matching product grid.",
    settings: [
      { id: "showTrending", type: "toggle", label: "Show Trending Search Tags", default: true },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  // 17. CMS & EDITORIAL POLICY TEMPLATE
  // ─────────────────────────────────────────────────────────────
  "rich-text-page": {
    type: "rich-text-page",
    name: "Editorial Story & Policy Page",
    category: "content",
    allowedTemplates: ["page"],
    description: "Single-column readable article format for About Us, Shipping Terms, Exchanges, and Privacy.",
    settings: [
      { id: "title", type: "text", label: "Document Title", default: "About Our Atelier" },
      { id: "content", type: "textarea", label: "Article Body (Markdown / Plain Text)", default: "" },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  // 18. ZED PRO FLAGSHIP INTERACTIVE ENGINE (AXES PRO STUDIO)
  // ─────────────────────────────────────────────────────────────
  "zed-pro-engine": {
    type: "zed-pro-engine",
    name: "Zed Pro Interactive Engine",
    category: "merchandising",
    allowedTemplates: ["home", "shop", "products"],
    description: "Multi-modal luxury streetwear engine featuring 360 circular rotational inertia, hover garment flips, right preview card, and obsidian slide-over detail drawer.",
    settings: [
      {
        id: "defaultView",
        type: "select",
        label: "Default View Mode",
        default: "Circle",
        options: [
          { label: "Circle 360 Ring", value: "Circle" },
          { label: "ROW - Vertical Arc", value: "ROW -" },
          { label: "Minimalist Grid", value: "Grid" },
          { label: "Editorial Store", value: "Store" },
        ],
      },
      { id: "brandTitle", type: "text", label: "Brand Logo Text Override", default: "Axes Hub Boutique" },
      { id: "shippingNotice", type: "text", label: "Demand Notice Callout", default: "Due to high demand please allow 7 weeks for your order to arrive." },
    ],
  },
};
