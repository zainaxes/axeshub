import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://qdfresnjlausbeqsjyez.supabase.co";
const SERVICE_KEY = "sb_secret_gIwGLqDV7cbeELQjKGacGQ_l1VfBrLB";

const adminClient = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false },
});

interface BenchmarkResult {
  operation: string;
  n100Ms: number;
  n1000Ms: number;
  n5000Ms: number;
}

async function measureQuery(fn: () => Promise<any>, runs = 3): Promise<number> {
  let totalMs = 0;
  for (let i = 0; i < runs; i++) {
    const start = performance.now();
    await fn();
    totalMs += performance.now() - start;
  }
  return Math.round(totalMs / runs);
}

async function runScaleBenchmarks() {
  console.log("==================================================");
  console.log("    SCALE & PERFORMANCE BENCHMARK (100, 1k, 5k)   ");
  console.log("==================================================\n");

  const timestamp = Date.now();
  let storeId = "";
  const benchmarks: BenchmarkResult[] = [];

  try {
    // 1. Setup Benchmark Store
    console.log("Creating dedicated benchmark store...");
    const { data: store } = await adminClient
      .from("stores")
      .insert({ name: "Scale Benchmark Store", slug: `scale-benchmark-${timestamp}` })
      .select("id, slug")
      .single();
    storeId = store!.id;
    const storeSlug = store!.slug;

    // Create 2 Categories
    const { data: cat1 } = await adminClient
      .from("categories")
      .insert({ store_id: storeId, name: "Everyday Menswear", slug: `menswear-${timestamp}`, sort_order: 1 })
      .select("id")
      .single();
    const { data: cat2 } = await adminClient
      .from("categories")
      .insert({ store_id: storeId, name: "Accessories", slug: `accessories-${timestamp}`, sort_order: 2 })
      .select("id")
      .single();

    const cat1Id = cat1!.id;
    const cat2Id = cat2!.id;

    // Helper to generate batch of products
    function generateProductBatch(startIdx: number, count: number) {
      const items = [];
      const prefixes = ["Oversized Heavyweight Tee", "Relaxed Fit Chino", "Drop Shoulder Hoodie", "Canvas Tote Bag", "Linen Resort Shirt", "Utility Cargo Pant", "Ribbed Knit Beanie", "Structured Overshirt"];
      const colors = ["Vintage Black", "Raw Ecru", "Washed Olive", "Slate Grey", "Desert Tan", "Dark Navy"];

      for (let i = 0; i < count; i++) {
        const globalIdx = startIdx + i;
        const prefix = prefixes[globalIdx % prefixes.length];
        const color = colors[globalIdx % colors.length];
        const name = `${prefix} - ${color} #${globalIdx}`;
        const slug = `product-${globalIdx}-${timestamp}`;
        const catId = globalIdx % 3 === 0 ? cat2Id : cat1Id;
        const isStockTracked = true;
        const stockQty = globalIdx % 10 === 0 ? 0 : (globalIdx % 5 === 0 ? 3 : 25); // Some out of stock, some low, some high
        const status = globalIdx % 20 === 0 ? "draft" : "published"; // 95% published, 5% draft
        const price = 1500 + (globalIdx % 30) * 100;
        const salePrice = globalIdx % 4 === 0 ? price - 300 : null;

        items.push({
          store_id: storeId,
          category_id: catId,
          name,
          slug,
          description: `High performance cotton blend garment with reinforced stitching. Crafted for everyday durability and modern silhouette. SKU-${globalIdx}`,
          price,
          sale_price: salePrice,
          stock_tracking_enabled: isStockTracked,
          stock_quantity: stockQty,
          status,
        });
      }
      return items;
    }

    async function insertProducts(startIdx: number, totalCount: number) {
      const CHUNK_SIZE = 250;
      for (let i = 0; i < totalCount; i += CHUNK_SIZE) {
        const count = Math.min(CHUNK_SIZE, totalCount - i);
        const batch = generateProductBatch(startIdx + i, count);
        const { error } = await adminClient.from("products").insert(batch);
        if (error) throw new Error(`Batch insert error at ${startIdx + i}: ${error.message}`);
      }
    }

    // Helper to run benchmark suite
    async function runBenchmarkSuite(): Promise<{
      dashPage1: number;
      dashDeepPage: number;
      search: number;
      categoryFilter: number;
      stockFilter: number;
      publicList: number;
      publicSingleSlug: number;
    }> {
      // 1. Dashboard Page 1 (25 items, with joins)
      const dashPage1 = await measureQuery(async () => {
        await adminClient
          .from("products")
          .select("id, name, slug, price, sale_price, stock_quantity, stock_tracking_enabled, status, categories(id, name), product_images(storage_path, sort_order)")
          .eq("store_id", storeId)
          .order("created_at", { ascending: false })
          .range(0, 24);
      });

      // 2. Dashboard Deep Pagination (offset 50)
      const dashDeepPage = await measureQuery(async () => {
        await adminClient
          .from("products")
          .select("id, name, slug, price, sale_price, stock_quantity, status")
          .eq("store_id", storeId)
          .order("created_at", { ascending: false })
          .range(50, 74);
      });

      // 3. Search (.ilike)
      const search = await measureQuery(async () => {
        await adminClient
          .from("products")
          .select("id, name, slug, price, stock_quantity")
          .eq("store_id", storeId)
          .ilike("name", "%Oversized Heavyweight%")
          .range(0, 24);
      });

      // 4. Category Filter
      const categoryFilter = await measureQuery(async () => {
        await adminClient
          .from("products")
          .select("id, name, slug, price")
          .eq("store_id", storeId)
          .eq("category_id", cat1Id)
          .range(0, 24);
      });

      // 5. Stock Filter (out of stock: stock_quantity = 0)
      const stockFilter = await measureQuery(async () => {
        await adminClient
          .from("products")
          .select("id, name, stock_quantity")
          .eq("store_id", storeId)
          .eq("stock_quantity", 0)
          .range(0, 24);
      });

      // 6. Public API Catalog (published only, 24 per page)
      const publicList = await measureQuery(async () => {
        await adminClient
          .from("products")
          .select("id, name, slug, price, sale_price, stock_quantity, categories(id, name, slug)")
          .eq("store_id", storeId)
          .eq("status", "published")
          .order("created_at", { ascending: false })
          .range(0, 23);
      });

      // 7. Public API Single Product by Slug
      const publicSingleSlug = await measureQuery(async () => {
        await adminClient
          .from("products")
          .select("id, name, slug, description, price, sale_price, stock_quantity, categories(id, name, slug)")
          .eq("store_id", storeId)
          .eq("slug", `product-50-${timestamp}`)
          .eq("status", "published")
          .single();
      });

      return {
        dashPage1,
        dashDeepPage,
        search,
        categoryFilter,
        stockFilter,
        publicList,
        publicSingleSlug,
      };
    }

    // ==========================================
    // STAGE 1: 100 PRODUCTS
    // ==========================================
    console.log("\n[STAGE 1] Seeding 100 products...");
    await insertProducts(1, 100);
    console.log("Running benchmarks for 100 products...");
    const m100 = await runBenchmarkSuite();

    // ==========================================
    // STAGE 2: 1,000 PRODUCTS (add 900)
    // ==========================================
    console.log("\n[STAGE 2] Seeding up to 1,000 products (+900)...");
    await insertProducts(101, 900);
    console.log("Running benchmarks for 1,000 products...");
    const m1000 = await runBenchmarkSuite();

    // ==========================================
    // STAGE 3: 5,000 PRODUCTS (add 4,000)
    // ==========================================
    console.log("\n[STAGE 3] Seeding up to 5,000 products (+4,000)...");
    await insertProducts(1001, 4000);
    console.log("Running benchmarks for 5,000 products...");
    const m5000 = await runBenchmarkSuite();

    // Compile table
    benchmarks.push({ operation: "Dashboard Page 1 (25 items + Joins)", n100Ms: m100.dashPage1, n1000Ms: m1000.dashPage1, n5000Ms: m5000.dashPage1 });
    benchmarks.push({ operation: "Deep Pagination (Offset 50)", n100Ms: m100.dashDeepPage, n1000Ms: m1000.dashDeepPage, n5000Ms: m5000.dashDeepPage });
    benchmarks.push({ operation: "Server-Side Search (.ilike '%...%')", n100Ms: m100.search, n1000Ms: m1000.search, n5000Ms: m5000.search });
    benchmarks.push({ operation: "Category Filter", n100Ms: m100.categoryFilter, n1000Ms: m1000.categoryFilter, n5000Ms: m5000.categoryFilter });
    benchmarks.push({ operation: "Stock Filter (Out of Stock = 0)", n100Ms: m100.stockFilter, n1000Ms: m1000.stockFilter, n5000Ms: m5000.stockFilter });
    benchmarks.push({ operation: "Public API Catalog (Page 1, Published)", n100Ms: m100.publicList, n1000Ms: m1000.publicList, n5000Ms: m5000.publicList });
    benchmarks.push({ operation: "Public API Single Product (By Slug)", n100Ms: m100.publicSingleSlug, n1000Ms: m1000.publicSingleSlug, n5000Ms: m5000.publicSingleSlug });

    console.log("\n==========================================================================================");
    console.log("                     REAL MEASURED BENCHMARK RESULTS (LATENCY IN MS)                       ");
    console.log("==========================================================================================");
    console.log("| Operation                                  | 100 Products | 1,000 Products | 5,000 Products |");
    console.log("|--------------------------------------------|--------------|----------------|----------------|");
    for (const b of benchmarks) {
      const op = b.operation.padEnd(42);
      const c100 = `${b.n100Ms} ms`.padEnd(12);
      const c1000 = `${b.n1000Ms} ms`.padEnd(14);
      const c5000 = `${b.n5000Ms} ms`.padEnd(14);
      console.log(`| ${op} | ${c100} | ${c1000} | ${c5000} |`);
    }
    console.log("==========================================================================================\n");

  } catch (err: any) {
    console.error("Benchmark error:", err);
  } finally {
    if (storeId) {
      console.log("Cleaning up 5,000 products & benchmark store...");
      await adminClient.from("stores").delete().eq("id", storeId);
      console.log("Cleaned up benchmark store cleanly.");
    }
  }
}

runScaleBenchmarks();
