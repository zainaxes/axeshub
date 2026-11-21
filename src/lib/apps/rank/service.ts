import { AppMarketService } from "../service";

export interface SeoMetadataRecord {
  id: string;
  store_id: string;
  resource_type: "product" | "collection" | "page" | "store_default";
  resource_id: string;
  title?: string | null;
  description?: string | null;
  canonical_url?: string | null;
  no_index: boolean;
  no_follow: boolean;
  og_image_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SeoRedirectRecord {
  id: string;
  store_id: string;
  source_path: string;
  target_path: string;
  status_code: number;
  hits_count: number;
  last_hit_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SeoSettingsRecord {
  id: string;
  store_id: string;
  robots_txt_custom?: string | null;
  enable_sitemap: boolean;
  enable_json_ld: boolean;
  organization_legal_name?: string | null;
}

export interface SeoAuditIssue {
  id: string;
  severity: "critical" | "warning" | "info";
  resourceType: "product" | "page" | "redirect";
  resourceId: string;
  title: string;
  description: string;
  fixAction: string;
}

export class RankAppService {
  private client: any;
  private appMarket: AppMarketService;

  constructor(client: any) {
    this.client = client;
    this.appMarket = new AppMarketService(client);
  }

  async assertInstalled(storeId: string): Promise<void> {
    const isInstalled = await this.appMarket.isAppInstalled(storeId, "rank");
    if (!isInstalled) {
      throw new Error("Rank application is not installed for this store. Please install it in the App Market.");
    }
  }

  /**
   * Fetches full SEO configuration state for the store.
   */
  async getSeoOverview(storeId: string): Promise<{
    settings: SeoSettingsRecord | null;
    redirects: SeoRedirectRecord[];
    metadataCount: number;
  }> {
    await this.assertInstalled(storeId);

    const [settingsRes, redirectsRes, metaRes] = await Promise.all([
      this.client.from("seo_settings").select("*").eq("store_id", storeId).maybeSingle(),
      this.client.from("seo_redirects").select("*").eq("store_id", storeId).order("created_at", { ascending: false }),
      this.client.from("seo_metadata").select("id", { count: "exact", head: true }).eq("store_id", storeId),
    ]);

    return {
      settings: settingsRes.data || null,
      redirects: redirectsRes.data || [],
      metadataCount: metaRes.count || 0,
    };
  }

  /**
   * Saves or updates metadata for a specific entity.
   */
  async saveMetadata(
    storeId: string,
    params: {
      resourceType: "product" | "collection" | "page" | "store_default";
      resourceId: string;
      title?: string;
      description?: string;
      canonicalUrl?: string;
      noIndex?: boolean;
      noFollow?: boolean;
      ogImageUrl?: string;
    }
  ): Promise<SeoMetadataRecord> {
    await this.assertInstalled(storeId);

    const { data, error } = await this.client
      .from("seo_metadata")
      .upsert(
        {
          store_id: storeId,
          resource_type: params.resourceType,
          resource_id: params.resourceId,
          title: params.title?.trim() || null,
          description: params.description?.trim() || null,
          canonical_url: params.canonicalUrl?.trim() || null,
          no_index: Boolean(params.noIndex),
          no_follow: Boolean(params.noFollow),
          og_image_url: params.ogImageUrl?.trim() || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "store_id, resource_type, resource_id" }
      )
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(`Failed to save SEO metadata: ${error?.message}`);
    }

    return data as SeoMetadataRecord;
  }

  /**
   * Creates or updates a 301/302 URL redirect with loop detection.
   */
  async saveRedirect(
    storeId: string,
    params: { sourcePath: string; targetPath: string; statusCode?: number }
  ): Promise<SeoRedirectRecord> {
    await this.assertInstalled(storeId);

    let src = params.sourcePath.trim();
    let tgt = params.targetPath.trim();

    if (!src.startsWith("/")) src = `/${src}`;
    if (!tgt.startsWith("/")) tgt = `/${tgt}`;

    if (src === tgt) {
      throw new Error("Source path and target destination path cannot be identical (causes infinite loop).");
    }

    // Check transitive loop (if target path is already an existing source pointing back to src)
    const { data: existingReverse } = await this.client
      .from("seo_redirects")
      .select("target_path")
      .eq("store_id", storeId)
      .eq("source_path", tgt)
      .maybeSingle();

    if (existingReverse && existingReverse.target_path === src) {
      throw new Error(`Circular redirect loop detected: "${tgt}" already redirects to "${src}".`);
    }

    const { data, error } = await this.client
      .from("seo_redirects")
      .upsert(
        {
          store_id: storeId,
          source_path: src,
          target_path: tgt,
          status_code: params.statusCode || 301,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "store_id, source_path" }
      )
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(`Failed to save redirect: ${error?.message}`);
    }

    return data as SeoRedirectRecord;
  }

  /**
   * Deletes a redirect rule.
   */
  async deleteRedirect(storeId: string, redirectId: string): Promise<void> {
    await this.assertInstalled(storeId);

    const { error } = await this.client
      .from("seo_redirects")
      .delete()
      .eq("id", redirectId)
      .eq("store_id", storeId);

    if (error) {
      throw new Error(`Failed to delete redirect: ${error.message}`);
    }
  }

  /**
   * Saves custom robots.txt and sitemap settings.
   */
  async saveSettings(
    storeId: string,
    params: {
      robotsTxtCustom?: string;
      enableSitemap?: boolean;
      enableJsonLd?: boolean;
      organizationLegalName?: string;
    }
  ): Promise<void> {
    await this.assertInstalled(storeId);

    const { error } = await this.client.from("seo_settings").upsert(
      {
        store_id: storeId,
        robots_txt_custom: params.robotsTxtCustom?.trim() || null,
        enable_sitemap: params.enableSitemap ?? true,
        enable_json_ld: params.enableJsonLd ?? true,
        organization_legal_name: params.organizationLegalName?.trim() || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "store_id" }
    );

    if (error) {
      throw new Error(`Failed to save SEO settings: ${error.message}`);
    }
  }

  /**
   * Generates a valid XML Sitemap string for all published products, categories, and builder pages.
   */
  async generateXmlSitemap(storeId: string, baseUrl: string): Promise<string> {
    const cleanBase = baseUrl.replace(/\/+$/, "");

    // Fetch published products and pages
    const [productsRes, pagesRes, categoriesRes] = await Promise.all([
      this.client.from("products").select("slug, updated_at").eq("store_id", storeId),
      this.client.from("builder_pages").select("page_slug, updated_at").eq("store_id", storeId).eq("is_published", true),
      this.client.from("categories").select("slug, updated_at").eq("store_id", storeId),
    ]);

    // Check noindex overrides
    const { data: noIndexOverrides } = await this.client
      .from("seo_metadata")
      .select("resource_id")
      .eq("store_id", storeId)
      .eq("no_index", true);

    const noIndexSet = new Set((noIndexOverrides || []).map((n: any) => n.resource_id));

    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;

    // Root store URL
    xml += `  <url>\n    <loc>${cleanBase}/</loc>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>\n`;

    // Published Products
    (productsRes.data || []).forEach((prod: any) => {
      if (prod.slug && !noIndexSet.has(prod.slug)) {
        const lastMod = prod.updated_at ? prod.updated_at.split("T")[0] : new Date().toISOString().split("T")[0];
        xml += `  <url>\n    <loc>${cleanBase}/products/${prod.slug}</loc>\n    <lastmod>${lastMod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>\n`;
      }
    });

    // Categories
    (categoriesRes.data || []).forEach((cat: any) => {
      if (cat.slug && !noIndexSet.has(cat.slug)) {
        const lastMod = cat.updated_at ? cat.updated_at.split("T")[0] : new Date().toISOString().split("T")[0];
        xml += `  <url>\n    <loc>${cleanBase}/collections/${cat.slug}</loc>\n    <lastmod>${lastMod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>\n`;
      }
    });

    // Published Pages
    (pagesRes.data || []).forEach((page: any) => {
      if (page.page_slug && page.page_slug !== "home" && !noIndexSet.has(page.page_slug)) {
        const lastMod = page.updated_at ? page.updated_at.split("T")[0] : new Date().toISOString().split("T")[0];
        xml += `  <url>\n    <loc>${cleanBase}/pages/${page.page_slug}</loc>\n    <lastmod>${lastMod}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.6</priority>\n  </url>\n`;
      }
    });

    xml += `</urlset>`;
    return xml;
  }

  /**
   * Generates robots.txt with protected system paths and merchant overrides.
   */
  async generateRobotsTxt(storeId: string, sitemapUrl?: string): Promise<string> {
    const { data: settings } = await this.client
      .from("seo_settings")
      .select("robots_txt_custom")
      .eq("store_id", storeId)
      .maybeSingle();

    let output = `# Axes Hub Automated Robots Directive\nUser-agent: *\n`;
    output += `Disallow: /api/\n`;
    output += `Disallow: /dashboard/\n`;
    output += `Disallow: /cart\n`;
    output += `Disallow: /checkout\n`;
    output += `Disallow: /account\n`;

    if (settings?.robots_txt_custom) {
      output += `\n# Custom Merchant Rules\n${settings.robots_txt_custom.trim()}\n`;
    }

    if (sitemapUrl) {
      output += `\nSitemap: ${sitemapUrl}\n`;
    }

    return output;
  }

  /**
   * Generates Schema.org Product JSON-LD markup.
   */
  generateProductJsonLd(product: {
    title: string;
    description?: string;
    price: number;
    currency: string;
    sku?: string;
    imageUrl?: string;
    url: string;
    inStock: boolean;
  }): Record<string, any> {
    return {
      "@context": "https://schema.org/",
      "@type": "Product",
      name: product.title,
      description: product.description || product.title,
      image: product.imageUrl ? [product.imageUrl] : [],
      sku: product.sku || undefined,
      offers: {
        "@type": "Offer",
        priceCurrency: product.currency || "USD",
        price: (product.price / 100).toFixed(2),
        availability: product.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        url: product.url,
      },
    };
  }

  /**
   * Runs an authoritative technical SEO audit across store catalog and pages.
   */
  async runTechnicalAudit(storeId: string): Promise<{
    scannedItems: number;
    issues: SeoAuditIssue[];
    summary: { criticalCount: number; warningCount: number; passedCount: number };
  }> {
    await this.assertInstalled(storeId);

    const [productsRes, pagesRes, redirectsRes] = await Promise.all([
      this.client.from("products").select("id, name, slug, description, image_url").eq("store_id", storeId),
      this.client.from("builder_pages").select("id, page_name, page_slug, seo_title, seo_description").eq("store_id", storeId),
      this.client.from("seo_redirects").select("id, source_path, target_path").eq("store_id", storeId),
    ]);

    const issues: SeoAuditIssue[] = [];
    const products = productsRes.data || [];
    const pages = pagesRes.data || [];
    const redirects = redirectsRes.data || [];

    // 1. Audit Products
    for (const p of products) {
      if (!p.name || p.name.trim().length === 0) {
        issues.push({
          id: `p-name-${p.id}`,
          severity: "critical",
          resourceType: "product",
          resourceId: p.id,
          title: "Missing product title",
          description: "Product has no title which prevents search engine indexing.",
          fixAction: `Set product title in Products catalog.`,
        });
      } else if (p.name.length > 60) {
        issues.push({
          id: `p-title-len-${p.id}`,
          severity: "warning",
          resourceType: "product",
          resourceId: p.id,
          title: `Product title exceeds 60 characters (${p.name.length} chars)`,
          description: `Long titles get truncated on Google search result snippets.`,
          fixAction: `Shorten title to under 60 characters for optimal display.`,
        });
      }

      if (!p.description || p.description.trim().length < 50) {
        issues.push({
          id: `p-desc-${p.id}`,
          severity: "warning",
          resourceType: "product",
          resourceId: p.id,
          title: `Thin or missing product description: "${p.name || p.id}"`,
          description: "Descriptions under 50 characters lack semantic search depth.",
          fixAction: `Add comprehensive product specifications or description.`,
        });
      }

      if (!p.image_url) {
        issues.push({
          id: `p-img-${p.id}`,
          severity: "warning",
          resourceType: "product",
          resourceId: p.id,
          title: `Missing product image for "${p.name}"`,
          description: "Products without images fail Google Shopping and rich snippet requirements.",
          fixAction: "Upload a primary high-resolution product image.",
        });
      }
    }

    // 2. Audit Pages
    for (const pg of pages) {
      if (!pg.seo_title && pg.page_name.length > 60) {
        issues.push({
          id: `pg-title-${pg.id}`,
          severity: "warning",
          resourceType: "page",
          resourceId: pg.id,
          title: `Page title exceeds recommended limit: "${pg.page_name}"`,
          description: "Page title will be truncated in search results.",
          fixAction: "Specify a custom concise SEO title tag.",
        });
      }
    }

    const criticalCount = issues.filter((i) => i.severity === "critical").length;
    const warningCount = issues.filter((i) => i.severity === "warning").length;
    const totalScanned = products.length + pages.length + redirects.length;
    const passedCount = Math.max(0, totalScanned - issues.length);

    return {
      scannedItems: totalScanned,
      issues,
      summary: {
        criticalCount,
        warningCount,
        passedCount,
      },
    };
  }
}
