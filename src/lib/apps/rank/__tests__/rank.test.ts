import { RankAppService } from "../service";

async function run() {
  console.log("1. Testing Loop Detection in 301 Redirects...");
  const mockDb: { installations: any[]; redirects: any[]; metadata: any[]; settings: any[]; products: any[]; pages: any[]; categories: any[] } = {
    installations: [{ store_id: "store-test", app_slug: "rank", status: "installed" }],
    redirects: [],
    metadata: [],
    settings: [],
    products: [
      { id: "prod-1", name: "Premium Leather Watch", slug: "premium-leather-watch", description: "Handcrafted Italian leather strap with automatic movement.", image_url: "https://img.com/1.png" },
      { id: "prod-2", name: "Ultra-Long Name Product That Exceeds Sixty Characters In Total Length For Testing", slug: "long-name", description: "Short", image_url: null },
    ],
    pages: [
      { id: "page-1", page_name: "About Us", page_slug: "about", is_published: true, seo_title: null },
    ],
    categories: [
      { id: "cat-1", name: "Watches", slug: "watches" },
    ],
  };

  const mockClient = {
    from: (table: string) => {
      if (table === "store_app_installations") {
        return {
          select: () => ({
            eq: (_c1: string, sId: string) => ({
              eq: (_c2: string, slug: string) => ({
                maybeSingle: async () => {
                  const match = mockDb.installations.find((i) => i.store_id === sId && i.app_slug === slug);
                  return { data: match || null };
                },
              }),
            }),
          }),
        };
      }
      if (table === "seo_redirects") {
        return {
          select: () => ({
            eq: (_c1: string, sId: string) => ({
              eq: (_c2: string, src: string) => ({
                maybeSingle: async () => {
                  const match = mockDb.redirects.find((r) => r.store_id === sId && r.source_path === src);
                  return { data: match || null };
                },
              }),
              order: () => Promise.resolve({ data: mockDb.redirects.filter((r) => r.store_id === sId), error: null }),
            }),
          }),
          upsert: (record: any) => {
            const idx = mockDb.redirects.findIndex((r) => r.store_id === record.store_id && r.source_path === record.source_path);
            if (idx >= 0) mockDb.redirects[idx] = record;
            else mockDb.redirects.push({ id: `r-${Date.now()}`, ...record, hits_count: 0 });
            return {
              select: () => ({
                single: async () => ({ data: record, error: null }),
              }),
            };
          },
          delete: () => ({
            eq: (_c1: string, id: string) => ({
              eq: (_c2: string, sId: string) => {
                const idx = mockDb.redirects.findIndex((r) => r.id === id && r.store_id === sId);
                if (idx >= 0) mockDb.redirects.splice(idx, 1);
                return Promise.resolve({ error: null });
              },
            }),
          }),
        };
      }
      if (table === "seo_metadata") {
        return {
          select: () => ({
            eq: (_c1: string, sId: string) => ({
              eq: () => Promise.resolve({ data: [] }),
            }),
          }),
        };
      }
      if (table === "seo_settings") {
        return {
          select: () => ({
            eq: () => ({ maybeSingle: async () => ({ data: null }) }),
          }),
        };
      }
      if (table === "products") {
        return {
          select: () => ({
            eq: () => Promise.resolve({ data: mockDb.products }),
          }),
        };
      }
      if (table === "builder_pages") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => Promise.resolve({ data: mockDb.pages }),
            }),
          }),
        };
      }
      if (table === "categories") {
        return {
          select: () => ({
            eq: () => Promise.resolve({ data: mockDb.categories }),
          }),
        };
      }
      return {} as any;
    },
  };

  const service = new RankAppService(mockClient);
  const testStore = "store-test";

  // Identical source and destination should throw
  let selfLoopBlocked = false;
  try {
    await service.saveRedirect(testStore, { sourcePath: "/sale", targetPath: "/sale" });
  } catch (err: any) {
    if (err.message.includes("cannot be identical")) {
      selfLoopBlocked = true;
    }
  }

  if (!selfLoopBlocked) {
    throw new Error("Loop detection failed: identical path was not blocked");
  }
  console.log("   ✓ Self-redirect loop successfully blocked.");

  // Valid redirect
  const r1 = await service.saveRedirect(testStore, { sourcePath: "/old-watch", targetPath: "/products/premium-leather-watch" });
  console.log("   ✓ Created 301 redirect:", r1.source_path, "->", r1.target_path);

  // Circular reverse loop check
  let circularBlocked = false;
  try {
    await service.saveRedirect(testStore, { sourcePath: "/products/premium-leather-watch", targetPath: "/old-watch" });
  } catch (err: any) {
    if (err.message.includes("Circular redirect loop detected")) {
      circularBlocked = true;
    }
  }

  if (!circularBlocked) {
    throw new Error("Circular reverse loop was not blocked");
  }
  console.log("   ✓ Circular reverse loop (A -> B -> A) successfully prevented.");

  console.log("2. Testing XML Sitemap Generation...");
  const sitemapXml = await service.generateXmlSitemap(testStore, "https://my-store.zainaxes.com");
  if (!sitemapXml.includes('<?xml version="1.0" encoding="UTF-8"?>')) {
    throw new Error("Sitemap XML declaration missing");
  }
  if (!sitemapXml.includes("https://my-store.zainaxes.com/products/premium-leather-watch")) {
    throw new Error("Sitemap missing published product URL");
  }
  if (!sitemapXml.includes("https://my-store.zainaxes.com/pages/about")) {
    throw new Error("Sitemap missing published page URL");
  }
  console.log("   ✓ XML Sitemap validated with accurate schema markup.");

  console.log("3. Testing Schema.org JSON-LD Generation...");
  const jsonLd = service.generateProductJsonLd({
    title: "Premium Leather Watch",
    price: 25000,
    currency: "USD",
    inStock: true,
    url: "https://my-store.zainaxes.com/products/premium-leather-watch",
  });

  if (jsonLd["@type"] !== "Product" || jsonLd.offers.price !== "250.00" || jsonLd.offers.availability !== "https://schema.org/InStock") {
    throw new Error("Product JSON-LD schema generation failed");
  }
  console.log("   ✓ Product JSON-LD generated correctly with minor currency unit conversion.");

  console.log("4. Testing Technical SEO Diagnostic Engine...");
  const audit = await service.runTechnicalAudit(testStore);
  if (audit.issues.length === 0) {
    throw new Error("Expected SEO issues for prod-2 (long title, thin description, missing image)");
  }

  const longTitleIssue = audit.issues.find((i) => i.id === "p-title-len-prod-2");
  if (!longTitleIssue) {
    throw new Error("Audit missed long product title");
  }

  const missingImgIssue = audit.issues.find((i) => i.id === "p-img-prod-2");
  if (!missingImgIssue) {
    throw new Error("Audit missed missing product image");
  }
  console.log(`   ✓ SEO audit correctly flagged ${audit.issues.length} real diagnostic issues.`);

  console.log("ALL RANK APP TESTS PASSED!");
}

run().catch((err) => {
  console.error("Rank test failed:", err);
  process.exit(1);
});
