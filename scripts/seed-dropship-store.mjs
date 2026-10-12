/**
 * ZedDrop — Surge Dropship Store Seeder
 * ========================================
 * Creates a new store with:
 *   - Supabase Auth user (login credentials printed at end)
 *   - Store record with Surge theme applied
 *   - Profile (user <-> store link)
 *   - 20 dropshipping categories
 *   - 15 products per category (300 total)
 *
 * Run: node scripts/seed-dropship-store.mjs
 */

import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

// ─── Config ────────────────────────────────────────────────────────────────
const SUPABASE_URL = "https://qdfresnjlausbeqsjyez.supabase.co";
const SERVICE_ROLE_KEY = "sb_secret_gIwGLqDV7cbeELQjKGacGQ_l1VfBrLB";

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// ─── Store Credentials ───────────────────────────────────────────────────
const STORE_EMAIL    = "owner@zeddrop.store";
const STORE_PASSWORD = "ZedDrop@2026!";
const STORE_NAME     = "ZedDrop";
const STORE_SLUG     = "zeddrop";
const STORE_WHATSAPP = "+923001234567";

// ─── Surge Theme State ───────────────────────────────────────────────────
function annBar(bgColor = "#09090B", textColor = "#FACC15", text = "FREE SHIPPING OVER PKR 2,500 // COD AVAILABLE") {
  return { id: "sec-ann", type: "announcement-bar", settings: { text, bgColor, textColor }, blocks: [] };
}
function hdr() {
  return { id: "sec-hdr", type: "main-header", settings: { layout: "left", isSticky: true, enableSearch: true, enableCartDrawer: true }, blocks: [] };
}
function footer(aboutText = "ZedDrop — Curated dropshipping store. Nationwide delivery. COD available.") {
  return { id: "sec-footer", type: "site-footer", settings: { aboutText }, blocks: [] };
}
function buildTemplate(id, name, type, sections) {
  return { id, name, type, sections };
}

const SURGE_THEME_STATE = {
  themeId: "theme_surge",
  presetId: "surge_default",
  version: 1,
  publishedAt: new Date().toISOString(),
  globalSettings: {
    brand: { name: "ZedDrop", tagline: "Curated. Fast. Direct." },
    colors: {
      primary: "#FACC15", background: "#FACC15", surface: "#FFFFFF",
      text: "#09090B", mutedText: "#3F3F46", border: "#09090B",
      accent: "#09090B", saleBadge: "#EF4444", success: "#16A34A",
    },
    typography: {
      headingFont: "Syne, sans-serif", bodyFont: "DM Sans, sans-serif",
      headingScale: 1.15, bodyScale: 1.0, letterSpacing: "-0.01em",
    },
    layout: { maxContentWidth: 1440, sectionSpacing: 80, cardGap: 20, containerPadding: 32 },
    buttons: { borderRadius: 0, style: "filled", textTransform: "uppercase" },
    productCards: { aspectRatio: "3:4", showSecondImageOnHover: true, showQuickAdd: true, showBadges: true, showSwatches: true, titleLines: 2 },
  },
  templates: {
    home: buildTemplate("home", "Homepage", "home", [
      annBar("#09090B", "#FACC15", "FREE SHIPPING ON ORDERS OVER PKR 2,500 // CASH ON DELIVERY NATIONWIDE // 7-DAY EASY RETURNS"),
      hdr(),
      { id: "sec-hero", type: "hero-full-bleed", settings: { eyebrow: "CURATED DROPSHIP CATALOG — 2026", heading: "Everything You Need, Delivered Fast.", subheading: "300+ premium products across 20 categories. COD available nationwide.", desktopImage: "https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?q=80&w=1600&auto=format&fit=crop", primaryCtaText: "Shop All Products", primaryCtaLink: "/products", secondaryCtaText: "Browse Categories", secondaryCtaLink: "/shop", overlayStrength: 40 }, blocks: [] },
      { id: "sec-depts", type: "shop-departments", settings: { title: "Browse Categories", subtitle: "20 curated departments. Thousands of products." }, blocks: [] },
      { id: "sec-feat", type: "featured-collection", settings: { heading: "Trending This Week", subheading: "Fast-moving products across all departments.", productLimit: 8, columnsDesktop: "4", showQuickAdd: true, showSaleBadges: true }, blocks: [] },
      { id: "sec-editorial", type: "image-with-text", settings: { heading: "Nationwide COD Delivery", bodyText: "Every order ships within 24 hours. Cash on delivery at checkout.", imageUrl: "https://images.unsplash.com/photo-1524758631624-e2822e304c36?q=80&w=800&auto=format&fit=crop", imagePosition: "right", ctaText: "See All Products", ctaLink: "/products" }, blocks: [] },
      { id: "sec-spot", type: "product-spotlight", settings: { badge: "DEAL OF THE WEEK", title: "Most Wanted Item" }, blocks: [] },
      { id: "sec-trust", type: "trust-features-strip", settings: {}, blocks: [] },
      { id: "sec-reviews", type: "testimonials-grid", settings: { title: "Trusted By Thousands", subtitle: "Real orders. Real customers. Real reviews." }, blocks: [
        { id: "rev-1", type: "review-card", settings: { clientName: "Sara Nawaz", location: "Lahore", rating: 5, quote: "Super fast delivery and product quality exceeded my expectations!" } },
        { id: "rev-2", type: "review-card", settings: { clientName: "Usman Riaz", location: "Karachi", rating: 5, quote: "Cash on delivery made it so easy. Got my order in 2 days." } },
        { id: "rev-3", type: "review-card", settings: { clientName: "Fatima Javed", location: "Islamabad", rating: 5, quote: "Largest selection found in one place. Great packaging and tracking." } },
      ]},
      { id: "sec-nl", type: "newsletter-signup", settings: { heading: "Get Exclusive Deals First", subheading: "Join 50,000+ shoppers. Early access to flash sales and restocks." }, blocks: [] },
      footer("ZedDrop is a curated multi-category dropshipping store delivering premium products nationwide with COD, real-time tracking, and zero-hassle returns."),
    ]),
    shop: buildTemplate("shop", "Shop Hub", "shop", [
      annBar("#09090B", "#FACC15", "FREE SHIPPING OVER PKR 2,500 // COD AVAILABLE"),
      hdr(),
      { id: "sec-shop-hdr", type: "shop-hub-header", settings: { title: "All Departments", subtitle: "20 curated categories. Shop everything in one place." }, blocks: [] },
      { id: "sec-depts", type: "shop-departments", settings: {}, blocks: [] },
      { id: "sec-trust", type: "trust-features-strip", settings: {}, blocks: [] },
      footer(),
    ]),
    products: buildTemplate("products", "All Products (Catalog)", "products", [
      annBar("#09090B", "#FACC15", "FREE SHIPPING OVER PKR 2,500 // COD AVAILABLE"),
      hdr(),
      { id: "sec-catalog", type: "catalog-browse", settings: { title: "Full Catalog", perPage: 16 }, blocks: [] },
      { id: "sec-trust", type: "trust-features-strip", settings: {}, blocks: [] },
      footer(),
    ]),
    "product-default": buildTemplate("product-default", "Product Detail", "product", [
      annBar("#09090B", "#FACC15", "COD AVAILABLE // FREE RETURNS WITHIN 7 DAYS"),
      hdr(),
      { id: "sec-prod-main", type: "product-main", settings: { galleryLayout: "grid" }, blocks: [] },
      { id: "sec-recs", type: "product-recommendations", settings: { title: "You May Also Like", limit: 4 }, blocks: [] },
      { id: "sec-trust", type: "trust-features-strip", settings: {}, blocks: [] },
      footer(),
    ]),
    "collection-default": buildTemplate("collection-default", "Category / Collection", "collection", [
      annBar("#09090B", "#FACC15", "FREE SHIPPING OVER PKR 2,500 // COD AVAILABLE"),
      hdr(),
      { id: "sec-col-hero", type: "collection-hero", settings: { showImage: true }, blocks: [] },
      { id: "sec-col-grid", type: "collection-grid", settings: { columns: "4" }, blocks: [] },
      footer(),
    ]),
    cart: buildTemplate("cart", "Shopping Cart", "cart", [
      annBar("#09090B", "#FACC15", "FREE SHIPPING OVER PKR 2,500 // COD AVAILABLE"),
      hdr(),
      { id: "sec-cart-page", type: "cart-page-main", settings: { enableOrderNotes: true }, blocks: [] },
      { id: "sec-trust", type: "trust-features-strip", settings: {}, blocks: [] },
      footer(),
    ]),
    contact: buildTemplate("contact", "Contact", "contact", [
      annBar("#09090B", "#FACC15"),
      hdr(),
      { id: "sec-contact", type: "contact-form-main", settings: { title: "Contact Support", subtitle: "Questions? We respond within 2 hours on WhatsApp." }, blocks: [] },
      { id: "sec-faq", type: "faq-accordion", settings: { title: "Frequently Asked Questions" }, blocks: [] },
      footer(),
    ]),
    search: buildTemplate("search", "Search Catalog", "search", [
      annBar("#09090B", "#FACC15"),
      hdr(),
      { id: "sec-search", type: "search-page-main", settings: { title: "Search Products", placeholder: "Search 300+ products across all categories..." }, blocks: [] },
      footer(),
    ]),
    page: buildTemplate("page", "CMS Page", "page", [
      annBar("#09090B", "#FACC15"),
      hdr(),
      { id: "sec-page-content", type: "rich-text-page", settings: { showLastUpdated: true }, blocks: [] },
      footer(),
    ]),
    "new-drops": buildTemplate("new-drops", "New Arrivals", "new-drops", [
      annBar("#09090B", "#FACC15", "NEW ARRIVALS DROPPING WEEKLY // FREE SHIPPING ON ALL NEW ITEMS"),
      hdr(),
      { id: "sec-drops-hero", type: "collection-hero", settings: { showImage: true, eyebrow: "FRESH INVENTORY", title: "New Arrivals", subtitle: "New products added weekly from our global suppliers." }, blocks: [] },
      { id: "sec-col-grid", type: "collection-grid", settings: { columns: "4" }, blocks: [] },
      footer(),
    ]),
  },
  templateAssignments: { products: {}, collections: {} },
};

// ─── 20 Categories ──────────────────────────────────────────────────────
const CATEGORIES = [
  { name: "Men's Fashion",        slug: "mens-fashion",        imageUrl: "https://images.unsplash.com/photo-1617137968427-85924c800a22?q=80&w=400&auto=format&fit=crop" },
  { name: "Women's Fashion",      slug: "womens-fashion",      imageUrl: "https://images.unsplash.com/photo-1469334031218-e382a71b716b?q=80&w=400&auto=format&fit=crop" },
  { name: "Kids & Baby",          slug: "kids-baby",           imageUrl: "https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?q=80&w=400&auto=format&fit=crop" },
  { name: "Sportswear & Fitness", slug: "sportswear-fitness",  imageUrl: "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?q=80&w=400&auto=format&fit=crop" },
  { name: "Electronics & Gadgets",slug: "electronics-gadgets", imageUrl: "https://images.unsplash.com/photo-1518770660439-4636190af475?q=80&w=400&auto=format&fit=crop" },
  { name: "Phone Accessories",    slug: "phone-accessories",   imageUrl: "https://images.unsplash.com/photo-1601784551446-20c9e07cdbdb?q=80&w=400&auto=format&fit=crop" },
  { name: "Smart Home",           slug: "smart-home",          imageUrl: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?q=80&w=400&auto=format&fit=crop" },
  { name: "Gaming & Esports",     slug: "gaming-esports",      imageUrl: "https://images.unsplash.com/photo-1547394765-185e1e68f34e?q=80&w=400&auto=format&fit=crop" },
  { name: "Beauty & Skincare",    slug: "beauty-skincare",     imageUrl: "https://images.unsplash.com/photo-1556228578-8c89e6adf883?q=80&w=400&auto=format&fit=crop" },
  { name: "Hair Care",            slug: "hair-care",           imageUrl: "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?q=80&w=400&auto=format&fit=crop" },
  { name: "Home Decor",           slug: "home-decor",          imageUrl: "https://images.unsplash.com/photo-1616046229478-9901c5536a45?q=80&w=400&auto=format&fit=crop" },
  { name: "Kitchen & Dining",     slug: "kitchen-dining",      imageUrl: "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?q=80&w=400&auto=format&fit=crop" },
  { name: "Bedroom & Sleep",      slug: "bedroom-sleep",       imageUrl: "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?q=80&w=400&auto=format&fit=crop" },
  { name: "Outdoor & Camping",    slug: "outdoor-camping",     imageUrl: "https://images.unsplash.com/photo-1525811902-f2342640856e?q=80&w=400&auto=format&fit=crop" },
  { name: "Travel & Bags",        slug: "travel-bags",         imageUrl: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?q=80&w=400&auto=format&fit=crop" },
  { name: "Jewelry & Watches",    slug: "jewelry-watches",     imageUrl: "https://images.unsplash.com/photo-1523293182086-7651a899d37f?q=80&w=400&auto=format&fit=crop" },
  { name: "Shoes & Footwear",     slug: "shoes-footwear",      imageUrl: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?q=80&w=400&auto=format&fit=crop" },
  { name: "Books & Stationery",   slug: "books-stationery",    imageUrl: "https://images.unsplash.com/photo-1512820790803-83ca734da794?q=80&w=400&auto=format&fit=crop" },
  { name: "Toys & Hobbies",       slug: "toys-hobbies",        imageUrl: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?q=80&w=400&auto=format&fit=crop" },
  { name: "Pet Supplies",         slug: "pet-supplies",        imageUrl: "https://images.unsplash.com/photo-1587300003388-59208cc962cb?q=80&w=400&auto=format&fit=crop" },
];

// ─── Products per Category ───────────────────────────────────────────────
const PRODUCTS_BY_CATEGORY = {
  "mens-fashion": [
    { name: "Slim Fit Oxford Shirt", price: 2999, sale: 2499, desc: "Classic slim-fit Oxford shirt in 100% cotton. Available in white, blue, and grey." },
    { name: "Cargo Jogger Pants", price: 3499, sale: 2799, desc: "Relaxed cargo joggers with multiple pockets. Perfect for casual and streetwear looks." },
    { name: "Oversized Graphic Tee", price: 1999, sale: null, desc: "Heavy 280gsm cotton oversized tee with minimalist graphic print." },
    { name: "Denim Trucker Jacket", price: 5999, sale: 4999, desc: "Classic trucker denim jacket in medium wash. Structured fit for a clean silhouette." },
    { name: "Linen Blend Chinos", price: 3999, sale: null, desc: "Lightweight linen-blend chinos for all-day comfort. Tailored straight cut." },
    { name: "Crew Neck Sweatshirt", price: 2999, sale: 2499, desc: "Heavyweight fleece crew neck sweatshirt in essential colorways." },
    { name: "Slim Fit Blazer", price: 7999, sale: 6499, desc: "Structured slim-fit blazer in stretch fabric. Office to evening versatile." },
    { name: "Rolled Hem Shorts", price: 1799, sale: null, desc: "Premium cotton rolled hem shorts. Perfect summer essential." },
    { name: "Merino Polo Shirt", price: 3499, sale: 2999, desc: "Soft merino wool polo with ribbed collar. Luxury feel at retail price." },
    { name: "Thermal Henley", price: 2499, sale: null, desc: "Long sleeve thermal henley with waffle knit fabric for warmth and style." },
    { name: "Active Track Pants", price: 2799, sale: 2299, desc: "Athletic track pants with side stripe and elastic waistband." },
    { name: "Button Down Camp Shirt", price: 3299, sale: null, desc: "Relaxed camp collar shirt in premium rayon. Vacation-ready." },
    { name: "Raw Hem Jeans", price: 4499, sale: 3799, desc: "Slim raw hem denim jeans in dark indigo wash. Modern street-ready cut." },
    { name: "Padded Puffer Gilet", price: 4999, sale: null, desc: "Lightweight padded gilet for layering. Compresses into pocket for portability." },
    { name: "Essential Tank 3-Pack", price: 2499, sale: 1999, desc: "Pack of 3 essential cotton tank tops in white, black, and grey." },
  ],
  "womens-fashion": [
    { name: "Wrap Midi Dress", price: 4499, sale: 3699, desc: "Elegant wrap midi dress in floral print. Flowing fabric with adjustable tie waist." },
    { name: "High Waist Wide Leg Trousers", price: 3999, sale: null, desc: "Tailored wide-leg trousers with high waist. Instantly elevates any look." },
    { name: "Oversized Linen Shirt", price: 2999, sale: 2499, desc: "Breezy oversized linen shirt. Tuck in or wear open as a layering piece." },
    { name: "Ribbed Bodycon Dress", price: 3499, sale: 2999, desc: "Flattering ribbed bodycon dress in stretch fabric. Available in 6 colorways." },
    { name: "Belted Trench Coat", price: 8999, sale: 7499, desc: "Classic belted trench coat in cotton gabardine. Timeless outerwear essential." },
    { name: "Knit Co-ord Set", price: 5999, sale: 4999, desc: "Matching knit top and skirt co-ord set. Effortlessly chic loungewear." },
    { name: "Pleated Midi Skirt", price: 3299, sale: null, desc: "Elegant pleated midi skirt in satin fabric. Day to night versatility." },
    { name: "Cropped Blazer", price: 6499, sale: 5499, desc: "Structured cropped blazer in ponte fabric. Power dressing made easy." },
    { name: "Flowy Palazzo Pants", price: 3499, sale: 2799, desc: "Ultra-wide palazzo pants in georgette fabric. Elegant and comfortable." },
    { name: "Bodysuit Essential", price: 2299, sale: null, desc: "Scoop neck bodysuit in soft cotton-spandex blend. Wardrobe staple." },
    { name: "Ruched Satin Blouse", price: 3999, sale: 3299, desc: "Ruched front satin blouse with puff sleeves. Sophisticated date night option." },
    { name: "Denim Overall Dress", price: 4999, sale: null, desc: "Relaxed denim overall dress with adjustable straps and front pockets." },
    { name: "Faux Leather Leggings", price: 3299, sale: 2699, desc: "High waist faux leather leggings with stretch comfort and sleek finish." },
    { name: "Floral Wrap Blouse", price: 2799, sale: null, desc: "V-neck wrap blouse in printed viscose. Light and airy feminine cut." },
    { name: "Wool Blend Poncho", price: 5999, sale: 4799, desc: "Cosy wool blend poncho in neutral tones. Versatile layering essential." },
  ],
  "kids-baby": [
    { name: "Baby Romper 3-Pack", price: 1999, sale: 1599, desc: "Soft 100% cotton baby rompers in mixed prints. 3-piece value set." },
    { name: "Kids Cartoon Tee Set", price: 1799, sale: null, desc: "Set of 2 cartoon graphic tees in breathable cotton for ages 2-10." },
    { name: "Baby Swaddle Blanket", price: 2499, sale: 1999, desc: "Muslin cotton swaddle blanket. Ultra-soft and breathable for newborns." },
    { name: "Kids Jogger Set", price: 2999, sale: 2499, desc: "Matching hoodie and jogger set in soft fleece. Available in ages 3-12." },
    { name: "Infant Car Seat Cushion", price: 3499, sale: null, desc: "Padded car seat insert with memory foam for newborn support." },
    { name: "Baby Feeding Set", price: 2299, sale: 1899, desc: "5-piece baby feeding set with BPA-free spoons, bowl, and bib." },
    { name: "Kids Rain Jacket", price: 3999, sale: 3299, desc: "Waterproof kids rain jacket with sealed seams. Folds into own pocket." },
    { name: "Toddler Sleep Sack", price: 2799, sale: null, desc: "Soft TOG-rated sleep sack for toddlers 6-36 months. Safe and cozy." },
    { name: "Baby Monitor Speaker", price: 5999, sale: 4999, desc: "Digital audio baby monitor with two-way talk and long-range reception." },
    { name: "Kids Backpack", price: 2499, sale: 1999, desc: "Lightweight kids school backpack with padded straps and multiple compartments." },
    { name: "Baby Changing Mat", price: 1999, sale: null, desc: "Portable waterproof changing mat with raised sides for safety." },
    { name: "Wooden Stacking Toy", price: 2299, sale: 1899, desc: "Educational wooden stacking rings in natural dyes. For ages 6 months+." },
    { name: "Kids Sun Hat", price: 1499, sale: null, desc: "UPF 50+ wide-brim sun hat for kids. Adjustable chin strap for secure fit." },
    { name: "Baby Booties 2-Pack", price: 1299, sale: 999, desc: "Soft knit baby booties in two colorways. Machine washable and snug fit." },
    { name: "Interactive Learning Tablet", price: 4999, sale: 3999, desc: "Educational kids tablet with 80+ games and activities. Ages 3-6." },
  ],
  "sportswear-fitness": [
    { name: "Compression Running Tights", price: 3499, sale: 2799, desc: "High-performance compression tights with moisture-wicking fabric and reflective trim." },
    { name: "Seamless Workout Set", price: 4999, sale: 3999, desc: "Seamless ribbed sports bra and legging co-ord. Zero chafing construction." },
    { name: "Gym Duffel Bag", price: 3999, sale: null, desc: "Large capacity gym duffel with wet/dry compartment and shoe pocket." },
    { name: "Resistance Band Set", price: 2499, sale: 1999, desc: "Set of 5 latex resistance bands in ascending resistance levels with carry pouch." },
    { name: "Adjustable Jump Rope", price: 1499, sale: 1199, desc: "Speed jump rope with ball bearing handles. Adjustable cable length." },
    { name: "Yoga Mat Premium", price: 3999, sale: 3299, desc: "6mm thick non-slip yoga mat with alignment lines. Carries shoulder strap included." },
    { name: "Running Shoes Pro Trail", price: 7999, sale: 6499, desc: "Lightweight trail running shoes with cushioned midsole and grip outsole." },
    { name: "Sports Water Bottle 1L", price: 1999, sale: null, desc: "1-litre stainless steel insulated sports bottle. Keeps cold 24hrs / hot 12hrs." },
    { name: "Foam Roller", price: 2999, sale: 2499, desc: "High-density EVA foam roller for muscle recovery and myofascial release." },
    { name: "Weightlifting Gloves", price: 1799, sale: 1499, desc: "Padded palm weightlifting gloves with wrist strap support." },
    { name: "Ankle Weights 2kg Pair", price: 2799, sale: null, desc: "Adjustable ankle weights with velcro strap. 2kg per ankle." },
    { name: "Sports Headband 3-Pack", price: 999, sale: null, desc: "Moisture-wicking sports headbands in 3-pack. Non-slip grip." },
    { name: "Pull Up Bar", price: 3999, sale: 3299, desc: "Doorframe pull-up bar with foam padding. No screws required, 120kg capacity." },
    { name: "Protein Shaker Blender Bottle", price: 1499, sale: 1199, desc: "700ml BPA-free shaker with wire whisk ball and measurement marks." },
    { name: "Athletic Compression Socks", price: 1299, sale: null, desc: "Graduated compression socks for performance and recovery. Pack of 2 pairs." },
  ],
  "electronics-gadgets": [
    { name: "Wireless Earbuds ANC", price: 7999, sale: 6499, desc: "Active noise cancelling wireless earbuds with 30hr battery and charging case." },
    { name: "USB-C Charging Hub 7-in-1", price: 3999, sale: 3299, desc: "7-port USB-C hub with 4K HDMI, SD card, USB-A, and 100W PD charging." },
    { name: "Portable Bluetooth Speaker", price: 5999, sale: 4999, desc: "Waterproof IPX7 portable speaker with 360 degree sound and 20hr playback." },
    { name: "Mechanical Keyboard TKL", price: 8999, sale: 7499, desc: "Tenkeyless mechanical keyboard with RGB backlight and hot-swappable switches." },
    { name: "LED Ring Light 12-inch", price: 4499, sale: 3699, desc: "12-inch bicolor LED ring light with adjustable stand and phone holder." },
    { name: "Wireless Charging Pad 15W", price: 2499, sale: 1999, desc: "15W Qi-certified wireless charging pad compatible with all Qi devices." },
    { name: "Smart Watch Fitness Tracker", price: 9999, sale: 7999, desc: "Multi-sport smartwatch with heart rate, SpO2, sleep tracking and GPS." },
    { name: "Laptop Stand Aluminum", price: 3499, sale: 2799, desc: "Adjustable aluminum laptop stand with anti-slip pads. Folds flat for travel." },
    { name: "Webcam 1080p HD", price: 4999, sale: 3999, desc: "1080p autofocus webcam with built-in noise-cancelling mic for streaming." },
    { name: "Portable SSD 1TB", price: 12999, sale: 10999, desc: "1TB USB-C portable SSD with 1000MB/s read speed. Shock and drop resistant." },
    { name: "Mini Projector HD", price: 14999, sale: 12999, desc: "Portable 1080p mini projector with built-in speaker and 100-inch projection." },
    { name: "Gaming Mouse 16000 DPI", price: 5999, sale: 4999, desc: "Programmable gaming mouse with 16000 DPI sensor and RGB side strips." },
    { name: "Noise Cancelling Headphones", price: 11999, sale: 9499, desc: "Over-ear ANC headphones with 40hr battery and foldable travel design." },
    { name: "USB Microphone Studio", price: 6999, sale: 5799, desc: "Cardioid condenser USB microphone for podcasting, streaming, and recording." },
    { name: "Smart Watch Band Set", price: 1999, sale: 1499, desc: "Set of 3 silicone sports bands compatible with major smartwatch brands." },
  ],
  "phone-accessories": [
    { name: "Clear Phone Case with MagSafe", price: 2499, sale: 1999, desc: "Military-grade clear MagSafe compatible case with precise cutouts." },
    { name: "Tempered Glass Screen Pack 2", price: 999, sale: null, desc: "2-pack 9H hardness tempered glass screen protector with installation frame." },
    { name: "Magnetic Car Mount", price: 1999, sale: 1599, desc: "Dashboard magnetic car mount with strong neodymium magnet. 360 degree rotation." },
    { name: "Phone Stand Foldable Aluminum", price: 1299, sale: 999, desc: "Adjustable foldable aluminum phone stand for desk use. Angle adjustable." },
    { name: "Fast Charger 65W GaN", price: 3999, sale: 3299, desc: "65W GaN fast charger with dual USB-C and USB-A ports. Compact design." },
    { name: "Braided USB-C Cable 2m", price: 1299, sale: null, desc: "2-metre braided USB-C cable with 60W fast charge support. Tangle-resistant." },
    { name: "Power Bank 20000mAh Slim", price: 5999, sale: 4999, desc: "20,000mAh slim power bank with dual USB-C and 22.5W fast charge output." },
    { name: "Phone Grip Ring Stand", price: 799, sale: null, desc: "Rotating ring stand grip that attaches to any phone case. 360 degree rotation." },
    { name: "Wireless Car Charger 15W", price: 3499, sale: 2799, desc: "15W wireless car charger with auto-clamp and vent/dash mount options." },
    { name: "Selfie Stick Tripod Bluetooth", price: 2299, sale: 1799, desc: "Extendable selfie stick with Bluetooth shutter and tripod legs." },
    { name: "UV Phone Sanitizer Box", price: 3999, sale: 3299, desc: "UV-C light phone sanitizer that kills 99.9% of bacteria in 5 minutes." },
    { name: "Privacy Screen Protector", price: 1499, sale: null, desc: "Anti-spy privacy tempered glass screen protector for iPhone and Android." },
    { name: "Portable Charger 10000mAh", price: 3499, sale: 2799, desc: "Slim 10,000mAh power bank with LED indicator and dual USB output." },
    { name: "Lens Kit 3-in-1 Clip-On", price: 1999, sale: 1599, desc: "Clip-on 3-in-1 phone camera lens kit: wide angle, macro, and fisheye." },
    { name: "Cable Management Kit 60pcs", price: 1499, sale: 1199, desc: "60-piece cable management kit with clips, ties, and sleeve wraps." },
  ],
  "smart-home": [
    { name: "Smart LED Strip 5m RGB", price: 3999, sale: 3299, desc: "5-metre RGB smart LED strip with app control and music sync mode." },
    { name: "Smart Plug 4-Pack WiFi", price: 4999, sale: 3999, desc: "Wi-Fi smart plugs with energy monitoring and voice assistant compatibility." },
    { name: "Smart Doorbell Camera 1080p", price: 9999, sale: 7999, desc: "1080p HD video doorbell with motion detection and two-way audio." },
    { name: "Robot Vacuum Cleaner Auto", price: 24999, sale: 19999, desc: "Smart robot vacuum with app mapping, auto-return charging, and scheduling." },
    { name: "Motion Sensor Night Light", price: 2499, sale: null, desc: "PIR motion sensor LED night light. Rechargeable and auto-on in dark." },
    { name: "Smart Security Camera 4MP", price: 8999, sale: 6999, desc: "4MP indoor/outdoor IP camera with color night vision and cloud storage." },
    { name: "Smart Door Lock Fingerprint", price: 15999, sale: 12999, desc: "Keypad and fingerprint smart lock with app control and access history." },
    { name: "Air Purifier HEPA Filter", price: 18999, sale: 15999, desc: "True HEPA air purifier for rooms up to 40 sqm with auto air quality sensor." },
    { name: "Smart Light Bulb 4-Pack E27", price: 5999, sale: 4799, desc: "E27 RGBW smart bulbs with 16 million colors and app scheduling." },
    { name: "Smart Smoke Detector WiFi", price: 4999, sale: null, desc: "Wi-Fi smoke and CO detector with smartphone alerts and 10-year battery." },
    { name: "Wireless Doorbell Kit", price: 3499, sale: 2799, desc: "Plugin wireless doorbell with 300m range and 52 melodies. Waterproof." },
    { name: "Smart WiFi Socket 16A", price: 1999, sale: 1599, desc: "16A smart Wi-Fi socket with energy monitoring and timer scheduling." },
    { name: "Voice Smart Speaker", price: 7999, sale: 6499, desc: "360 degree smart speaker with far-field microphones and multi-room audio." },
    { name: "Smart Water Leak Detector", price: 2999, sale: null, desc: "Wi-Fi water leak sensor with instant app alert for sink and appliance areas." },
    { name: "Smart Thermostat WiFi", price: 12999, sale: 10999, desc: "Learning smart thermostat with weekly scheduling and energy usage reports." },
  ],
  "gaming-esports": [
    { name: "Gaming Chair Pro Ergonomic", price: 24999, sale: 19999, desc: "Ergonomic gaming chair with lumbar support, 4D armrests, and 180 degree recline." },
    { name: "RGB Gaming Mousepad XL", price: 3499, sale: 2799, desc: "900x400mm extended RGB mousepad with non-slip rubber base and LED edge." },
    { name: "Gaming Headset 7.1 Surround", price: 7999, sale: 6499, desc: "7.1 virtual surround sound gaming headset with noise-cancelling boom mic." },
    { name: "Controller Stand Dual Charge", price: 3999, sale: null, desc: "Dual USB charging stand for PS5 and Xbox controllers with indicator LEDs." },
    { name: "Monitor Stand Desk Shelf", price: 5999, sale: 4999, desc: "Monitor riser desk shelf with cable management and storage drawer." },
    { name: "Gaming Glasses Blue Light", price: 2999, sale: 2499, desc: "Anti blue-light gaming glasses with ultra-clear lens. Reduces eye strain." },
    { name: "USB Gaming Microphone Arm", price: 4999, sale: 3999, desc: "Professional scissor arm mic stand with pop filter for streaming setup." },
    { name: "LED Gaming Desk Light Bar", price: 2999, sale: null, desc: "RGB monitor desk light bar with app control and no glare on screen." },
    { name: "Console Wall Mount Bracket", price: 2499, sale: 1999, desc: "Universal console wall mount bracket for PS5 and Xbox with cable management." },
    { name: "Capture Card HDMI 4K", price: 9999, sale: 7999, desc: "4K30 / 1080p60 HDMI capture card for live streaming and content creation." },
    { name: "Gaming Wrist Rest Set", price: 1999, sale: 1599, desc: "Memory foam wrist rest for keyboard and mouse. Anti-slip base." },
    { name: "Vertical Mouse Ergonomic", price: 4999, sale: 3999, desc: "Ergonomic vertical gaming mouse that reduces forearm strain. 3200 DPI." },
    { name: "Ethernet Cable Cat8 3m", price: 999, sale: null, desc: "Cat8 shielded ethernet patch cable with gold-plated RJ45 connectors." },
    { name: "Gaming RGB Fan Pack 3", price: 3999, sale: 3299, desc: "3-pack 120mm addressable RGB case fans with controller hub." },
    { name: "Mechanical Numpad Hot-swap", price: 4999, sale: 3999, desc: "TKL hot-swappable mechanical numpad with per-key RGB. PC and Mac compatible." },
  ],
  "beauty-skincare": [
    { name: "Vitamin C Serum 30ml", price: 3999, sale: 3299, desc: "15% Vitamin C brightening serum with hyaluronic acid. Reduces dark spots." },
    { name: "Hyaluronic Acid Moisturiser", price: 3499, sale: null, desc: "Oil-free hydrating moisturiser with triple hyaluronic acid complex." },
    { name: "Retinol Night Cream 50ml", price: 4999, sale: 3999, desc: "0.5% retinol anti-aging night cream with peptides and niacinamide." },
    { name: "Niacinamide Toner 200ml", price: 2799, sale: 2299, desc: "10% niacinamide balancing toner to minimise pores and control sebum." },
    { name: "SPF 50 Sunscreen Fluid", price: 2999, sale: null, desc: "Lightweight SPF 50 PA++++ sunscreen fluid. Non-greasy and fast-absorbing." },
    { name: "Facial Cleansing Brush", price: 3499, sale: 2799, desc: "Silicone facial cleansing brush with two-speed rotation. Waterproof." },
    { name: "Eye Cream Peptide Complex", price: 4499, sale: null, desc: "Peptide-rich eye cream targeting puffiness and dark circles." },
    { name: "Sheet Mask Set 10-Pack", price: 2499, sale: 1999, desc: "10-variety Korean sheet mask set with collagen and brightening formulas." },
    { name: "Micellar Cleansing Water 400ml", price: 1999, sale: null, desc: "Gentle micellar water that removes makeup and SPF without rinsing." },
    { name: "Jade Roller and Gua Sha Set", price: 2999, sale: 2499, desc: "Natural jade roller and gua sha facial massage set. Depuffs and sculpts." },
    { name: "Salicylic Acid Face Wash", price: 1799, sale: 1499, desc: "2% salicylic acid daily face wash for acne-prone and oily skin types." },
    { name: "Under Eye Patches 60 Pairs", price: 2499, sale: null, desc: "Collagen under-eye hydrogel patches for instant brightening and de-puffing." },
    { name: "Brightening Clay Face Mask", price: 2299, sale: 1899, desc: "Kaolin clay brightening mask with turmeric and niacinamide. 100ml." },
    { name: "BB Cream SPF 30 Tinted", price: 2999, sale: null, desc: "Lightweight BB cream with SPF 30. Tinted moisturiser and skin care in one." },
    { name: "Lip Plumping Gloss Set 4pc", price: 1999, sale: 1599, desc: "Set of 4 non-sticky lip plumping glosses with natural peptide formula." },
  ],
  "hair-care": [
    { name: "Ionic Hair Dryer 2200W", price: 7999, sale: 6499, desc: "Professional 2200W ionic hair dryer with concentrator and diffuser attachments." },
    { name: "Argan Oil Hair Serum 100ml", price: 2999, sale: null, desc: "Pure Moroccan argan oil serum for frizz control and shine. 100ml." },
    { name: "Hair Growth Scalp Oil", price: 3499, sale: 2799, desc: "Biotin-infused scalp treatment oil to promote hair thickness and growth." },
    { name: "Sulphate-Free Shampoo 400ml", price: 2499, sale: null, desc: "Sulphate-free gentle cleansing shampoo for colour-treated and damaged hair." },
    { name: "Deep Conditioning Hair Mask", price: 3299, sale: 2699, desc: "Keratin-rich deep conditioning hair mask. Restores strength and elasticity." },
    { name: "Boar Bristle Paddle Brush", price: 2799, sale: null, desc: "Natural boar bristle paddle brush for smoothing and distributing natural oils." },
    { name: "Satin Sleep Hair Bonnet", price: 1499, sale: 1199, desc: "Pure satin sleep bonnet for protecting curls and reducing breakage overnight." },
    { name: "Ceramic Hair Straightener", price: 9999, sale: 7999, desc: "Professional ceramic hair straightener with floating plates and ionic technology." },
    { name: "Curl Defining Cream", price: 2299, sale: null, desc: "Lightweight curl defining cream with flaxseed extract. No crunch formula." },
    { name: "Scalp Massager Silicone", price: 1499, sale: 1199, desc: "Silicone scalp massager for stimulating blood flow and removing product buildup." },
    { name: "Claw Hair Clip Set 12pcs", price: 999, sale: null, desc: "Set of 12 strong claw hair clips in assorted sizes and neutral tones." },
    { name: "Biotin Hair Vitamins 60ct", price: 2999, sale: 2399, desc: "Biotin and collagen hair supplements for strength and growth. 60 capsules." },
    { name: "Dry Shampoo 200ml", price: 2299, sale: 1799, desc: "Volumising dry shampoo that absorbs oil and refreshes hair between washes." },
    { name: "Heat Protectant Spray 230C", price: 1999, sale: null, desc: "Thermal protection spray up to 230 degrees C for all heat styling tools." },
    { name: "Wide Tooth Detangling Comb", price: 799, sale: null, desc: "Seamless wide-tooth comb for detangling wet and curly hair without breakage." },
  ],
  "home-decor": [
    { name: "Macrame Wall Hanging 60x90cm", price: 3999, sale: 3299, desc: "Handwoven boho macrame wall tapestry in natural cotton. 60x90cm." },
    { name: "Scented Soy Candle Set 3pc", price: 3499, sale: 2799, desc: "Set of 3 hand-poured soy wax candles in linen, cedar, and amber scents." },
    { name: "Geometric Ceramic Vase Set", price: 4999, sale: null, desc: "Set of 3 matte ceramic geometric vases in varying heights. Neutral tones." },
    { name: "Solid Oak Photo Frame Set 4", price: 2999, sale: 2399, desc: "Set of 4 solid oak photo frames in 4x6, 5x7, and 8x10 sizes." },
    { name: "LED Fairy Light Curtain 3x3m", price: 2499, sale: 1999, desc: "3x3m LED fairy light curtain with 8 lighting modes and USB power." },
    { name: "Stonewashed Linen Pillow Covers", price: 2299, sale: null, desc: "Set of 4 stonewashed linen pillow covers in earth tones. 45x45cm." },
    { name: "Aromatherapy Ultrasonic Diffuser", price: 4499, sale: 3699, desc: "Ultrasonic essential oil diffuser with 7-colour LED and auto-off timer." },
    { name: "Seagrass Storage Basket Set 3", price: 5999, sale: 4799, desc: "Set of 3 handwoven seagrass storage baskets with leather handles." },
    { name: "Abstract Canvas Print 60x80cm", price: 4999, sale: null, desc: "Ready-to-hang abstract canvas print in warm earth tones. 60x80cm." },
    { name: "Floating Pine Wall Shelf Set 3", price: 3999, sale: 3299, desc: "Set of 3 solid pine floating wall shelves with invisible wall brackets." },
    { name: "Faux Fur Throw Blanket 130x150", price: 4499, sale: 3699, desc: "Super-soft faux fur throw blanket in 130x150cm. Perfect for sofas and beds." },
    { name: "Nordic Ceramic Table Lamp", price: 6999, sale: 5499, desc: "Nordic-style ceramic table lamp with linen shade and touch dimmer." },
    { name: "Pampas Grass Decor Bundle", price: 2999, sale: null, desc: "Dried pampas grass bundle for vase arrangements and boho home styling." },
    { name: "Marble Effect Decorative Tray", price: 3499, sale: 2799, desc: "Marble-effect decorative tray for coffee table and dresser organisation." },
    { name: "Round Mirror Rattan Frame 50cm", price: 7999, sale: 6499, desc: "50cm round mirror with handwoven natural rattan frame. Wall mounted." },
  ],
  "kitchen-dining": [
    { name: "Pre-Seasoned Cast Iron Skillet", price: 7999, sale: 6499, desc: "Pre-seasoned cast iron skillet. Even heat distribution. Oven safe to 260C." },
    { name: "Vacuum Sealed Container Set 8", price: 4999, sale: 3999, desc: "Set of 8 airtight vacuum food containers in BPA-free borosilicate glass." },
    { name: "Electric Kettle 1.7L Steel", price: 5999, sale: 4799, desc: "1.7L stainless steel electric kettle with temperature control and keep warm." },
    { name: "German Steel Knife Block Set 6", price: 9999, sale: 7999, desc: "German steel 6-piece knife set with hardwood block. Full tang construction." },
    { name: "Bamboo Cutting Board XL", price: 3499, sale: null, desc: "Extra-large bamboo cutting board with juice groove and non-slip feet." },
    { name: "Tri-Ply Stainless Cookware Set", price: 19999, sale: 15999, desc: "5-piece tri-ply stainless steel cookware set. Induction and oven compatible." },
    { name: "High Speed Blender 1200W", price: 11999, sale: 9499, desc: "Professional 1200W high-speed blender for smoothies, soups, and nut butters." },
    { name: "French Press Coffee Maker 1L", price: 3999, sale: 3299, desc: "Double-walled stainless steel French press. 1-litre capacity." },
    { name: "Silicone Baking Mat Set 2pc", price: 1999, sale: null, desc: "Set of 2 reusable non-stick silicone baking mats. Half sheet size." },
    { name: "Digital Kitchen Scale 5kg", price: 2499, sale: 1999, desc: "5kg precision digital kitchen scale with tare function. Accurate to 1g." },
    { name: "BPA-Free Salad Spinner 5L", price: 3499, sale: null, desc: "BPA-free salad spinner with pull-cord mechanism. 5-litre capacity." },
    { name: "Rotating Spice Rack 24-Jar", price: 4999, sale: 3999, desc: "Rotating countertop spice rack with 24 glass jars and stainless steel lids." },
    { name: "Heavy Granite Mortar Pestle 2L", price: 3999, sale: null, desc: "Heavy 2-litre granite mortar and pestle for grinding spices and herbs." },
    { name: "Toaster Oven Convection 20L", price: 12999, sale: 9999, desc: "20-litre toaster oven with convection fan and rotisserie spit." },
    { name: "Electric Pressure Cooker 6Qt", price: 17999, sale: 14999, desc: "6-quart 7-in-1 electric pressure cooker with 14 smart programs." },
  ],
  "bedroom-sleep": [
    { name: "Egyptian Cotton Sheet Set King", price: 8999, sale: 6999, desc: "400-thread-count Egyptian cotton sheet set. King size. Cloud-soft finish." },
    { name: "Memory Foam Pillow Pair", price: 6999, sale: 5499, desc: "Contour memory foam pillows with cooling gel layer. Hypoallergenic cover." },
    { name: "Weighted Blanket 7kg 150x200", price: 9999, sale: 7999, desc: "7kg deep-pressure therapy weighted blanket. 150x200cm. Machine washable." },
    { name: "Thermal Blackout Curtain Pair", price: 7999, sale: 6499, desc: "Thermal blackout curtains. 100% light blocking. Energy-saving insulation." },
    { name: "Under Bed Storage Organiser Set", price: 3999, sale: null, desc: "Set of 2 breathable fabric under-bed storage organisers with clear lid." },
    { name: "Bamboo Mattress Topper King 8cm", price: 11999, sale: 9499, desc: "Bamboo-covered 8cm memory foam mattress topper. King size. Cooling cover." },
    { name: "Touch Control Bedside LED Lamp", price: 3499, sale: 2799, desc: "Touch-control bedside lamp with 3 brightness levels and USB charging port." },
    { name: "White Noise Sound Machine", price: 4999, sale: 3999, desc: "Sound therapy machine with 20 non-looping sounds for better sleep." },
    { name: "Microfibre Duvet King 13.5 TOG", price: 8999, sale: 6999, desc: "King size 13.5 TOG microfibre anti-allergy duvet insert. Machine washable." },
    { name: "Waterproof Pillow Protectors 4pk", price: 2499, sale: null, desc: "Waterproof breathable pillow protectors with zip closure. Set of 4." },
    { name: "Bedside Hanging Organiser Caddy", price: 2999, sale: 2399, desc: "Bedside hanging caddy with phone holder, remote pocket, and mesh storage." },
    { name: "Velvet Cushion Cover Set 4pc", price: 3499, sale: 2799, desc: "Set of 4 luxury velvet cushion covers in muted jewel tones. 50x50cm." },
    { name: "Lavender Sleep Pillow Spray", price: 1999, sale: null, desc: "Pillow and room spray with 100% natural lavender essential oil. 100ml." },
    { name: "Double-Sided Sherpa Blanket", price: 3999, sale: 3299, desc: "Double-sided super soft sherpa fleece blanket. 150x200cm throw." },
    { name: "Smart Alarm Clock Wireless Charge", price: 3999, sale: 3299, desc: "Smart alarm clock with wireless charging pad and ambient sunrise light." },
  ],
  "outdoor-camping": [
    { name: "Waterproof Dome Tent 4-Person", price: 14999, sale: 11999, desc: "4-person waterproof dome tent with two rooms and full fly. Easy setup." },
    { name: "Mummy Sleeping Bag -10C", price: 8999, sale: 6999, desc: "Mummy sleeping bag rated to -10C with water-resistant outer shell." },
    { name: "Portable Folding Camp Chair", price: 4999, sale: 3999, desc: "Portable folding camp chair with cup holder and carry bag. 120kg capacity." },
    { name: "Rechargeable Headlamp 800 Lumen", price: 2999, sale: 2499, desc: "800-lumen rechargeable headlamp with red night vision mode. IPX4 rated." },
    { name: "Aluminum Camp Cookware Set 4", price: 6999, sale: 5499, desc: "Lightweight anodized aluminum camp cookware set for 4. With mesh bag." },
    { name: "50L Hiking Backpack Rain Cover", price: 9999, sale: 7999, desc: "50L hiking backpack with rain cover, hip belt, and hydration sleeve." },
    { name: "21-Function Steel Multi-Tool", price: 3999, sale: 3299, desc: "21-function stainless steel multi-tool with pliers, knife, and saw. With case." },
    { name: "Carbon Fibre Trekking Poles Pair", price: 5999, sale: 4799, desc: "Collapsible carbon fibre trekking poles with cork grips and wrist straps." },
    { name: "Ferrocerium Fire Steel Starter", price: 1499, sale: null, desc: "Ferrocerium fire steel striker with 12,000 strikes and natural handle." },
    { name: "Waterproof Dry Bag 20L Roll-Top", price: 3499, sale: 2799, desc: "Roll-top waterproof dry bag. 20-litre capacity. 500D PVC fabric." },
    { name: "Collapsible LED Camp Lantern", price: 3999, sale: null, desc: "360 degree LED camp lantern with 4 lighting modes and USB charging." },
    { name: "Nylon Camping Hammock 2-Person", price: 5999, sale: 4499, desc: "Lightweight nylon camping hammock for two with carabiners and straps." },
    { name: "Vacuum Insulated Flask 1L", price: 3499, sale: null, desc: "Double-wall vacuum insulated stainless steel flask. 24hr cold, 12hr hot." },
    { name: "Bug Repellent Wristbands 10pk", price: 1499, sale: null, desc: "Natural DEET-free insect repellent wristbands. 300-hour protection." },
    { name: "Foldable Solar Charger 20W", price: 7999, sale: 6499, desc: "20W foldable solar panel charger for USB devices. Waterproof and lightweight." },
  ],
  "travel-bags": [
    { name: "ABS Hardshell Spinner 28-inch", price: 19999, sale: 15999, desc: "Lightweight ABS hardshell spinner suitcase with TSA lock. 28-inch check-in." },
    { name: "Polycarbonate Cabin Bag 20-inch", price: 9999, sale: 7999, desc: "Polycarbonate 20-inch cabin spinner bag with USB charging port and TSA lock." },
    { name: "Anti-Theft Backpack 30L USB", price: 8999, sale: 7499, desc: "Hidden zip anti-theft backpack with USB port and padded laptop sleeve." },
    { name: "Full-Grain Leather Duffle 45L", price: 12999, sale: 10499, desc: "Full-grain leather weekend duffle with shoe compartment. 45L capacity." },
    { name: "Packing Cube Set 8-Piece", price: 3999, sale: 3299, desc: "8-piece packing cube organiser set in premium ripstop nylon." },
    { name: "Hanging Toiletry Bag", price: 2999, sale: null, desc: "Hanging toiletry organiser with hook and multiple compartments. Water resistant." },
    { name: "RFID Passport Wallet Slim", price: 2499, sale: 1999, desc: "RFID-blocking travel passport wallet with card slots and document pocket." },
    { name: "Digital Luggage Scale 50kg", price: 1999, sale: null, desc: "Portable digital luggage scale up to 50kg with tare function." },
    { name: "Memory Foam Travel Neck Pillow", price: 3499, sale: 2799, desc: "Ergonomic memory foam neck travel pillow with snap closure and hood." },
    { name: "Compression Packing Cube Set 4", price: 3999, sale: null, desc: "Set of 4 compression packing cubes to reduce suitcase volume by 60%." },
    { name: "RFID Carbon Fibre Slim Wallet", price: 2999, sale: 2499, desc: "Slim RFID carbon fibre wallet with pop-up card ejector. Holds 8 cards." },
    { name: "Foldable Ripstop Tote 25L", price: 1499, sale: null, desc: "Foldable ripstop nylon tote bag. Packs into small pouch. 25L capacity." },
    { name: "Travel Cable Organiser Pouch", price: 1999, sale: 1599, desc: "Premium travel pouch for organising cables, chargers, and accessories." },
    { name: "Universal Travel Adapter 4-USB", price: 2999, sale: 2399, desc: "All-in-one universal travel adapter for 150+ countries with 4 USB ports." },
    { name: "Drawstring Travel Shoe Bags 3pk", price: 1499, sale: null, desc: "Drawstring travel shoe bags in premium non-woven fabric. Pack of 3." },
  ],
  "jewelry-watches": [
    { name: "Minimalist Quartz Watch Mesh", price: 8999, sale: 6999, desc: "Japanese quartz movement watch with mesh stainless steel strap. 40mm case." },
    { name: "18K Gold-Plated Cuban Chain", price: 5999, sale: null, desc: "18K gold-plated Cuban link chain necklace. 50cm length. Tarnish resistant." },
    { name: "Stainless Steel Bracelet Set 5", price: 3999, sale: 3299, desc: "Set of 5 stainless steel cuff and chain bracelets in gold and silver." },
    { name: "Freshwater Pearl Stud Earrings", price: 2999, sale: null, desc: "Freshwater pearl stud earrings with sterling silver post. 8mm pearl." },
    { name: "Crystal Pendant Necklace 45cm", price: 2499, sale: 1999, desc: "Swarovski crystal teardrop pendant on 45cm gold-plated chain." },
    { name: "316L Steel Engravable Signet Ring", price: 2999, sale: 2499, desc: "Engravable signet ring in 316L stainless steel. Available in S-XL sizes." },
    { name: "Stainless Steel Hoop Set 6pc", price: 2499, sale: null, desc: "Set of 6 stainless steel hoop earrings in varying sizes. Gold and silver." },
    { name: "Vintage Leather Strap Watch", price: 6999, sale: 5499, desc: "Vintage-inspired watch with genuine leather strap and automatic movement." },
    { name: "CZ Tennis Chain Bracelet", price: 4999, sale: 3999, desc: "Cubic zirconia tennis bracelet in rhodium-plated brass. 7-inch length." },
    { name: "Birthstone Stacking Ring Set 12", price: 3499, sale: null, desc: "Set of 12 birthstone stacking rings in 925 sterling silver plated brass." },
    { name: "3-Layer Layered Choker Necklace", price: 2799, sale: 2299, desc: "3-layer adjustable choker necklace with coin and chain details in gold tone." },
    { name: "Premium Apple Watch Leather Band", price: 2499, sale: null, desc: "Premium leather and milanese loop watch bands for Apple Watch and Samsung." },
    { name: "Sterling Silver Cufflinks Box Set", price: 3999, sale: null, desc: "925 sterling silver round cufflinks in presentation box. Classic formal style." },
    { name: "Charm Bead Expandable Bracelet", price: 3499, sale: 2799, desc: "Expandable charm bracelet with 5 included charms. Compatible with Pandora-style." },
    { name: "Pilot Chronograph 42mm Watch", price: 12999, sale: 10499, desc: "Stainless steel pilot chronograph with tachymeter bezel. 42mm. 5ATM water resist." },
  ],
  "shoes-footwear": [
    { name: "White Leather Low-Top Sneakers", price: 7999, sale: 6499, desc: "Clean white genuine leather low-top sneakers with rubber cupsole. Unisex sizing." },
    { name: "Suede Chelsea Boots", price: 9999, sale: 7999, desc: "Classic suede Chelsea boots with elastic side panels and stacked heel." },
    { name: "Cushioned Neutral Running Shoes", price: 8999, sale: 6999, desc: "Neutral cushioned running shoes with breathable engineered mesh upper." },
    { name: "Genuine Leather Penny Loafers", price: 8999, sale: null, desc: "Genuine leather penny loafers with leather outsole. Business casual versatile." },
    { name: "Jute-Sole Canvas Espadrilles", price: 3999, sale: 3299, desc: "Jute-soled canvas espadrilles. Summer essential. Available in 5 colors." },
    { name: "Block Heel Ankle Boots Faux Leather", price: 7999, sale: 6499, desc: "Women's faux leather ankle boots with 6cm block heel and side zip." },
    { name: "Chunky Platform Sporty Trainers", price: 5999, sale: 4799, desc: "Platform chunky trainers in faux leather with contrast rubber outsole." },
    { name: "Cork Footbed Buckle Sandals", price: 4999, sale: 3999, desc: "Contoured cork footbed sandals with adjustable buckle straps. Unisex sizing." },
    { name: "Full-Grain Brogue Oxford Shoes", price: 9999, sale: 7999, desc: "Full-grain leather brogue oxford shoes with leather outsole. Men's formal." },
    { name: "Memory Foam Fluffy Indoor Slippers", price: 2499, sale: null, desc: "Memory foam fluffy indoor slippers with anti-slip rubber sole. Unisex." },
    { name: "Square Toe Flat Mules Slip-On", price: 4999, sale: 3999, desc: "Faux leather slip-on mules with square toe and flat kitten heel." },
    { name: "Tall Rubber Wellington Boots", price: 6999, sale: 5499, desc: "Tall rubber wellington boots with cushioned insole. Waterproof and easy-clean." },
    { name: "Contoured EVA Sports Sliders", price: 2999, sale: null, desc: "Contoured EVA sports sliders with textured footbed. Pool and gym use." },
    { name: "Mid-Cut Waterproof Hiking Boot", price: 12999, sale: 9999, desc: "Mid-cut waterproof hiking boot with Vibram-style outsole and ankle support." },
    { name: "Strappy Wedge Sandals 8cm", price: 4999, sale: 3999, desc: "Strappy wedge sandals in vegan leather with 8cm wedge heel. Occasion-ready." },
  ],
  "books-stationery": [
    { name: "A5 Genuine Leather Dot Journal", price: 2999, sale: null, desc: "A5 genuine leather journal with 200 pages of 120gsm dot-grid paper." },
    { name: "Premium Gel Pen Set 24 Colors", price: 2499, sale: 1999, desc: "24-colour premium gel pen set with fast-dry ink and comfortable grip." },
    { name: "Bamboo Desk Organiser Set 5pc", price: 3999, sale: 3299, desc: "5-piece bamboo desk organiser set with compartments for stationery and devices." },
    { name: "2026 Hardcover Weekly Planner", price: 2499, sale: null, desc: "2026 weekly and monthly hardcover planner with goal-setting pages and habit trackers." },
    { name: "Botanical Washi Tape Set 30 Rolls", price: 1999, sale: 1599, desc: "30-roll washi tape set in botanical and minimalist patterns. 15mm width." },
    { name: "Pastel Sticky Note Mega Pack 800", price: 1499, sale: null, desc: "Assorted sticky notes in pastel colors. 800 sheets across 10 pad sizes." },
    { name: "Professional Mechanical Pencil Set 5", price: 1999, sale: 1599, desc: "Set of 5 professional mechanical pencils in 0.3mm, 0.5mm, and 0.7mm leads." },
    { name: "Watercolor Pan Set 36 Colors", price: 4499, sale: 3699, desc: "Professional 36-colour watercolor pan set with two round brushes." },
    { name: "Height-Adjustable Bamboo Book Stand", price: 2999, sale: null, desc: "Height-adjustable bamboo book stand with phone holder slot." },
    { name: "Stainless Steel Fountain Pen Set", price: 5999, sale: 4799, desc: "Stainless steel fountain pen with 6 ink cartridges and hardcover case." },
    { name: "Index Flashcard Set 300 Cards", price: 999, sale: null, desc: "300 blank index cards with ruled lines in 3x5 and 4x6 sizes with case." },
    { name: "Professional Acrylic Paint Set 20", price: 3499, sale: 2799, desc: "Professional 20-colour acrylic paint set in 60ml tubes with palette knife." },
    { name: "Complete Calligraphy Starter Kit", price: 3999, sale: 3299, desc: "Complete calligraphy kit with dip pen, nibs, ink, and practice sheets." },
    { name: "A4 Expanding Document Organiser", price: 2499, sale: null, desc: "A4 expanding document organiser with 13 tabbed pockets and zip closure." },
    { name: "Pressure-Sensitive Drawing Tablet A4", price: 12999, sale: 10999, desc: "Pressure-sensitive A4 digital drawing tablet compatible with Photoshop and Procreate." },
  ],
  "toys-hobbies": [
    { name: "500-Piece Creative Building Bricks", price: 3999, sale: 3299, desc: "500-piece creative building brick set compatible with all major brands." },
    { name: "4WD Off-Road RC Car 1:16", price: 7999, sale: 6499, desc: "1:16 scale 4WD off-road RC car with 2.4GHz controller. 30km/h speed." },
    { name: "1000-Piece Premium Jigsaw Puzzle", price: 2999, sale: null, desc: "1000-piece premium jigsaw puzzle with art print. Includes storage bag." },
    { name: "Mini Foldable Drone with Camera", price: 14999, sale: 11999, desc: "Mini foldable drone with 720p HD camera. 20min flight time. Beginner mode." },
    { name: "DIY Slime Making Kit Complete", price: 2499, sale: 1999, desc: "DIY slime making kit with glue, activator, glitter, and foam beads." },
    { name: "Adult Paint by Numbers Kit 40x50", price: 3499, sale: 2799, desc: "Linen canvas paint-by-numbers kit for adults. 40x50cm with 24 acrylic colours." },
    { name: "Electric Model Train Set", price: 11999, sale: 9499, desc: "Electric model train set with locomotive, 3 carriages, and oval track." },
    { name: "Strategy Board Game 2-6 Players", price: 4999, sale: null, desc: "Premium strategy board game for 2-6 players. Age 10+. Includes 200+ pieces." },
    { name: "Magnetic Building Tiles 64pc STEM", price: 5999, sale: 4799, desc: "64-piece magnetic building tiles for 3D construction. STEM learning toy." },
    { name: "Full-Drill Diamond Painting 40x50", price: 2999, sale: 2399, desc: "Full-drill diamond painting kit with canvas, gems, and applicator tools." },
    { name: "Waterproof RC Speed Boat", price: 9999, sale: 7999, desc: "2.4GHz waterproof remote control speed boat with 25km/h top speed." },
    { name: "Anti-Anxiety Fidget Cube Set 3", price: 1499, sale: null, desc: "Set of 3 anti-anxiety fidget cubes with click, roll, spin, and flip features." },
    { name: "Popular Card Game Bundle 5-in-1", price: 2499, sale: null, desc: "Bundle of 5 popular card games. Great for family nights." },
    { name: "40-Experiment STEM Science Kit", price: 4499, sale: 3699, desc: "40-experiment STEM science kit for ages 8-12. Safe and educational." },
    { name: "Large Delta Kite 80m String", price: 2999, sale: null, desc: "Large delta kite with 80m string. Ripstop nylon with fiberglass frame." },
  ],
  "pet-supplies": [
    { name: "No-Pull Dog Harness Reflective M", price: 3499, sale: 2799, desc: "Padded no-pull dog harness with reflective strips and handle. Medium size." },
    { name: "5-Tier Cat Tree Tower 150cm", price: 12999, sale: 9999, desc: "5-tier cat tree with scratching post, perches, and hanging toys. 150cm tall." },
    { name: "6-Meal Programmable Auto Pet Feeder", price: 9999, sale: 7999, desc: "6-meal programmable automatic pet feeder with voice recorder. 4L capacity." },
    { name: "5-in-1 Cordless Pet Grooming Kit", price: 5999, sale: 4799, desc: "Cordless 5-in-1 pet grooming clipper set with attachments and carry case." },
    { name: "Large Memory Foam Orthopedic Dog Bed", price: 8999, sale: 6999, desc: "Large memory foam orthopedic dog bed with removable washable cover." },
    { name: "Self-Rolling Interactive Pet Ball", price: 2999, sale: null, desc: "Self-rolling USB rechargeable interactive ball for cats and dogs." },
    { name: "Portable Pet Water Bottle 350ml", price: 1999, sale: 1599, desc: "350ml leak-proof portable water bottle with pop-up drinking bowl for pets." },
    { name: "Enclosed Cat Litter Box Carbon Filter", price: 5999, sale: 4799, desc: "Enclosed hooded cat litter box with carbon filter lid and scoop." },
    { name: "Pet Carrier Backpack Mesh Window", price: 7999, sale: 6499, desc: "Mesh-window pet carrier backpack for cats and small dogs up to 8kg." },
    { name: "Cotton Rope Chew Toy Set 6pc", price: 1999, sale: null, desc: "Set of 6 durable cotton rope chew toys for dogs of all sizes." },
    { name: "Weighted Calming Pet Blanket", price: 3499, sale: 2799, desc: "Anxiety-relief ultra-soft pet blanket with weighted design. 90x90cm." },
    { name: "Non-Slip Steel Pet Bowl Set 2pc", price: 2499, sale: null, desc: "Set of 2 non-slip stainless steel pet bowls with rubber base. 1.5L each." },
    { name: "Real-Time GPS Pet Tracker", price: 7999, sale: 6499, desc: "Real-time GPS pet tracker with activity monitoring and geofence alerts." },
    { name: "Window-Mounted Cat Perch Suction", price: 3999, sale: 3299, desc: "Sturdy window-mounted cat perch with suction cups. Holds up to 10kg." },
    { name: "Reflective Waterproof Dog Raincoat", price: 3499, sale: null, desc: "Reflective waterproof dog raincoat with leash hole. Sizes S-XXL." },
  ],
};

// ─── Helpers ────────────────────────────────────────────────────────────────
function uuid() { return crypto.randomUUID(); }
function slugify(str) { return str.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""); }
function log(msg) { console.log(`[${new Date().toLocaleTimeString()}] ${msg}`); }
function ok(label) { console.log(`  ✓ ${label}`); }

// ─── Main Seeder ─────────────────────────────────────────────────────────────
async function main() {
  console.log("\n╔══════════════════════════════════════════════════════╗");
  console.log("║   ZedDrop — Surge Dropship Store Seeder              ║");
  console.log("╚══════════════════════════════════════════════════════╝\n");

  // ── 1. Create Auth User ──────────────────────────────────────────────────
  log("Creating Supabase Auth user...");
  const { data: authData, error: authError } = await supabase.auth.admin.createUser({
    email: STORE_EMAIL,
    password: STORE_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: "ZedDrop Owner" },
  });

  let userId;

  if (authError) {
    if (authError.message && authError.message.toLowerCase().includes("already")) {
      log("User already exists, looking up...");
      const { data: listData } = await supabase.auth.admin.listUsers({ perPage: 1000 });
      const existing = listData?.users?.find(u => u.email === STORE_EMAIL);
      if (!existing) { console.error("Cannot find existing user."); process.exit(1); }
      userId = existing.id;
      ok(`Using existing user: ${userId}`);
    } else {
      console.error("Auth error:", authError.message);
      process.exit(1);
    }
  } else {
    userId = authData?.user?.id;
    ok(`Auth user created: ${userId}`);
  }

  // ── 2. Create or Find Store ───────────────────────────────────────────
  log("Locating or creating store record...");
  let storeId;
  let finalSlug = STORE_SLUG;

  // Check if store with slug 'zeddrop' already exists
  const { data: existingStore } = await supabase
    .from("stores")
    .select("id, slug")
    .eq("slug", STORE_SLUG)
    .single();

  if (existingStore) {
    storeId = existingStore.id;
    finalSlug = existingStore.slug;
    ok(`Found existing store: ${storeId} (slug: ${finalSlug})`);
    
    // Update theme config on existing store
    await supabase.from("stores").update({
      theme_config: { activeDraft: SURGE_THEME_STATE, published: SURGE_THEME_STATE, history: [] },
    }).eq("id", storeId);
  } else {
    storeId = uuid();
    const { error: storeError } = await supabase.from("stores").insert({
      id: storeId,
      name: STORE_NAME,
      slug: STORE_SLUG,
      whatsapp_number: STORE_WHATSAPP,
      contact_number: STORE_WHATSAPP,
      theme_config: {
        activeDraft: SURGE_THEME_STATE,
        published: SURGE_THEME_STATE,
        history: [],
      },
    });

    if (storeError) {
      console.error("Store creation error:", storeError);
      process.exit(1);
    }
    ok(`Store created: ${storeId} (slug: ${finalSlug})`);
  }

  // ── 3. Create Profile ────────────────────────────────────────────────
  log("Linking profile (user -> store)...");
  const { data: existingProf } = await supabase.from("profiles").select("id").eq("user_id", userId).single();
  if (!existingProf) {
    await supabase.from("profiles").insert({ id: uuid(), user_id: userId, store_id: storeId });
    ok(`Profile linked: user ${userId.slice(0, 8)}... → store ${storeId.slice(0, 8)}...`);
  } else {
    await supabase.from("profiles").update({ store_id: storeId }).eq("user_id", userId);
    ok(`Profile updated to store ${storeId.slice(0, 8)}...`);
  }

  // ── 4. Check or Create 20 Categories ─────────────────────────────────
  log("Ensuring 20 categories exist...");
  const categoryIdMap = {};
  
  // Fetch existing categories for store
  const { data: existingCats } = await supabase
    .from("categories")
    .select("id, slug")
    .eq("store_id", storeId);

  for (const c of existingCats || []) {
    categoryIdMap[c.slug] = c.id;
  }

  // Filter missing categories
  const missingCats = CATEGORIES.filter(cat => !categoryIdMap[cat.slug]);
  if (missingCats.length > 0) {
    const categoryRows = missingCats.map((cat, idx) => ({
      id: uuid(),
      store_id: storeId,
      name: cat.name,
      slug: cat.slug,
      image_url: cat.imageUrl,
      sort_order: Object.keys(categoryIdMap).length + idx,
    }));

    const { data: insertedCats, error: catError } = await supabase
      .from("categories")
      .insert(categoryRows)
      .select("id, slug");

    if (catError) { console.error("Category error:", catError); process.exit(1); }
    for (const cat of (insertedCats || [])) { categoryIdMap[cat.slug] = cat.id; }
  }
  ok(`${Object.keys(categoryIdMap).length} categories ready`);

  // ── 5. Create 300 Products + Images ────────────────────────────────────
  log("Creating 300 products (15 per category)...");
  let totalProducts = 0;
  const allProductRows = [];
  const allImageRows = [];

  for (const cat of CATEGORIES) {
    const catId = categoryIdMap[cat.slug];
    if (!catId) { console.warn(`  ! No ID for: ${cat.slug}`); continue; }
    const products = PRODUCTS_BY_CATEGORY[cat.slug] || [];
    for (const p of products) {
      const prodId = uuid();
      allProductRows.push({
        id: prodId,
        store_id: storeId,
        category_id: catId,
        name: p.name,
        slug: `${slugify(p.name)}-${Math.random().toString(36).slice(2, 6)}`,
        description: p.desc,
        overview: `<p>${p.desc}</p><p>Order with cash on delivery. Ships nationwide within 24-48 hours. 7-day hassle-free returns.</p>`,
        product_care: "Keep in a dry place. Clean with a damp microfibre cloth.",
        price: p.price,
        sale_price: p.sale || null,
        stock_tracking_enabled: true,
        stock_quantity: Math.floor(Math.random() * 50) + 15,
        status: "published",
        is_hero_featured: Math.random() > 0.85,
      });

      // Product image using category-specific curated imagery
      allImageRows.push({
        id: uuid(),
        product_id: prodId,
        store_id: storeId,
        storage_path: cat.imageUrl,
        alt_text: p.name,
        sort_order: 0,
      });
    }
  }

  // Batch insert products in groups of 50
  for (let i = 0; i < allProductRows.length; i += 50) {
    const batch = allProductRows.slice(i, i + 50);
    const { error: prodError } = await supabase.from("products").insert(batch);
    if (prodError) {
      console.error(`Batch ${Math.floor(i/50)+1} error:`, prodError.message);
    } else {
      totalProducts += batch.length;
      process.stdout.write(`  → Products Batch ${Math.floor(i/50)+1}/${Math.ceil(allProductRows.length/50)} — ${totalProducts} products\r`);
    }
  }
  console.log("");
  ok(`${totalProducts} products seeded`);

  // Batch insert images in groups of 50
  log("Creating product images...");
  let totalImages = 0;
  for (let i = 0; i < allImageRows.length; i += 50) {
    const batch = allImageRows.slice(i, i + 50);
    const { error: imgError } = await supabase.from("product_images").insert(batch);
    if (imgError) {
      console.error(`Image Batch ${Math.floor(i/50)+1} error:`, imgError.message);
    } else {
      totalImages += batch.length;
    }
  }
  ok(`${totalImages} product images linked`);

  // ── Summary ─────────────────────────────────────────────────────────────
  console.log("\n╔══════════════════════════════════════════════════════╗");
  console.log("║   STORE SEEDED SUCCESSFULLY                          ║");
  console.log("╠══════════════════════════════════════════════════════╣");
  console.log(`║  Store Name  : ZedDrop — Premium Dropship Hub        ║`);
  console.log(`║  Store Slug  : ${finalSlug.padEnd(37)}║`);
  console.log(`║  Store ID    : ${storeId.slice(0, 36).padEnd(37)}║`);
  console.log("╠══════════════════════════════════════════════════════╣");
  console.log(`║  Login Email : ${STORE_EMAIL.padEnd(37)}║`);
  console.log(`║  Password    : ${STORE_PASSWORD.padEnd(37)}║`);
  console.log("╠══════════════════════════════════════════════════════╣");
  console.log(`║  Storefront  : /s/${finalSlug.padEnd(33)}║`);
  console.log(`║  Dashboard   : /dashboard (after login)              ║`);
  console.log("╠══════════════════════════════════════════════════════╣");
  console.log("║  Theme       : Surge Dropship (Yellow + Black)       ║");
  console.log("║  Categories  : 20                                    ║");
  console.log(`║  Products    : ${String(totalProducts).padEnd(37)}║`);
  console.log("╚══════════════════════════════════════════════════════╝\n");
}

main().catch(console.error);
