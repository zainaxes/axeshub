import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import { loadStoreCommerceContext } from "@/lib/theme-engine/bindings";
import {
  getGrapesPageForEditor,
  listStoreBuilderPages,
} from "@/lib/axes-builder/persistence/pages-repository";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { storeId, client, ctx } = await getStoreAndClient();
    const { searchParams } = new URL(req.url);
    const slug = (searchParams.get("slug") || "home").toLowerCase().trim();

    const [pageRes, pagesListRes, commerce] = await Promise.all([
      getGrapesPageForEditor(client, storeId, slug),
      listStoreBuilderPages(client, storeId),
      loadStoreCommerceContext(storeId, client, { limit: 36 }),
    ]);

    if (pageRes.error) {
      return NextResponse.json({ success: false, error: pageRes.error }, { status: 500 });
    }

    const pages = [...pagesListRes.pages];
    if (!pages.some((p) => p.pageSlug === "home")) {
      pages.unshift({
        id: "home",
        pageName: "Home",
        pageSlug: "home",
        isPublished: false,
        revision: 1,
        updatedAt: new Date().toISOString(),
      });
    }

    return NextResponse.json({
      success: true,
      store: {
        storeId,
        storeName: ctx.storeName,
        storeSlug: ctx.storeSlug,
      },
      page: pageRes.page,
      pages,
      catalog: {
        products: commerce.products.map((p: any) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          price: p.price,
          salePrice: p.sale_price ?? null,
          imageUrl: p.product_images?.[0]?.url || p.image_url || null,
          categoryName: p.categories?.name || null,
        })),
        categories: commerce.categories.map((c: any) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          imageUrl: c.image_url || null,
        })),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unauthorized";
    const status = message.toLowerCase().includes("unauthorized") ? 401 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
