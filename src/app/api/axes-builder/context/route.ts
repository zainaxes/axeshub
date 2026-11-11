import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import { loadStoreCommerceContext } from "@/lib/theme-engine/bindings";
import { listStoreBuilderPages } from "@/lib/axes-builder/persistence/pages-repository";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { storeId, client, ctx } = await getStoreAndClient();
    if (!storeId) {
      return NextResponse.json({ error: "No active store selected." }, { status: 403 });
    }

    const [pagesResult, commerce] = await Promise.all([
      listStoreBuilderPages(client, storeId),
      loadStoreCommerceContext(storeId, client, { limit: 24 }),
    ]);

    if (pagesResult.error) {
      return NextResponse.json({ error: pagesResult.error }, { status: 500 });
    }

    const pages = [...pagesResult.pages];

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
      editorContext: {
        userId: ctx.userId,
        storeId,
        storeName: ctx.storeName,
        storeSlug: ctx.storeSlug,
        canPublish: true,
        pages,
      },
      catalog: {
        products: commerce.products,
        categories: commerce.categories,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unauthorized";
    const status = message.toLowerCase().includes("unauthorized") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
