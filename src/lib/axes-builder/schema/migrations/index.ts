import type { AxesBlockNode, AxesPageDocument } from "../../types/document";
import { createBlockNode, generateBlockId } from "../../blocks/registry";
import { AXES_CURRENT_SCHEMA_VERSION, AXES_RENDERER_VERSION } from "../document.schema";
import { sanitizeRichTextHtml } from "../../serialization/sanitize-html";

export function createEmptyAxesDocument(params: {
  pageId: string;
  storeId: string;
  title: string;
  slug: string;
}): AxesPageDocument {
  return {
    schemaVersion: AXES_CURRENT_SCHEMA_VERSION,
    rendererVersion: AXES_RENDERER_VERSION,
    pageId: params.pageId,
    storeId: params.storeId,
    title: params.title,
    slug: params.slug,
    root: [
      createBlockNode("hero-cover"),
      createBlockNode("columns-grid"),
      createBlockNode("product-showcase"),
    ],
    settings: {
      widthMode: "standard",
      background: "#ffffff",
      textColor: "#111111",
      accentColor: "#111111",
      fontFamily: "Inter, system-ui, sans-serif",
    },
    metadata: {
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      legacySource: "axes",
    },
  };
}

/**
 * Deterministic one-time migration from legacy GrapesJS builder_pages rows
 * into canonical AxesPageDocument without losing text or crashing on arbitrary markup.
 */
export function migrateLegacyBuilderPage(row: {
  id: string;
  store_id: string;
  page_name?: string | null;
  page_slug?: string | null;
  html?: string | null;
  css?: string | null;
  components_json?: unknown;
  created_at?: string;
  updated_at?: string;
}): AxesPageDocument {
  const safeSlug = (row.page_slug || "home")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-|-$/g, "") || "home";

  const nodes: AxesBlockNode[] = [];

  if (row.html && row.html.trim().length > 0) {
    const cleanHtml = sanitizeRichTextHtml(row.html);
    if (cleanHtml.trim().length > 0) {
      nodes.push(
        createBlockNode("text-section", {
          props: {
            heading: row.page_name || "Migrated Page Content",
            body: cleanHtml,
          },
        })
      );
    } else {
      nodes.push({
        id: generateBlockId("legacy"),
        type: "unknown",
        version: 1,
        props: {
          originalType: "legacy-html",
          label: "Legacy Page Block (Migrated Safely)",
        },
        unknownLegacyData: {
          htmlPreview: row.html.slice(0, 500),
          components: row.components_json ?? null,
        },
      });
    }
  }

  return {
    schemaVersion: AXES_CURRENT_SCHEMA_VERSION,
    rendererVersion: AXES_RENDERER_VERSION,
    pageId: row.id,
    storeId: row.store_id,
    title: row.page_name || "Home",
    slug: safeSlug,
    root: nodes.length > 0 ? nodes : [createBlockNode("hero-cover")],
    settings: {
      widthMode: "standard",
      background: "#ffffff",
      textColor: "#111111",
      accentColor: "#111111",
      fontFamily: "Inter, system-ui, sans-serif",
    },
    metadata: {
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      legacySource: "legacy-html",
    },
  };
}
