import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
import type { PublicProduct, PublicProductImage, PublicProductVariant, PublicCategory } from "@/lib/types";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { resolvePublicImageUrl } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  props: { params: Promise<{ store: string }> }
) {
  const { store: storeSlug } = await props.params;

  // Rate limit: 60 requests per minute per IP
  const rateCheck = checkRateLimit(getClientIp(req), 60);
  if (!rateCheck.allowed) return rateCheck.response;

  const supabase = createAdminClient();

  // Resolve store
  const { data: store } = await supabase
    .from("stores")
    .select("id")
    .eq("slug", storeSlug)
    .single();

  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 });
  }

  // Parse query params
  const url = new URL(req.url);
  const categorySlug = url.searchParams.get("category");
  const rawSearch = url.searchParams.get("q") || url.searchParams.get("search");
  const sortBy = url.searchParams.get("sort"); // price_asc, price_desc, newest, popular
  const minPrice = url.searchParams.get("min_price") ? parseFloat(url.searchParams.get("min_price")!) : null;
  const maxPrice = url.searchParams.get("max_price") ? parseFloat(url.searchParams.get("max_price")!) : null;
  const inStockOnly = url.searchParams.get("in_stock") === "true";

  // Sanitize search: escape ILIKE wildcards and limit length
  const searchQuery = rawSearch
    ? rawSearch.slice(0, 200).replace(/%/g, "\\%").replace(/_/g, "\\_")
    : null;
  
  // Pagination params (default: page 1, 24 items per page, max 100)
  const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") || "24", 10) || 24));
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  // Build query - only published products with count
  let query = supabase
    .from("products")
    .select(
      "id, name, slug, description, overview, product_care, is_hero_featured, price, sale_price, stock_quantity, stock_tracking_enabled, status, product_images(id, storage_path, alt_text, sort_order), product_variants(id, name, stock_quantity), categories(id, name, slug, sort_order)",
      { count: "exact" }
    )
    .eq("store_id", store.id)
    .eq("status", "published");

  // Dynamic sorting (Search & Discovery)
  if (sortBy === "price_asc") {
    query = query.order("price", { ascending: true });
  } else if (sortBy === "price_desc") {
    query = query.order("price", { ascending: false });
  } else if (sortBy === "popular") {
    query = query.order("is_hero_featured", { ascending: false }).order("created_at", { ascending: false });
  } else {
    query = query.order("created_at", { ascending: false });
  }

  // Price range filters
  if (minPrice !== null && !isNaN(minPrice)) {
    query = query.gte("price", minPrice);
  }
  if (maxPrice !== null && !isNaN(maxPrice)) {
    query = query.lte("price", maxPrice);
  }

  // In-stock availability filter
  if (inStockOnly) {
    query = query.gt("stock_quantity", 0);
  }

  // Search filter
  if (searchQuery) {
    query = query.or(`name.ilike.%${searchQuery}%,description.ilike.%${searchQuery}%`);
  }

  // Category filter
  if (categorySlug && categorySlug !== "all") {
    const { data: cat } = await supabase
      .from("categories")
      .select("id")
      .eq("store_id", store.id)
      .eq("slug", categorySlug)
      .single();

    if (cat) {
      query = query.eq("category_id", cat.id);
    } else {
      // Non-existent category requested: return empty list to prevent cross-category mixups
      return NextResponse.json({
        data: [],
        pagination: {
          page,
          limit,
          total: 0,
          totalPages: 0,
          hasMore: false,
        },
      });
    }
  }

  // Apply server-side pagination range
  query = query.range(from, to);

  const { data: products, count: totalCount, error } = await query;

  if (error) {
    console.error("Public products query error:", error);
    return NextResponse.json(
      { error: "Failed to fetch products" },
      { status: 500 }
    );
  }

  // Transform to public shape
  const publicProducts: PublicProduct[] = (products ?? []).map((p: any) => {
    const imgs = (p.product_images as { id: string; storage_path: string; alt_text: string | null; sort_order: number }[] | null) ?? [];
    const sortedImgs = [...imgs].sort((a, b) => a.sort_order - b.sort_order);

    const images: PublicProductImage[] = sortedImgs.map((img) => ({
      id: img.id,
      url: resolvePublicImageUrl(img.storage_path, supabase),
      altText: img.alt_text,
      sortOrder: img.sort_order,
    }));

    const variants: PublicProductVariant[] = (
      (p.product_variants as { id: string; name: string; stock_quantity: number }[] | null) ?? []
    ).map((v) => ({
      id: v.id,
      name: v.name,
      stock: v.stock_quantity,
    }));

    const cat = p.categories as unknown as { id: string; name: string; slug: string; sort_order: number } | null;
    const category: PublicCategory | null = cat
      ? { id: cat.id, name: cat.name, slug: cat.slug, sortOrder: cat.sort_order }
      : null;

    const totalStock =
      variants.length > 0
        ? variants.reduce((sum, v) => sum + v.stock, 0)
        : p.stock_quantity;

    const isHero = Boolean(
      p.is_hero_featured ||
      (cat && ["new-arrivals", "hero", "featured"].includes(cat.slug.toLowerCase())) ||
      (p.description && p.description.toLowerCase().includes("[hero]"))
    );

    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      description: p.description,
      overview: p.overview || null,
      productCare: p.product_care || null,
      price: Number(p.price),
      salePrice: p.sale_price ? Number(p.sale_price) : null,
      stock: totalStock,
      status: p.status,
      isHero,
      images,
      variants,
      category,
    };
  });

  const total = totalCount ?? 0;
  const totalPages = Math.ceil(total / limit);

  return NextResponse.json(
    {
      data: publicProducts,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasMore: page < totalPages,
      },
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
      },
    }
  );
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}


