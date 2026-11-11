import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import { validateAxesDocument } from "@/lib/axes-builder/schema/validation";
import { renderAxesDocument } from "@/lib/axes-builder/serialization/render-document";
import { loadStoreCommerceContext } from "@/lib/theme-engine/bindings";
import { saveBuilderPageDraft } from "@/lib/axes-builder/persistence/pages-repository";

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

    // Never trust client-supplied storeId
    const serverScopedInput = {
      ...body.document,
      storeId,
      slug,
      title,
    };

    const validated = validateAxesDocument(serverScopedInput, { allowUnknownBlocks: true });
    if (!validated.valid || !validated.document) {
      return NextResponse.json(
        { success: false, error: validated.errors.join("; ") },
        { status: 400 }
      );
    }

    const commerce = await loadStoreCommerceContext(storeId, client, { limit: 24 });
    const { html: draftHtml, css: draftCss } = renderAxesDocument(validated.document, {
      products: commerce.products,
      storeSlug: ctx.storeSlug,
    });

    const saveRes = await saveBuilderPageDraft(client, {
      storeId,
      userId: ctx.userId,
      slug,
      title,
      expectedRevision,
      document: validated.document,
      draftHtml,
      draftCss,
    });

    if (!saveRes.ok) {
      return NextResponse.json(
        {
          success: false,
          ...(saveRes.conflict ? { conflict: true } : {}),
          ...(saveRes.latestRevision !== undefined ? { latestRevision: saveRes.latestRevision } : {}),
          ...(saveRes.latestDocument !== undefined ? { latestDocument: saveRes.latestDocument } : {}),
          error: saveRes.error,
        },
        { status: saveRes.status }
      );
    }

    return NextResponse.json({
      success: true,
      pageId: saveRes.pageId,
      revision: saveRes.revision,
      updatedAt: saveRes.updatedAt,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save draft.";
    const status = message.toLowerCase().includes("unauthorized") ? 401 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
