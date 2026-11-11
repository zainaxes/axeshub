import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getStoreAndClient } from "@/lib/current-store";
import { loadStoreCommerceContext } from "@/lib/theme-engine/bindings";
import { slugify } from "@/lib/slugify";
import {
  invokeUnconstrainedZedModel,
  type ZedBuilderProvider,
  type ZedBuilderScope,
} from "@/lib/zed/builder-ai-engine";

export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const { storeId, client, ctx } = await getStoreAndClient();
    const body = await req.json();

    const provider = String(body.provider || "gemini").toLowerCase() as ZedBuilderProvider;
    const modelId = String(body.modelId || "").trim();
    const prompt = String(body.prompt || "").trim();
    const scope = (body.scope || "auto") as ZedBuilderScope;
    const customBaseUrl = typeof body.customBaseUrl === "string" ? body.customBaseUrl : undefined;

    if (!prompt) {
      return NextResponse.json({ success: false, error: "Prompt is required." }, { status: 400 });
    }
    if (!modelId) {
      return NextResponse.json({ success: false, error: "Model ID is required." }, { status: 400 });
    }

    // Resolve API key: client-supplied BYOK key OR saved store Zed config key
    let resolvedKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
    if (!resolvedKey) {
      const { data: storeRow } = await client
        .from("stores")
        .select("theme_config")
        .eq("id", storeId)
        .maybeSingle();
      const tc = storeRow?.theme_config as Record<string, any> | null;
      const savedZed = tc?.zed_config || tc?.metafields_config?.zed_config;
      if (savedZed?.apiKey && (!savedZed.providerId || savedZed.providerId === provider)) {
        resolvedKey = String(savedZed.apiKey).trim();
      }
    }

    if (!resolvedKey) {
      return NextResponse.json(
        {
          success: false,
          error: "API Key is required. Paste your own Gemini, Claude, OpenAI, or OpenRouter key in Zed AI settings.",
        },
        { status: 400 }
      );
    }

    const commerce = await loadStoreCommerceContext(storeId, client, { limit: 30 });

    const { plan, usage } = await invokeUnconstrainedZedModel(
      {
        provider,
        modelId,
        customBaseUrl,
        prompt,
        scope,
        selectedElement: body.selectedElement || null,
        currentPage: {
          slug: String(body.currentPage?.slug || "home"),
          title: String(body.currentPage?.title || "Home"),
          htmlSnippet:
            typeof body.currentPage?.htmlSnippet === "string"
              ? body.currentPage.htmlSnippet
              : undefined,
        },
        storeContext: {
          storeName: ctx.storeName,
          storeSlug: ctx.storeSlug,
          existingProducts: commerce.products.map((p: any) => ({
            id: p.id,
            name: p.name,
            slug: p.slug,
            price: Number(p.price || 0),
            salePrice: p.sale_price != null ? Number(p.sale_price) : null,
            imageUrl: p.product_images?.[0]?.url || p.image_url || null,
          })),
          existingCategories: commerce.categories.map((c: any) => ({
            id: c.id,
            name: c.name,
            slug: c.slug,
          })),
        },
      },
      resolvedKey
    );

    // Execute real catalog mutations if Zed returned categories or products to create
    const createdCategories: Array<{ id: string; name: string; slug: string }> = [];
    const createdProducts: Array<{ id: string; name: string; slug: string; price: number }> = [];
    const categoryIdByName = new Map<string, string>();

    for (const existingCat of commerce.categories as any[]) {
      categoryIdByName.set(String(existingCat.name).toLowerCase(), existingCat.id);
    }

    const categoryNamesToEnsure = new Set<string>(plan.categoriesToCreate || []);
    for (const p of plan.productsToCreate || []) {
      if (p.category?.trim()) categoryNamesToEnsure.add(p.category.trim());
    }

    for (const catName of categoryNamesToEnsure) {
      const normalized = catName.trim();
      if (!normalized || categoryIdByName.has(normalized.toLowerCase())) continue;

      const catSlug = slugify(normalized) || `cat-${Date.now().toString(36)}`;
      const { data: existingCat } = await client
        .from("categories")
        .select("id, name, slug")
        .eq("store_id", storeId)
        .eq("slug", catSlug)
        .maybeSingle();

      if (existingCat) {
        categoryIdByName.set(normalized.toLowerCase(), existingCat.id);
        continue;
      }

      const { data: newCat, error: catErr } = await client
        .from("categories")
        .insert({
          store_id: storeId,
          name: normalized,
          slug: catSlug,
          sort_order: 0,
        })
        .select("id, name, slug")
        .single();

      if (!catErr && newCat) {
        categoryIdByName.set(normalized.toLowerCase(), newCat.id);
        createdCategories.push(newCat);
      }
    }

    for (const prod of plan.productsToCreate || []) {
      const name = prod.name.trim();
      if (!name) continue;

      const baseSlug = slugify(name) || `item-${Date.now().toString(36)}`;
      const uniqueSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
      const catId = prod.category
        ? categoryIdByName.get(prod.category.trim().toLowerCase()) || null
        : null;

      const variants = Array.isArray(prod.variants) ? prod.variants : [];
      const totalStock =
        variants.length > 0
          ? variants.reduce((s, v) => s + Math.max(0, Number(v.stockQuantity) || 10), 0)
          : Math.max(0, Number(prod.stockQuantity) || 25);

      const { data: insertedProd, error: prodErr } = await client
        .from("products")
        .insert({
          store_id: storeId,
          category_id: catId,
          name,
          slug: uniqueSlug,
          description: prod.description?.trim() || null,
          price: Math.max(0, Number(prod.price) || 0),
          sale_price:
            prod.salePrice != null && Number(prod.salePrice) > 0
              ? Number(prod.salePrice)
              : null,
          stock_tracking_enabled: true,
          stock_quantity: totalStock,
          status: "active",
          is_hero_featured: false,
        })
        .select("id, name, slug, price")
        .single();

      if (!prodErr && insertedProd) {
        createdProducts.push(insertedProd);

        if (variants.length > 0) {
          await client.from("product_variants").insert(
            variants.map((v) => ({
              product_id: insertedProd.id,
              store_id: storeId,
              name: String(v.name || "Default").trim(),
              stock_quantity: Math.max(0, Number(v.stockQuantity) || 10),
            }))
          );
        }
      }
    }

    if (createdCategories.length > 0 || createdProducts.length > 0) {
      try {
        revalidatePath("/dashboard/products");
        revalidatePath("/dashboard/categories");
        revalidatePath(`/s/${ctx.storeSlug}`);
        revalidatePath(`/s/${ctx.storeSlug}/shop`);
      } catch {
        // Ignore outside request context
      }
    }

    return NextResponse.json({
      success: true,
      plan,
      createdCategories,
      createdProducts,
      usage,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Zed AI execution failed.";
    const status = message.toLowerCase().includes("unauthorized") ? 401 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
