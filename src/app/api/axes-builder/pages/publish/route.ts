import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getStoreAndClient } from "@/lib/current-store";
import { validateAxesDocument } from "@/lib/axes-builder/schema/validation";
import { renderAxesDocument } from "@/lib/axes-builder/serialization/render-document";
import { loadStoreCommerceContext } from "@/lib/theme-engine/bindings";
import { publishBuilderPage } from "@/lib/axes-builder/persistence/pages-repository";

export async function POST(req: Request) {
  try {
    const { storeId, client, ctx } = await getStoreAndClient();
    const body = await req.json();

    const slug = String(body.slug || body.document?.slug || "home")
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-|-$/g, "") || "home";
    const title = String(body.title || body.document?.title || "Home").trim().slice(0, 200) || "Home";
    const expectedRevision = Number(body.expectedRevision ?? 1);

    if (!body.document || typeof body.document !== "object") {
      return NextResponse.json({ success: false, error: "Missing canonical document payload." }, { status: 400 });
    }

    const validated = validateAxesDocument(
      { ...body.document, storeId, slug, title },
      { allowUnknownBlocks: true }
    );
    if (!validated.valid || !validated.document) {
      return NextResponse.json(
        { success: false, error: validated.errors.join("; ") },
        { status: 400 }
      );
    }

    const commerce = await loadStoreCommerceContext(storeId, client, { limit: 24 });
    const { html, css } = renderAxesDocument(validated.document, {
      products: commerce.products,
      storeSlug: ctx.storeSlug,
    });

    const publishRes = await publishBuilderPage(client, {
      storeId,
      userId: ctx.userId,
      slug,
      title,
      expectedRevision,
      document: validated.document,
      html,
      css,
    });

    if (!publishRes.ok) {
      return NextResponse.json(
        {
          success: false,
          ...(publishRes.conflict ? { conflict: true } : {}),
          error: publishRes.error,
        },
        { status: publishRes.status }
      );
    }

    const publicUrl =
      slug === "home"
        ? `/s/${ctx.storeSlug}`
        : `/s/${ctx.storeSlug}/pages/${slug}`;

    try {
      revalidatePath(`/s/${ctx.storeSlug}`);
      revalidatePath(`/s/${ctx.storeSlug}/pages/${slug}`);
    } catch {
      // Ignore revalidation errors outside Next.js request context
    }

    return NextResponse.json({
      success: true,
      pageId: publishRes.pageId,
      revision: publishRes.revision,
      publishedAt: publishRes.publishedAt,
      publicUrl,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to publish page.";
    const status = message.toLowerCase().includes("unauthorized") ? 401 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
