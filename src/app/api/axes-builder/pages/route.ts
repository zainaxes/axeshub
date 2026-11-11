import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import { validateAxesDocument } from "@/lib/axes-builder/schema/validation";
import { createEmptyAxesDocument, migrateLegacyBuilderPage } from "@/lib/axes-builder/schema/migrations";
import { getBuilderPageForEditor } from "@/lib/axes-builder/persistence/pages-repository";
import type { AxesPageDocument } from "@/lib/axes-builder/types/document";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { storeId, client } = await getStoreAndClient();
    const { searchParams } = new URL(req.url);
    const pageId = searchParams.get("pageId");
    const slug = (searchParams.get("slug") || "home").toLowerCase().trim();

    const { row, error } = await getBuilderPageForEditor(client, storeId, { pageId, slug });

    if (error) {
      return NextResponse.json({ success: false, error }, { status: 500 });
    }

    if (!row) {
      const fresh = createEmptyAxesDocument({
        pageId: pageId || slug,
        storeId,
        title: slug === "home" ? "Home" : slug,
        slug,
      });
      return NextResponse.json({
        success: true,
        pageId: fresh.pageId,
        revision: 1,
        isPublished: false,
        document: fresh,
      });
    }

    let candidateDoc: AxesPageDocument;
    if (row.draft_document_json && typeof row.draft_document_json === "object") {
      candidateDoc = row.draft_document_json as AxesPageDocument;
    } else if (row.published_document_json && typeof row.published_document_json === "object") {
      candidateDoc = row.published_document_json as AxesPageDocument;
    } else {
      candidateDoc = migrateLegacyBuilderPage(row);
    }

    const validated = validateAxesDocument(
      { ...candidateDoc, pageId: row.id, storeId },
      { allowUnknownBlocks: true }
    );

    if (!validated.valid || !validated.document) {
      return NextResponse.json(
        { success: false, error: `Stored page failed validation: ${validated.errors.join("; ")}` },
        { status: 422 }
      );
    }

    return NextResponse.json({
      success: true,
      pageId: row.id,
      revision: Number(row.revision ?? 1),
      isPublished: Boolean(row.is_published),
      document: validated.document,
      updatedAt: row.updated_at,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unauthorized";
    const status = message.toLowerCase().includes("unauthorized") ? 401 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
