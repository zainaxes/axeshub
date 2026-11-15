/**
 * Axes Hub (https://axeshub.zainaxes.com) — Production SEO, AEO, GEO & Sitelinks Engine
 * Stack Compatibility: Cloudflare Workers / Cloudflare Pages Functions / Hono / TypeScript
 * Compliance: Google Search Essentials & Structured Data Guidelines (November 2026)
 *
 * CRITICAL 2026 POLICY NOTES:
 * 1. Sitelinks Search Box (`SearchAction`) was retired globally by Google in Nov 2024 and is omitted to keep schema clean.
 * 2. `WebSite` schema includes `alternateName: ["AxesHub", "axeshub", "Axes Hub AI"]` so single-word queries for "axeshub"
 *    resolve directly to https://axeshub.zainaxes.com/.
 * 3. `AggregateRating` is intentionally omitted by default to prevent a Google Structured Data Manual Action penalty
 *    for self-serving/hardcoded ratings. Only enable `aggregateRating` once real, user-submitted reviews are rendered visibly on the page.
 * 4. Every Sitelink route MUST return a real HTTP 200 status with unique server-rendered `<title>`, `<meta name="description">`,
 *    `<link rel="canonical">`, `<h1>`, and `BreadcrumbList` JSON-LD (never rely on `#hash` fragments or client-only SPA state).
 */

export interface RouteSeoConfig {
  path: string;
  /** Target 30–60 characters (~600px max desktop width) to prevent Google title rewrites in 2026 */
  title: string;
  /** Target 120–155 characters with clear commercial/informational intent and primary entity mention */
  description: string;
  /** Primary visible H1 heading on the route (must align closely with `<title>`) */
  h1: string;
  /** Concise anchor label used in `<nav>` and `BreadcrumbList` (triggers stacked Google Sitelinks) */
  sitelinkLabel: string;
  /** Short 1-sentence summary displayed below the sitelink title in desktop SERPs */
  sitelinkSummary: string;
  ogType?: 'website' | 'article';
  /** CSS selectors of the most citable definitions on the page for Google AI Mode / Speakable */
  speakableSelectors?: string[];
}

export const SITE_ORIGIN = 'https://axeshub.zainaxes.com';
export const PARENT_BRAND_ORIGIN = 'https://zainaxes.com';

/**
 * Core route map engineered to generate 4–6 stacked direct Sitelinks in Google Search
 * (modeled after the Brevo SERP sitelink layout: Start Free, Pricing, Features, Live Demo, Shopify Alternative, Docs).
 */
export const AXES_HUB_ROUTES: Record<string, RouteSeoConfig> = {
  '/': {
    path: '/',
    title: 'Axes Hub (AxesHub) — AI-Powered E-Commerce SaaS Platform',
    description:
      'Build, launch, and scale your online store with Axes Hub (AxesHub). The AI-powered Shopify alternative with instant store generation and 60fps product previews.',
    h1: 'Axes Hub: The AI-Native E-Commerce Platform Built for Speed',
    sitelinkLabel: 'Axes Hub Home',
    sitelinkSummary: 'AI-powered SaaS e-commerce platform and high-speed Shopify alternative by Zainaxes.',
    ogType: 'website',
    speakableSelectors: ['#aeo-entity-definition', '#core-value-proposition'],
  },
  '/start-free': {
    path: '/start-free',
    title: 'Start for Free. Upgrade Later — Axes Hub AI Store Builder',
    description:
      'Launch your AI-powered online store on Axes Hub for free with zero setup fees. Generate product catalogs, interactive previews, and edge checkout in seconds.',
    h1: 'Start Building on Axes Hub for Free — Upgrade as You Scale',
    sitelinkLabel: 'Start for Free. Upgrade Later',
    sitelinkSummary: 'Launch your AI online store in seconds with zero setup fees and flexible scaling.',
    ogType: 'website',
  },
  '/pricing': {
    path: '/pricing',
    title: 'Axes Hub Pricing — Transparent AI E-Commerce Plans',
    description:
      'Compare Axes Hub (AxesHub) pricing plans. Get built-in AI store generation, interactive product previews, and global edge hosting without paid app bloat.',
    h1: 'Axes Hub Pricing — Simple, Transparent Plans for Every Merchant',
    sitelinkLabel: 'Axes Hub Pricing',
    sitelinkSummary: 'Compare Free Starter, Growth, and Enterprise AI e-commerce plans with zero hidden fees.',
    ogType: 'website',
  },
  '/features': {
    path: '/features',
    title: 'AI Storefront & Merchandising Features — Axes Hub',
    description:
      'Explore Axes Hub AI features: autonomous store generation, 60fps interactive product previews, sub-50ms Cloudflare edge storefronts, and unified order management.',
    h1: 'AI-Powered E-Commerce Features Built Natively Into Axes Hub',
    sitelinkLabel: 'AI Store Builder & Features',
    sitelinkSummary: 'Explore autonomous AI merchandising, interactive product previews, and edge checkout.',
    ogType: 'website',
  },
  '/demo': {
    path: '/demo',
    title: 'Get a Free Axes Hub Demo — Interactive AI Store Sandbox',
    description:
      'Experience Axes Hub live. Test our interactive 60fps product previews, AI catalog generator, and ultra-fast merchant order dashboard in your browser.',
    h1: 'Experience Axes Hub Live — Interactive AI Storefront Demo',
    sitelinkLabel: 'Get a Free Axes Hub Demo',
    sitelinkSummary: 'Test the live interactive AI store builder and 60fps storefront sandbox in your browser.',
    ogType: 'website',
  },
  '/shopify-alternative': {
    path: '/shopify-alternative',
    title: 'Axes Hub vs. Shopify — The AI-Native Shopify Alternative',
    description:
      'See why modern brands switch from Shopify to Axes Hub (AxesHub). Compare storefront speed, native AI automation, and total cost of ownership.',
    h1: 'Axes Hub vs. Shopify: Why Brands Choose an AI-Native Architecture',
    sitelinkLabel: 'Axes Hub vs. Shopify',
    sitelinkSummary: 'Side-by-side comparison of Axes Hub and Shopify across speed, native AI, and cost.',
    ogType: 'article',
  },
  '/docs': {
    path: '/docs',
    title: 'Axes Hub Documentation & Developer API — Zainaxes',
    description:
      'Official Axes Hub documentation, REST & GraphQL edge APIs, webhook references, and step-by-step store migration guides.',
    h1: 'Axes Hub Documentation, API Reference & Migration Guides',
    sitelinkLabel: 'Documentation & API',
    sitelinkSummary: 'Developer guides, headless storefront APIs, webhooks, and 1-click store migration docs.',
    ogType: 'website',
  },
  '/about': {
    path: '/about',
    title: 'About Axes Hub & Zainaxes — Founder & Architecture',
    description:
      'Learn about Axes Hub (AxesHub), engineered by Zain Ul Abidin at Zainaxes to bring edge-native speed and autonomous AI to modern e-commerce.',
    h1: 'About Axes Hub — Engineered by Zainaxes for Next-Gen Commerce',
    sitelinkLabel: 'About Axes Hub',
    sitelinkSummary: 'Meet founder Zain Ul Abidin (Zainaxes) and explore our Cloudflare edge infrastructure.',
    ogType: 'website',
  },
};

/**
 * Generates the complete, 2026-compliant JSON-LD `@graph` for any route on `axeshub.zainaxes.com`.
 */
export function buildJsonLdGraph(routePath: string): string {
  const normalizedPath = routePath === '' ? '/' : routePath;
  const route = AXES_HUB_ROUTES[normalizedPath] ?? AXES_HUB_ROUTES['/'];
  const canonicalUrl = `${SITE_ORIGIN}${route.path === '/' ? '/' : route.path}`;

  // Sitelink navigation routes (ordered by priority for Google's Sitelinks algorithm)
  const sitelinkRoutes = [
    AXES_HUB_ROUTES['/start-free'],
    AXES_HUB_ROUTES['/pricing'],
    AXES_HUB_ROUTES['/features'],
    AXES_HUB_ROUTES['/demo'],
    AXES_HUB_ROUTES['/shopify-alternative'],
    AXES_HUB_ROUTES['/docs'],
  ];

  const graph: Record<string, unknown>[] = [
    // 1. Organization & Parent Entity Verification (Resolves Knowledge Graph & E-E-A-T trust in AI Mode)
    {
      '@type': 'Organization',
      '@id': `${SITE_ORIGIN}/#organization`,
      name: 'Axes Hub',
      alternateName: ['AxesHub', 'axeshub', 'Axes Hub by Zainaxes', 'Zainaxes Axes Hub'],
      url: `${SITE_ORIGIN}/`,
      logo: {
        '@type': 'ImageObject',
        '@id': `${SITE_ORIGIN}/#logo`,
        url: `${SITE_ORIGIN}/icon-512x512.png`,
        contentUrl: `${SITE_ORIGIN}/icon-512x512.png`,
        width: 512,
        height: 512,
        caption: 'Axes Hub Official Logo',
      },
      parentOrganization: {
        '@type': 'Organization',
        '@id': `${PARENT_BRAND_ORIGIN}/#organization`,
        name: 'Zainaxes',
        url: `${PARENT_BRAND_ORIGIN}/`,
      },
      founder: {
        '@type': 'Person',
        '@id': `${PARENT_BRAND_ORIGIN}/#zain-ul-abidin`,
        name: 'Zain Ul Abidin',
        alternateName: 'Zain',
        jobTitle: 'Founder & Lead Systems Architect',
        url: `${PARENT_BRAND_ORIGIN}/`,
        sameAs: [
          'https://www.instagram.com/zainaxes/',
          `${PARENT_BRAND_ORIGIN}/`,
        ],
      },
      sameAs: [
        `${PARENT_BRAND_ORIGIN}/`,
        'https://www.instagram.com/zainaxes/',
      ],
    },

    // 2. WebSite Schema (Required by Google Search Central for Site Names & single-word "axeshub" matching)
    {
      '@type': 'WebSite',
      '@id': `${SITE_ORIGIN}/#website`,
      url: `${SITE_ORIGIN}/`,
      name: 'Axes Hub',
      alternateName: ['AxesHub', 'axeshub', 'Axes Hub AI E-Commerce', 'Zainaxes Axes Hub'],
      description:
        'AI-powered SaaS e-commerce platform and high-speed Shopify alternative with interactive product previews and automated store management.',
      publisher: {
        '@id': `${SITE_ORIGIN}/#organization`,
      },
      inLanguage: 'en-US',
    },

    // 3. SoftwareApplication Schema (Triggers SaaS Rich Result Eligibility in Google Search)
    {
      '@type': ['SoftwareApplication', 'WebApplication'],
      '@id': `${SITE_ORIGIN}/#software`,
      name: 'Axes Hub',
      alternateName: 'AxesHub',
      url: `${SITE_ORIGIN}/`,
      applicationCategory: 'BusinessApplication',
      applicationSubCategory: 'E-Commerce Platform, AI Store Builder',
      operatingSystem: 'Web, Cloud, All Modern Browsers, iOS, Android',
      browserRequirements: 'Requires JavaScript and HTML5 support',
      softwareVersion: '2026.11',
      description:
        'Axes Hub (AxesHub) is a fully AI-powered SaaS e-commerce platform and modern alternative to Shopify featuring autonomous store generation, 60fps interactive product previews, and edge-native order management.',
      Creator: {
        '@id': `${SITE_ORIGIN}/#organization`,
      },
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'USD',
        lowPrice: '0.00',
        highPrice: '99.00',
        offerCount: 3,
        offers: [
          {
            '@type': 'Offer',
            name: 'Start for Free — Starter Plan',
            price: '0.00',
            priceCurrency: 'USD',
            url: `${SITE_ORIGIN}/start-free`,
            description: 'Launch an AI-powered store for free and upgrade later as you grow.',
          },
          {
            '@type': 'Offer',
            name: 'Axes Hub Growth Plan',
            price: '29.00',
            priceCurrency: 'USD',
            url: `${SITE_ORIGIN}/pricing`,
            description: 'Full AI store builder, custom domain, interactive product previews, and 0% platform transaction fees.',
          },
          {
            '@type': 'Offer',
            name: 'Axes Hub Scale Plan',
            price: '99.00',
            priceCurrency: 'USD',
            url: `${SITE_ORIGIN}/pricing`,
            description: 'Multi-region edge storefronts, priority AI merchandising agents, and headless API access.',
          },
        ],
      },
      featureList: [
        'Autonomous AI Storefront & Product Copy Generation',
        'Interactive 60fps Product Previews',
        'Sub-50ms Global Edge Storefront Rendering via Cloudflare',
        'Real-Time Order, Inventory & Fulfillment Management',
        '1-Click Catalog Migration from Shopify',
      ],
      screenshot: `${SITE_ORIGIN}/og-axeshub-cover.png`,
    },

    // 4. SiteNavigationElement / ItemList (Explicitly maps the primary navigation links for Sitelinks)
    {
      '@type': 'ItemList',
      '@id': `${SITE_ORIGIN}/#sitelinks-navigation`,
      name: 'Axes Hub Main Navigation',
      itemListElement: sitelinkRoutes.map((item, idx) => ({
        '@type': 'SiteNavigationElement',
        position: idx + 1,
        name: item.sitelinkLabel,
        description: item.sitelinkSummary,
        url: `${SITE_ORIGIN}${item.path}`,
      })),
    },

    // 5. BreadcrumbList Schema (Active 2026 Rich Result + Critical Sitelinks Hierarchy Signal)
    {
      '@type': 'BreadcrumbList',
      '@id': `${canonicalUrl}#breadcrumb`,
      itemListElement:
        route.path === '/'
          ? [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Axes Hub',
                item: `${SITE_ORIGIN}/`,
              },
            ]
          : [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Axes Hub',
                item: `${SITE_ORIGIN}/`,
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: route.sitelinkLabel,
                item: canonicalUrl,
              },
            ],
    },

    // 6. WebPage + Speakable Schema (Guides AI Overviews & Voice/LLM Citation Extraction)
    {
      '@type': 'WebPage',
      '@id': `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: route.title,
      description: route.description,
      isPartOf: {
        '@id': `${SITE_ORIGIN}/#website`,
      },
      about: {
        '@id': `${SITE_ORIGIN}/#software`,
      },
      breadcrumb: {
        '@id': `${canonicalUrl}#breadcrumb`,
      },
      inLanguage: 'en-US',
      ...(route.speakableSelectors
        ? {
            speakable: {
              '@type': 'SpeakableSpecification',
              cssSelector: route.speakableSelectors,
            },
          }
        : {}),
    },
  ];

  return JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@graph': graph,
    },
    null,
    2
  );
}

/**
 * Generates the complete HTML `<head>` contents for any route on `axeshub.zainaxes.com`.
 */
export function renderSeoHeadTags(routePath: string): string {
  const normalizedPath = routePath === '' ? '/' : routePath;
  const route = AXES_HUB_ROUTES[normalizedPath] ?? AXES_HUB_ROUTES['/'];
  const canonicalUrl = `${SITE_ORIGIN}${route.path === '/' ? '/' : route.path}`;
  const jsonLd = buildJsonLdGraph(normalizedPath);

  return `
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${route.title}</title>
    <meta name="description" content="${route.description}" />
    <meta name="application-name" content="Axes Hub" />
    <meta name="author" content="Zain Ul Abidin (Zainaxes)" />
    <meta name="generator" content="Zainaxes Edge Engine" />

    <!-- Google Search & AI Snippet Directives (Max Preview Eligibility for AI Overviews & Discover) -->
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
    <meta name="googlebot" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />

    <!-- Strict Self-Referencing Canonical URL (Prevents Subdomain Duplicate Content) -->
    <link rel="canonical" href="${canonicalUrl}" />

    <!-- Favicon & App Icons (Compliant with August 2026 Google Search Favicon Guidelines: 48x48 multiple + SVG) -->
    <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png" />
    <link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png" />
    <link rel="icon" type="image/svg+xml" href="/icon.svg" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/site.webmanifest" />
    <meta name="theme-color" content="#2563EB" />

    <!-- Open Graph / Social Discovery Metadata (Reinforces Site Name for Google's Site Name System) -->
    <meta property="og:type" content="${route.ogType ?? 'website'}" />
    <meta property="og:site_name" content="Axes Hub" />
    <meta property="og:title" content="${route.title}" />
    <meta property="og:description" content="${route.description}" />
    <meta property="og:url" content="${canonicalUrl}" />
    <meta property="og:image" content="${SITE_ORIGIN}/og-axeshub-cover.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="Axes Hub (AxesHub) — AI-Powered E-Commerce SaaS Platform" />
    <meta property="og:locale" content="en_US" />

    <!-- X / Twitter Card Metadata -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${route.title}" />
    <meta name="twitter:description" content="${route.description}" />
    <meta name="twitter:image" content="${SITE_ORIGIN}/og-axeshub-cover.png" />

    <!-- Structured Data (@graph JSON-LD) -->
    <script type="application/ld+json">${jsonLd}</script>
  `.trim();
}

/**
 * Semantic Header & Sitelinks Navigation Component (HTML Template)
 * Google's Sitelinks algorithm parses `<header><nav aria-label="Main Navigation">` and
 * standard `<a href="...">` tags with concise anchor text to build the 4-row stacked SERP layout.
 */
export function renderSemanticSitelinksHeader(): string {
  return `
    <header class="w-full border-b border-slate-200 bg-[#F8FAFC] text-[#0F172A]">
      <div class="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <a href="https://axeshub.zainaxes.com/" class="flex items-center gap-2.5 font-semibold tracking-tight text-[#0F172A]" aria-label="Axes Hub Home">
          <img src="/icon.svg" alt="Axes Hub Logo" width="32" height="32" />
          <span class="text-lg font-bold">Axes Hub</span>
        </a>

        <nav aria-label="Main Navigation" class="hidden md:flex items-center gap-6 text-sm font-medium text-slate-700">
          <a href="/features" class="hover:text-[#2563EB] transition-colors">AI Store Builder &amp; Features</a>
          <a href="/pricing" class="hover:text-[#2563EB] transition-colors">Axes Hub Pricing</a>
          <a href="/demo" class="hover:text-[#2563EB] transition-colors">Get a Free Axes Hub Demo</a>
          <a href="/shopify-alternative" class="hover:text-[#2563EB] transition-colors">Axes Hub vs. Shopify</a>
          <a href="/docs" class="hover:text-[#2563EB] transition-colors">Documentation &amp; API</a>
        </nav>

        <div class="flex items-center gap-3">
          <a href="/start-free" class="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E3A8A] transition-colors">
            Start for Free. Upgrade Later
          </a>
        </div>
      </div>
    </header>
  `.trim();
}