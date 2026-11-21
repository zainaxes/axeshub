import type { SupabaseClient } from "@supabase/supabase-js";
import type { AxesPageDocument } from "../types/document";
import type { BuilderPageSummary } from "../types/persistence";

export interface StoredBuilderPageRow {
  id: string;
  store_id: string;
  page_name: string;
  page_slug: string;
  theme_id?: string;
  page_type?: string;
  is_system?: boolean;
  is_required?: boolean;
  is_enabled?: boolean;
  show_in_navigation?: boolean;
  nav_location?: "main" | "footer" | "both" | "none";
  sort_order?: number;
  seo_title?: string | null;
  seo_description?: string | null;
  html?: string | null;
  css?: string | null;
  components_json?: unknown;
  styles_json?: unknown;
  draft_document_json: AxesPageDocument | null;
  published_document_json: AxesPageDocument | null;
  draft_compiled_html: string | null;
  draft_compiled_css: string | null;
  compiled_html: string | null;
  compiled_css: string | null;
  schema_version: number;
  renderer_version: string;
  revision: number;
  is_published: boolean;
  published_at?: string | null;
  updated_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

const FALLBACK_THEME_CONFIG_KEY = "axes_builder_pages";

/**
 * Returns true when Supabase/PostgREST reports that public.builder_pages or
 * migration 031 columns have not yet been created in the target database.
 */
export function isMissingBuilderPagesSchemaError(
  error: { code?: string | null; message?: string | null } | null | undefined
): boolean {
  if (!error) return false;
  const code = error.code || "";
  if (code === "PGRST205" || code === "PGRST204" || code === "42P01" || code === "42703") {
    return true;
  }
  const msg = (error.message || "").toLowerCase();
  return (
    (msg.includes("builder_pages") && (msg.includes("schema cache") || msg.includes("does not exist"))) ||
    (msg.includes("column") && msg.includes("does not exist"))
  );
}

function normalizeSlugKey(rawSlug: string): string {
  return (
    rawSlug
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-|-$/g, "") || "home"
  );
}

async function readThemeConfigFallbackMap(
  client: SupabaseClient,
  storeId: string
): Promise<{
  themeConfig: Record<string, unknown>;
  pagesMap: Record<string, StoredBuilderPageRow>;
  error?: string;
}> {
  const { data: storeRow, error } = await client
    .from("stores")
    .select("theme_config")
    .eq("id", storeId)
    .single();

  if (error || !storeRow) {
    return {
      themeConfig: {},
      pagesMap: {},
      error: error?.message || "Store record not found.",
    };
  }

  const themeConfig =
    storeRow.theme_config && typeof storeRow.theme_config === "object" && !Array.isArray(storeRow.theme_config)
      ? { ...(storeRow.theme_config as Record<string, unknown>) }
      : {};

  const rawMap = themeConfig[FALLBACK_THEME_CONFIG_KEY];
  const pagesMap: Record<string, StoredBuilderPageRow> = {};

  if (rawMap && typeof rawMap === "object" && !Array.isArray(rawMap)) {
    for (const [slugKey, val] of Object.entries(rawMap as Record<string, unknown>)) {
      if (val && typeof val === "object" && !Array.isArray(val)) {
        pagesMap[normalizeSlugKey(slugKey)] = val as StoredBuilderPageRow;
      }
    }
  }

  return { themeConfig, pagesMap };
}

async function writeThemeConfigFallbackMap(
  client: SupabaseClient,
  storeId: string,
  themeConfig: Record<string, unknown>,
  pagesMap: Record<string, StoredBuilderPageRow>
): Promise<{ ok: true } | { ok: false; error: string }> {
  const nextThemeConfig = {
    ...themeConfig,
    [FALLBACK_THEME_CONFIG_KEY]: pagesMap,
  };

  const { error } = await client
    .from("stores")
    .update({
      theme_config: nextThemeConfig,
      updated_at: new Date().toISOString(),
    })
    .eq("id", storeId);

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

function toSummary(row: {
  id: string;
  page_name?: string | null;
  page_slug?: string | null;
  is_published?: boolean | null;
  revision?: number | null;
  updated_at?: string | null;
  theme_id?: string | null;
  page_type?: string | null;
  is_system?: boolean | null;
  is_required?: boolean | null;
  is_enabled?: boolean | null;
  show_in_navigation?: boolean | null;
  nav_location?: string | null;
  sort_order?: number | null;
  seo_title?: string | null;
  seo_description?: string | null;
}): BuilderPageSummary {
  return {
    id: row.id,
    pageName: row.page_name || "Untitled Page",
    pageSlug: row.page_slug || "home",
    isPublished: Boolean(row.is_published),
    revision: Number(row.revision ?? 1),
    updatedAt: row.updated_at || new Date().toISOString(),
    themeId: row.theme_id || "appify",
    pageType: row.page_type || (row.page_slug === "home" ? "home" : "custom"),
    isSystem: Boolean(row.is_system),
    isRequired: Boolean(row.is_required),
    isEnabled: row.is_enabled !== false,
    showInNavigation: Boolean(row.show_in_navigation),
    navLocation: (row.nav_location as any) || "none",
    sortOrder: Number(row.sort_order ?? 0),
    seoTitle: row.seo_title || null,
    seoDescription: row.seo_description || null,
  };
}

export async function listStoreBuilderPages(
  client: SupabaseClient,
  storeId: string
): Promise<{ pages: BuilderPageSummary[]; storageMode: "builder_pages" | "theme_config_fallback"; error?: string }> {
  const { data: pagesData, error: pagesError } = await client
    .from("builder_pages")
    .select("id, page_name, page_slug, is_published, revision, updated_at, theme_id, page_type, is_system, is_required, is_enabled, show_in_navigation, nav_location, sort_order, seo_title, seo_description")
    .eq("store_id", storeId)
    .order("updated_at", { ascending: false });

  if (!pagesError) {
    const pages = (pagesData || []).map(toSummary);
    // Include any pre-migration fallback pages not yet saved to builder_pages
    const { pagesMap } = await readThemeConfigFallbackMap(client, storeId);
    const existingSlugs = new Set(pages.map((p) => p.pageSlug));
    for (const fallbackRow of Object.values(pagesMap)) {
      if (!existingSlugs.has(fallbackRow.page_slug)) {
        pages.push(toSummary(fallbackRow));
      }
    }
    return { pages, storageMode: "builder_pages" };
  }

  if (!isMissingBuilderPagesSchemaError(pagesError)) {
    return {
      pages: [],
      storageMode: "builder_pages",
      error: `Failed to load store pages: ${pagesError.message}`,
    };
  }

  console.warn(
    `[AxesBuilder] builder_pages schema unavailable (${pagesError.code || pagesError.message}); using stores.theme_config fallback. Apply supabase/migrations/031_axes_builder_pages.sql when ready.`
  );

  const { pagesMap, error: fallbackErr } = await readThemeConfigFallbackMap(client, storeId);
  if (fallbackErr) {
    return { pages: [], storageMode: "theme_config_fallback", error: fallbackErr };
  }

  const pages = Object.values(pagesMap)
    .map(toSummary)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return { pages, storageMode: "theme_config_fallback" };
}

export async function getBuilderPageForEditor(
  client: SupabaseClient,
  storeId: string,
  params: { pageId?: string | null; slug: string }
): Promise<{ row: StoredBuilderPageRow | null; storageMode: "builder_pages" | "theme_config_fallback"; error?: string }> {
  const slug = normalizeSlugKey(params.slug);
  let query = client.from("builder_pages").select("*").eq("store_id", storeId);

  if (params.pageId && params.pageId !== "home" && !params.pageId.startsWith("new_")) {
    query = query.eq("id", params.pageId);
  } else {
    query = query.eq("page_slug", slug);
  }

  const { data: row, error } = await query.maybeSingle();

  if (!error) {
    if (row) {
      return { row: row as StoredBuilderPageRow, storageMode: "builder_pages" };
    }
    // Check pre-migration fallback map in case page was created before migration 031
    const { pagesMap } = await readThemeConfigFallbackMap(client, storeId);
    const fallbackRow =
      pagesMap[slug] ||
      (params.pageId
        ? Object.values(pagesMap).find((entry) => entry.id === params.pageId) || null
        : null);
    return { row: fallbackRow, storageMode: "builder_pages" };
  }

  if (!isMissingBuilderPagesSchemaError(error)) {
    return { row: null, storageMode: "builder_pages", error: `Failed to load page: ${error.message}` };
  }

  const { pagesMap, error: fallbackErr } = await readThemeConfigFallbackMap(client, storeId);
  if (fallbackErr) {
    return { row: null, storageMode: "theme_config_fallback", error: fallbackErr };
  }

  const fallbackRow =
    pagesMap[slug] ||
    (params.pageId
      ? Object.values(pagesMap).find((entry) => entry.id === params.pageId) || null
      : null);

  return { row: fallbackRow, storageMode: "theme_config_fallback" };
}

export async function saveBuilderPageDraft(
  client: SupabaseClient,
  params: {
    storeId: string;
    userId: string;
    slug: string;
    title: string;
    expectedRevision: number;
    document: AxesPageDocument;
    draftHtml: string;
    draftCss: string;
  }
): Promise<
  | { ok: true; pageId: string; revision: number; updatedAt: string }
  | {
      ok: false;
      conflict?: boolean;
      latestRevision?: number;
      latestDocument?: AxesPageDocument | null;
      status: number;
      error: string;
    }
> {
  const slug = normalizeSlugKey(params.slug);
  const { data: existing, error: fetchError } = await client
    .from("builder_pages")
    .select("id, revision, draft_document_json, published_document_json")
    .eq("store_id", params.storeId)
    .eq("page_slug", slug)
    .maybeSingle();

  if (fetchError && !isMissingBuilderPagesSchemaError(fetchError)) {
    return { ok: false, status: 500, error: "Failed to check page revision." };
  }

  const nowIso = new Date().toISOString();

  // Fallback path when builder_pages migration has not yet been applied
  if (fetchError && isMissingBuilderPagesSchemaError(fetchError)) {
    const { themeConfig, pagesMap, error: readErr } = await readThemeConfigFallbackMap(
      client,
      params.storeId
    );
    if (readErr) {
      return { ok: false, status: 500, error: readErr };
    }

    const existingFallback = pagesMap[slug];
    if (existingFallback && Number(existingFallback.revision ?? 1) !== params.expectedRevision) {
      return {
        ok: false,
        conflict: true,
        status: 409,
        latestRevision: Number(existingFallback.revision ?? 1),
        latestDocument:
          existingFallback.draft_document_json || existingFallback.published_document_json || null,
        error: "Revision conflict: page was modified elsewhere.",
      };
    }

    const pageId = existingFallback?.id || crypto.randomUUID();
    const nextRevision = existingFallback ? Number(existingFallback.revision ?? 1) + 1 : 1;
    const sanitizedDoc: AxesPageDocument = {
      ...params.document,
      pageId,
      metadata: {
        ...params.document.metadata,
        updatedAt: nowIso,
      },
    };

    const nextRow: StoredBuilderPageRow = {
      id: pageId,
      store_id: params.storeId,
      page_name: params.title,
      page_slug: slug,
      draft_document_json: sanitizedDoc,
      published_document_json: existingFallback?.published_document_json ?? null,
      draft_compiled_html: params.draftHtml,
      draft_compiled_css: params.draftCss,
      compiled_html: existingFallback?.compiled_html ?? null,
      compiled_css: existingFallback?.compiled_css ?? null,
      schema_version: sanitizedDoc.schemaVersion,
      renderer_version: sanitizedDoc.rendererVersion,
      revision: nextRevision,
      is_published: existingFallback?.is_published ?? false,
      published_at: existingFallback?.published_at ?? null,
      updated_by: params.userId,
      created_at: existingFallback?.created_at || nowIso,
      updated_at: nowIso,
    };

    const writeRes = await writeThemeConfigFallbackMap(client, params.storeId, themeConfig, {
      ...pagesMap,
      [slug]: nextRow,
    });
    if (!writeRes.ok) {
      return { ok: false, status: 500, error: `Failed to save page draft: ${writeRes.error}` };
    }

    return { ok: true, pageId, revision: nextRevision, updatedAt: nowIso };
  }

  // Primary builder_pages path
  if (existing && Number(existing.revision ?? 1) !== params.expectedRevision) {
    return {
      ok: false,
      conflict: true,
      status: 409,
      latestRevision: Number(existing.revision ?? 1),
      latestDocument:
        (existing.draft_document_json as AxesPageDocument | null) ||
        (existing.published_document_json as AxesPageDocument | null) ||
        null,
      error: "Revision conflict: page was modified elsewhere.",
    };
  }

  const sanitizedDoc: AxesPageDocument = {
    ...params.document,
    pageId: existing?.id || params.document.pageId,
    metadata: {
      ...params.document.metadata,
      updatedAt: nowIso,
    },
  };

  if (existing) {
    const nextRevision = Number(existing.revision ?? 1) + 1;
    const { data: updated, error: updateError } = await client
      .from("builder_pages")
      .update({
        page_name: params.title,
        draft_document_json: sanitizedDoc,
        draft_compiled_html: params.draftHtml,
        draft_compiled_css: params.draftCss,
        schema_version: sanitizedDoc.schemaVersion,
        renderer_version: sanitizedDoc.rendererVersion,
        revision: nextRevision,
        updated_by: params.userId,
      })
      .eq("id", existing.id)
      .eq("store_id", params.storeId)
      .eq("revision", Number(existing.revision ?? 1))
      .select("id, revision, updated_at")
      .maybeSingle();

    if (updateError) {
      return { ok: false, status: 500, error: "Failed to update page draft." };
    }
    if (!updated) {
      return { ok: false, conflict: true, status: 409, latestRevision: nextRevision, error: "Concurrent save detected." };
    }
    return { ok: true, pageId: updated.id, revision: updated.revision, updatedAt: updated.updated_at };
  }

  // Carry over pre-migration fallback state if any existed for this slug
  const { pagesMap } = await readThemeConfigFallbackMap(client, params.storeId);
  const preMigration = pagesMap[slug];
  if (preMigration && Number(preMigration.revision ?? 1) !== params.expectedRevision) {
    return {
      ok: false,
      conflict: true,
      status: 409,
      latestRevision: Number(preMigration.revision ?? 1),
      latestDocument: preMigration.draft_document_json || preMigration.published_document_json || null,
      error: "Revision conflict: page was modified elsewhere.",
    };
  }

  const initialRevision = preMigration ? Number(preMigration.revision ?? 1) + 1 : 1;
  const { data: inserted, error: insertError } = await client
    .from("builder_pages")
    .insert({
      store_id: params.storeId,
      page_name: params.title,
      page_slug: slug,
      draft_document_json: sanitizedDoc,
      published_document_json: preMigration?.published_document_json ?? null,
      draft_compiled_html: params.draftHtml,
      draft_compiled_css: params.draftCss,
      compiled_html: preMigration?.compiled_html ?? null,
      compiled_css: preMigration?.compiled_css ?? null,
      schema_version: sanitizedDoc.schemaVersion,
      renderer_version: sanitizedDoc.rendererVersion,
      revision: initialRevision,
      is_published: preMigration?.is_published ?? false,
      published_at: preMigration?.published_at ?? null,
      updated_by: params.userId,
    })
    .select("id, revision, updated_at")
    .single();

  if (insertError) {
    return { ok: false, status: 500, error: "Failed to create page draft." };
  }

  if (preMigration) {
    const { themeConfig, pagesMap: currentMap } = await readThemeConfigFallbackMap(client, params.storeId);
    if (currentMap[slug]) {
      delete currentMap[slug];
      await writeThemeConfigFallbackMap(client, params.storeId, themeConfig, currentMap);
    }
  }

  return { ok: true, pageId: inserted.id, revision: inserted.revision, updatedAt: inserted.updated_at };
}

export async function publishBuilderPage(
  client: SupabaseClient,
  params: {
    storeId: string;
    userId: string;
    slug: string;
    title: string;
    expectedRevision: number;
    document: AxesPageDocument;
    html: string;
    css: string;
  }
): Promise<
  | { ok: true; pageId: string; revision: number; publishedAt: string }
  | { ok: false; conflict?: boolean; status: number; error: string }
> {
  const slug = normalizeSlugKey(params.slug);
  const { data: existing, error: fetchError } = await client
    .from("builder_pages")
    .select("id, revision")
    .eq("store_id", params.storeId)
    .eq("page_slug", slug)
    .maybeSingle();

  if (fetchError && !isMissingBuilderPagesSchemaError(fetchError)) {
    return { ok: false, status: 500, error: "Failed to verify revision." };
  }

  const nowIso = new Date().toISOString();

  // Fallback path when builder_pages migration has not yet been applied
  if (fetchError && isMissingBuilderPagesSchemaError(fetchError)) {
    const { themeConfig, pagesMap, error: readErr } = await readThemeConfigFallbackMap(
      client,
      params.storeId
    );
    if (readErr) {
      return { ok: false, status: 500, error: readErr };
    }

    const existingFallback = pagesMap[slug];
    if (existingFallback && Number(existingFallback.revision ?? 1) !== params.expectedRevision) {
      return {
        ok: false,
        conflict: true,
        status: 409,
        error: "Revision conflict: reload before publishing.",
      };
    }

    const pageId = existingFallback?.id || crypto.randomUUID();
    const nextRevision = existingFallback ? Number(existingFallback.revision ?? 1) + 1 : 1;
    const publishedDoc: AxesPageDocument = {
      ...params.document,
      pageId,
      metadata: {
        ...params.document.metadata,
        updatedAt: nowIso,
        publishedAt: nowIso,
      },
    };

    const nextRow: StoredBuilderPageRow = {
      id: pageId,
      store_id: params.storeId,
      page_name: params.title,
      page_slug: slug,
      html: params.html,
      css: params.css,
      draft_document_json: publishedDoc,
      published_document_json: publishedDoc,
      draft_compiled_html: params.html,
      draft_compiled_css: params.css,
      compiled_html: params.html,
      compiled_css: params.css,
      schema_version: publishedDoc.schemaVersion,
      renderer_version: publishedDoc.rendererVersion,
      revision: nextRevision,
      is_published: true,
      published_at: nowIso,
      updated_by: params.userId,
      created_at: existingFallback?.created_at || nowIso,
      updated_at: nowIso,
    };

    const writeRes = await writeThemeConfigFallbackMap(client, params.storeId, themeConfig, {
      ...pagesMap,
      [slug]: nextRow,
    });
    if (!writeRes.ok) {
      return { ok: false, status: 500, error: `Failed to publish page: ${writeRes.error}` };
    }

    return { ok: true, pageId, revision: nextRevision, publishedAt: nowIso };
  }

  // Primary builder_pages path
  if (existing && Number(existing.revision ?? 1) !== params.expectedRevision) {
    return {
      ok: false,
      conflict: true,
      status: 409,
      error: "Revision conflict: reload before publishing.",
    };
  }

  const publishedDoc: AxesPageDocument = {
    ...params.document,
    pageId: existing?.id || params.document.pageId,
    metadata: {
      ...params.document.metadata,
      updatedAt: nowIso,
      publishedAt: nowIso,
    },
  };

  if (existing) {
    const nextRevision = Number(existing.revision ?? 1) + 1;
    const { data: updated, error: updateErr } = await client
      .from("builder_pages")
      .update({
        page_name: params.title,
        html: params.html,
        css: params.css,
        draft_document_json: publishedDoc,
        published_document_json: publishedDoc,
        draft_compiled_html: params.html,
        draft_compiled_css: params.css,
        compiled_html: params.html,
        compiled_css: params.css,
        schema_version: publishedDoc.schemaVersion,
        renderer_version: publishedDoc.rendererVersion,
        revision: nextRevision,
        is_published: true,
        published_at: nowIso,
        updated_by: params.userId,
      })
      .eq("id", existing.id)
      .eq("store_id", params.storeId)
      .eq("revision", Number(existing.revision ?? 1))
      .select("id")
      .maybeSingle();

    if (updateErr) {
      return { ok: false, status: 500, error: "Failed to publish page." };
    }
    if (!updated) {
      return { ok: false, conflict: true, status: 409, error: "Concurrent publish conflict." };
    }
    return { ok: true, pageId: updated.id, revision: nextRevision, publishedAt: nowIso };
  }

  const { pagesMap } = await readThemeConfigFallbackMap(client, params.storeId);
  const preMigration = pagesMap[slug];
  if (preMigration && Number(preMigration.revision ?? 1) !== params.expectedRevision) {
    return { ok: false, conflict: true, status: 409, error: "Revision conflict: reload before publishing." };
  }
  const initialRevision = preMigration ? Number(preMigration.revision ?? 1) + 1 : 1;

  const { data: inserted, error: insertErr } = await client
    .from("builder_pages")
    .insert({
      store_id: params.storeId,
      page_name: params.title,
      page_slug: slug,
      html: params.html,
      css: params.css,
      draft_document_json: publishedDoc,
      published_document_json: publishedDoc,
      draft_compiled_html: params.html,
      draft_compiled_css: params.css,
      compiled_html: params.html,
      compiled_css: params.css,
      schema_version: publishedDoc.schemaVersion,
      renderer_version: publishedDoc.rendererVersion,
      revision: initialRevision,
      is_published: true,
      published_at: nowIso,
      updated_by: params.userId,
    })
    .select("id")
    .single();

  if (insertErr) {
    return { ok: false, status: 500, error: "Failed to publish page." };
  }

  if (preMigration) {
    const { themeConfig, pagesMap: currentMap } = await readThemeConfigFallbackMap(client, params.storeId);
    if (currentMap[slug]) {
      delete currentMap[slug];
      await writeThemeConfigFallbackMap(client, params.storeId, themeConfig, currentMap);
    }
  }

  return { ok: true, pageId: inserted.id, revision: initialRevision, publishedAt: nowIso };
}

export async function getPublishedBuilderPage(
  client: SupabaseClient,
  storeId: string,
  rawSlug: string
): Promise<{
  page_name: string;
  page_slug: string;
  components_json?: unknown;
  published_document_json: AxesPageDocument | null;
  compiled_html: string | null;
  compiled_css: string | null;
  html: string | null;
  css: string | null;
  published_at: string | null;
} | null> {
  const slug = normalizeSlugKey(rawSlug);
  const { data, error } = await client
    .from("builder_pages")
    .select("page_name, page_slug, is_published, components_json, published_document_json, compiled_html, compiled_css, html, css, published_at")
    .eq("store_id", storeId)
    .eq("page_slug", slug)
    .maybeSingle();

  if (!error && data) {
    if (!data.is_published) {
      return null;
    }
    return data as {
      page_name: string;
      page_slug: string;
      components_json?: unknown;
      published_document_json: AxesPageDocument | null;
      compiled_html: string | null;
      compiled_css: string | null;
      html: string | null;
      css: string | null;
      published_at: string | null;
    };
  }

  if (error && !isMissingBuilderPagesSchemaError(error)) {
    return null;
  }

  const { pagesMap } = await readThemeConfigFallbackMap(client, storeId);
  const fallback = pagesMap[slug];
  if (!fallback || !fallback.is_published) {
    return null;
  }

  return {
    page_name: fallback.page_name,
    page_slug: fallback.page_slug,
    components_json: fallback.components_json,
    published_document_json: fallback.published_document_json,
    compiled_html: fallback.compiled_html,
    compiled_css: fallback.compiled_css,
    html: fallback.html ?? fallback.compiled_html,
    css: fallback.css ?? fallback.compiled_css,
    published_at: fallback.published_at ?? null,
  };
}

export interface GrapesPageEditorPayload {
  pageId: string;
  pageName: string;
  pageSlug: string;
  engine: "grapes" | "axes" | "empty";
  projectData: Record<string, unknown> | null;
  html: string;
  css: string;
  isPublished: boolean;
  publishedAt: string | null;
  updatedAt: string | null;
}

export async function getGrapesPageForEditor(
  client: SupabaseClient,
  storeId: string,
  rawSlug: string
): Promise<{ page: GrapesPageEditorPayload; error?: string }> {
  const slug = normalizeSlugKey(rawSlug);
  const { row, error } = await getBuilderPageForEditor(client, storeId, { slug });

  if (error) {
    return {
      page: {
        pageId: slug,
        pageName: slug === "home" ? "Home" : slug,
        pageSlug: slug,
        engine: "empty",
        projectData: null,
        html: "",
        css: "",
        isPublished: false,
        publishedAt: null,
        updatedAt: null,
      },
      error,
    };
  }

  if (!row) {
    return {
      page: {
        pageId: slug,
        pageName: slug === "home" ? "Home" : slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        pageSlug: slug,
        engine: "empty",
        projectData: null,
        html: "",
        css: "",
        isPublished: false,
        publishedAt: null,
        updatedAt: null,
      },
    };
  }

  const componentsEnvelope =
    row.components_json && typeof row.components_json === "object" && !Array.isArray(row.components_json)
      ? (row.components_json as Record<string, unknown>)
      : null;

  const isGrapes = componentsEnvelope?.engine === "grapes";
  const projectData = isGrapes
    ? ((componentsEnvelope?.draft as Record<string, unknown>) ||
        (componentsEnvelope?.published as Record<string, unknown>) ||
        null)
    : null;

  const html = row.draft_compiled_html || row.compiled_html || row.html || "";
  const css = row.draft_compiled_css || row.compiled_css || row.css || "";

  return {
    page: {
      pageId: row.id,
      pageName: row.page_name || "Untitled Page",
      pageSlug: row.page_slug || slug,
      engine: isGrapes ? "grapes" : html ? "axes" : "empty",
      projectData,
      html,
      css,
      isPublished: Boolean(row.is_published),
      publishedAt: row.published_at ?? null,
      updatedAt: row.updated_at ?? null,
    },
  };
}

export async function saveGrapesPageDraft(
  client: SupabaseClient,
  params: {
    storeId: string;
    userId: string;
    slug: string;
    title: string;
    projectData: Record<string, unknown>;
    html: string;
    css: string;
  }
): Promise<{ ok: true; pageId: string; updatedAt: string } | { ok: false; error: string }> {
  const slug = normalizeSlugKey(params.slug);
  const nowIso = new Date().toISOString();

  const { data: existing, error: fetchError } = await client
    .from("builder_pages")
    .select("id, components_json, revision, is_published, published_at, compiled_html, compiled_css")
    .eq("store_id", params.storeId)
    .eq("page_slug", slug)
    .maybeSingle();

  if (fetchError && !isMissingBuilderPagesSchemaError(fetchError)) {
    return { ok: false, error: fetchError.message || "Failed to load existing page." };
  }

  const prevEnvelope =
    existing?.components_json && typeof existing.components_json === "object" && !Array.isArray(existing.components_json)
      ? (existing.components_json as Record<string, unknown>)
      : {};

  const nextEnvelope = {
    engine: "grapes",
    draft: params.projectData,
    published: prevEnvelope.published ?? null,
  };

  if (fetchError && isMissingBuilderPagesSchemaError(fetchError)) {
    const { themeConfig, pagesMap, error: readErr } = await readThemeConfigFallbackMap(
      client,
      params.storeId
    );
    if (readErr) return { ok: false, error: readErr };

    const existingFallback = pagesMap[slug];
    const pageId = existingFallback?.id || crypto.randomUUID();
    const nextRow: StoredBuilderPageRow = {
      id: pageId,
      store_id: params.storeId,
      page_name: params.title,
      page_slug: slug,
      html: existingFallback?.html ?? params.html,
      css: existingFallback?.css ?? params.css,
      components_json: nextEnvelope,
      draft_document_json: null,
      published_document_json: existingFallback?.published_document_json ?? null,
      draft_compiled_html: params.html,
      draft_compiled_css: params.css,
      compiled_html: existingFallback?.compiled_html ?? null,
      compiled_css: existingFallback?.compiled_css ?? null,
      schema_version: 2,
      renderer_version: "2.0.0-grapes",
      revision: (existingFallback?.revision ?? 0) + 1,
      is_published: existingFallback?.is_published ?? false,
      published_at: existingFallback?.published_at ?? null,
      updated_by: params.userId,
      created_at: existingFallback?.created_at || nowIso,
      updated_at: nowIso,
    };

    const writeRes = await writeThemeConfigFallbackMap(client, params.storeId, themeConfig, {
      ...pagesMap,
      [slug]: nextRow,
    });
    if (!writeRes.ok) return { ok: false, error: writeRes.error };
    return { ok: true, pageId, updatedAt: nowIso };
  }

  if (existing) {
    const { data: updated, error: updateErr } = await client
      .from("builder_pages")
      .update({
        page_name: params.title,
        components_json: nextEnvelope,
        draft_document_json: null,
        draft_compiled_html: params.html,
        draft_compiled_css: params.css,
        renderer_version: "2.0.0-grapes",
        revision: Number(existing.revision ?? 1) + 1,
        updated_by: params.userId,
      })
      .eq("id", existing.id)
      .eq("store_id", params.storeId)
      .select("id, updated_at")
      .single();

    if (updateErr || !updated) {
      return { ok: false, error: updateErr?.message || "Failed to update draft." };
    }
    return { ok: true, pageId: updated.id, updatedAt: updated.updated_at };
  }

  const { data: inserted, error: insertErr } = await client
    .from("builder_pages")
    .insert({
      store_id: params.storeId,
      page_name: params.title,
      page_slug: slug,
      components_json: nextEnvelope,
      draft_document_json: null,
      draft_compiled_html: params.html,
      draft_compiled_css: params.css,
      schema_version: 2,
      renderer_version: "2.0.0-grapes",
      revision: 1,
      is_published: false,
      updated_by: params.userId,
    })
    .select("id, updated_at")
    .single();

  if (insertErr || !inserted) {
    return { ok: false, error: insertErr?.message || "Failed to create draft." };
  }
  return { ok: true, pageId: inserted.id, updatedAt: inserted.updated_at };
}

export async function publishGrapesPage(
  client: SupabaseClient,
  params: {
    storeId: string;
    userId: string;
    slug: string;
    title: string;
    projectData: Record<string, unknown>;
    html: string;
    css: string;
  }
): Promise<{ ok: true; pageId: string; publishedAt: string } | { ok: false; error: string }> {
  const slug = normalizeSlugKey(params.slug);
  const nowIso = new Date().toISOString();

  const { data: existing, error: fetchError } = await client
    .from("builder_pages")
    .select("id, revision")
    .eq("store_id", params.storeId)
    .eq("page_slug", slug)
    .maybeSingle();

  if (fetchError && !isMissingBuilderPagesSchemaError(fetchError)) {
    return { ok: false, error: fetchError.message || "Failed to verify page." };
  }

  const nextEnvelope = {
    engine: "grapes",
    draft: params.projectData,
    published: params.projectData,
  };

  if (fetchError && isMissingBuilderPagesSchemaError(fetchError)) {
    const { themeConfig, pagesMap, error: readErr } = await readThemeConfigFallbackMap(
      client,
      params.storeId
    );
    if (readErr) return { ok: false, error: readErr };

    const existingFallback = pagesMap[slug];
    const pageId = existingFallback?.id || crypto.randomUUID();
    const nextRow: StoredBuilderPageRow = {
      id: pageId,
      store_id: params.storeId,
      page_name: params.title,
      page_slug: slug,
      html: params.html,
      css: params.css,
      components_json: nextEnvelope,
      draft_document_json: null,
      published_document_json: null,
      draft_compiled_html: params.html,
      draft_compiled_css: params.css,
      compiled_html: params.html,
      compiled_css: params.css,
      schema_version: 2,
      renderer_version: "2.0.0-grapes",
      revision: (existingFallback?.revision ?? 0) + 1,
      is_published: true,
      published_at: nowIso,
      updated_by: params.userId,
      created_at: existingFallback?.created_at || nowIso,
      updated_at: nowIso,
    };

    const writeRes = await writeThemeConfigFallbackMap(client, params.storeId, themeConfig, {
      ...pagesMap,
      [slug]: nextRow,
    });
    if (!writeRes.ok) return { ok: false, error: writeRes.error };
    return { ok: true, pageId, publishedAt: nowIso };
  }

  if (existing) {
    const { data: updated, error: updateErr } = await client
      .from("builder_pages")
      .update({
        page_name: params.title,
        html: params.html,
        css: params.css,
        components_json: nextEnvelope,
        draft_document_json: null,
        published_document_json: null,
        draft_compiled_html: params.html,
        draft_compiled_css: params.css,
        compiled_html: params.html,
        compiled_css: params.css,
        renderer_version: "2.0.0-grapes",
        revision: Number(existing.revision ?? 1) + 1,
        is_published: true,
        published_at: nowIso,
        updated_by: params.userId,
      })
      .eq("id", existing.id)
      .eq("store_id", params.storeId)
      .select("id")
      .single();

    if (updateErr || !updated) {
      return { ok: false, error: updateErr?.message || "Failed to publish page." };
    }
    return { ok: true, pageId: updated.id, publishedAt: nowIso };
  }

  const { data: inserted, error: insertErr } = await client
    .from("builder_pages")
    .insert({
      store_id: params.storeId,
      page_name: params.title,
      page_slug: slug,
      html: params.html,
      css: params.css,
      components_json: nextEnvelope,
      draft_document_json: null,
      published_document_json: null,
      draft_compiled_html: params.html,
      draft_compiled_css: params.css,
      compiled_html: params.html,
      compiled_css: params.css,
      schema_version: 2,
      renderer_version: "2.0.0-grapes",
      revision: 1,
      is_published: true,
      published_at: nowIso,
      updated_by: params.userId,
    })
    .select("id")
    .single();

  if (insertErr || !inserted) {
    return { ok: false, error: insertErr?.message || "Failed to publish page." };
  }
  return { ok: true, pageId: inserted.id, publishedAt: nowIso };
}
