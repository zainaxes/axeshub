import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { AxesEditorRuntime } from "../../src/lib/axes-builder/editor/application/editor-runtime";
import { createEmptyAxesDocument, migrateLegacyBuilderPage } from "../../src/lib/axes-builder/schema/migrations";
import { validateAxesDocument } from "../../src/lib/axes-builder/schema/validation";
import { renderAxesDocument } from "../../src/lib/axes-builder/serialization/render-document";
import { sanitizeBlockStyles } from "../../src/lib/axes-builder/serialization/sanitize-css";
import { sanitizeRichTextHtml, sanitizeUrl } from "../../src/lib/axes-builder/serialization/sanitize-html";
import {
  getBuilderPageForEditor,
  getPublishedBuilderPage,
  isMissingBuilderPagesSchemaError,
  listStoreBuilderPages,
  publishBuilderPage,
  saveBuilderPageDraft,
} from "../../src/lib/axes-builder/persistence/pages-repository";

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string, detail?: string): void {
  if (condition) {
    console.log(`PASS: ${label}`);
    passed++;
  } else {
    console.error(`FAIL: ${label}${detail ? ` — ${detail}` : ""}`);
    failed++;
  }
}

function collectIds(nodes: any[], out: string[] = []): string[] {
  for (const n of nodes) {
    out.push(n.id);
    if (Array.isArray(n.children)) collectIds(n.children, out);
  }
  return out;
}

async function main() {
  console.log("=== AXES BUILDER ACCEPTANCE & SECURITY SUITE ===\n");

  const doc = createEmptyAxesDocument({
    pageId: "page-1",
    storeId: "store-1",
    title: "Home",
    slug: "home",
  });
  const runtime = new AxesEditorRuntime(doc, 1, false);

  // 1. Structure & inner block insertion + nesting validation
  const insStruct = await runtime.insertBlock("text-section", null, 1);
  assert(insStruct.ok, "Insert valid structure block at document root");

  const textSectionId = runtime.getState().document.root[1].id;
  const insInvalidAtRoot = await runtime.insertBlock("button", null);
  assert(!insInvalidAtRoot.ok, "Reject inner block (button) at document root");

  const insInner = await runtime.insertBlock("button", textSectionId);
  assert(insInner.ok, "Insert inner block (button) inside valid structure container");

  const insInvalidChild = await runtime.insertBlock("hero-cover", textSectionId);
  assert(!insInvalidChild.ok, "Reject structure block nested inside text-section");

  // 2. Duplicate, move, delete & unique IDs
  const dupRes = await runtime.duplicateBlock(textSectionId);
  assert(dupRes.ok, "Duplicate block succeeds");
  const allIds = collectIds(runtime.getState().document.root);
  assert(new Set(allIds).size === allIds.length, "All node IDs remain strictly unique after duplicate");

  const moveRes = await runtime.moveSibling(textSectionId, "up");
  assert(moveRes.ok && runtime.getState().document.root[0].id === textSectionId, "Move sibling up updates order");

  // 3. Column resize bounds
  const gridBlock = runtime.getState().document.root.find((b) => b.type === "columns-grid");
  assert(Boolean(gridBlock && gridBlock.children?.length === 3), "Columns grid initializes 3 columns");
  if (gridBlock?.children?.[0]) {
    const colId = gridBlock.children[0].id;
    await runtime.updateBlockField(colId, "responsive", "colSpanDesktop", 99);
    const updatedGrid = runtime.getState().document.root.find((b) => b.id === gridBlock.id);
    assert(updatedGrid?.children?.[0]?.responsive?.colSpanDesktop === 12, "Column span clamps max to 12");
    await runtime.updateBlockField(colId, "responsive", "colSpanDesktop", 0);
    const updatedGridMin = runtime.getState().document.root.find((b) => b.id === gridBlock.id);
    assert(updatedGridMin?.children?.[0]?.responsive?.colSpanDesktop === 2, "Column span clamps min to 2");
  }

  // 4. Undo / Redo exact document restoration
  const beforeUndoJson = JSON.stringify(runtime.getState().document);
  await runtime.undo();
  const afterUndoJson = JSON.stringify(runtime.getState().document);
  assert(afterUndoJson !== beforeUndoJson, "Undo reverts document state");
  await runtime.redo();
  assert(JSON.stringify(runtime.getState().document) === beforeUndoJson, "Redo restores exact document state");

  // 5. Security sanitization tests
  const xssHtml = sanitizeRichTextHtml('<p>Hello</p><script>alert(1)</script><img src=x onerror="alert(1)"><a href="javascript:alert(2)">Bad</a>');
  assert(!xssHtml.includes("<script") && !xssHtml.includes("onerror") && !xssHtml.includes("javascript:"), "XSS payloads and javascript: links stripped");

  assert(sanitizeUrl("javascript:alert(1)", "#") === "#", "javascript: URL rejected");
  assert(sanitizeUrl("data:text/html,<script>alert(1)</script>", "") === "", "unsafe data: URL rejected");
  assert(sanitizeUrl("https://example.com/lookbook", "#") === "https://example.com/lookbook", "https: URL preserved");

  const dirtyCss = sanitizeBlockStyles({
    backgroundColor: "red; } body { display:none }",
    backgroundImage: "javascript:alert(1)",
    paddingTop: 40,
  });
  assert(dirtyCss.backgroundColor === undefined && dirtyCss.backgroundImage === undefined && dirtyCss.paddingTop === 40, "CSS injection & unsafe backgroundImage rejected");

  // 6. Deterministic render & unknown block resilience
  const docWithUnknown = {
    ...runtime.getState().document,
    root: [
      ...runtime.getState().document.root,
      { id: "legacy_unknown_1", type: "legacy-widget-v0", version: 1, props: { raw: "<script>bad()</script>" } },
    ],
  };
  const rendered = renderAxesDocument(docWithUnknown, { products: [], storeSlug: "test-store" });
  assert(
    rendered.html.includes('data-axes-unsupported="true"') &&
      !rendered.html.includes("<script>") &&
      !rendered.html.includes("axes-node-toolbar"),
    "Renderer outputs clean HTML, preserves unknown blocks safely, and strips editor controls"
  );

  // 7. Legacy GrapesJS migration
  const migrated = migrateLegacyBuilderPage({
    id: "legacy-1",
    store_id: "store-1",
    page_name: "About",
    page_slug: "about",
    html: '<h2>Brand Heritage</h2><script>evil()</script><p>Built cleanly.</p>',
  });
  const valMigrated = validateAxesDocument(migrated);
  assert(valMigrated.valid && !JSON.stringify(valMigrated.document).includes("<script"), "Legacy GrapesJS migration produces valid sanitized Axes document");

  // 8. Oversized / deep document rejection
  let deep: any = { id: "leaf", type: "paragraph", version: 1, props: { html: "<p>x</p>" } };
  for (let i = 0; i < 12; i++) {
    deep = { id: `wrap_${i}`, type: "text-section", version: 1, props: {}, children: [deep] };
  }
  const deepCheck = validateAxesDocument({ ...doc, root: [deep] });
  assert(!deepCheck.valid, "Reject document exceeding max nesting depth");

  // 9. White-label & zero Odoo network endpoints audit
  function walk(dir: string): string[] {
    const files: string[] = [];
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) files.push(...walk(full));
      else if (/\.(ts|tsx|css)$/.test(entry)) files.push(full);
    }
    return files;
  }
  const runtimeFiles = [
    ...walk(join(process.cwd(), "src/lib/axes-builder")),
    ...walk(join(process.cwd(), "src/components/admin/axes-builder")),
  ];
  const forbiddenPatterns = ["/web/dataset/call_kw", "/web/session/", "grapesjs", "odoo.com"];
  let foundForbidden = false;
  for (const f of runtimeFiles) {
    const content = readFileSync(f, "utf8");
    for (const pat of forbiddenPatterns) {
      if (content.includes(pat)) {
        console.error(`Forbidden runtime reference "${pat}" in ${f}`);
        foundForbidden = true;
      }
    }
  }
  assert(!foundForbidden, "Zero Odoo endpoints, Odoo domains, or GrapesJS references in Axes Builder runtime");

  // 10. Persistence repository: schema-missing fallback & concurrency protection
  assert(isMissingBuilderPagesSchemaError({ code: "PGRST205", message: "Could not find the table 'public.builder_pages' in the schema cache" }), "Detects PGRST205 missing table error");
  assert(isMissingBuilderPagesSchemaError({ code: "42703", message: "column is_published does not exist" }), "Detects 42703 missing column error");
  assert(!isMissingBuilderPagesSchemaError({ code: "23505", message: "duplicate key value" }), "Does not treat unrelated DB errors as missing schema");

  const storeState: Record<string, any> = {
    "store-1": { theme_config: { activeDraft: { version: 1 }, general_settings: { currency: "PKR" } } },
  };
  let builderPagesMissing = true;
  const builderPagesRows: any[] = [];

  const mockClient: any = {
    from(table: string) {
      const filters: Record<string, any> = {};
      let pendingUpdate: any = null;
      let pendingInsert: any = null;

      const execSelect = () => {
        if (table === "stores") {
          const row = storeState[filters.id];
          return { data: row ? { ...row } : null, error: row ? null : { message: "Not found" } };
        }
        if (table === "builder_pages") {
          if (builderPagesMissing) {
            return {
              data: null,
              error: {
                code: "PGRST205",
                message: "Could not find the table 'public.builder_pages' in the schema cache",
              },
            };
          }
          const matched = builderPagesRows.filter((r) =>
            Object.entries(filters).every(([k, v]) => r[k] === v)
          );
          return { data: matched, error: null };
        }
        return { data: null, error: { message: "Unexpected table" } };
      };

      const builder: any = {
        select() { return builder; },
        eq(k: string, v: any) { filters[k] = v; return builder; },
        order() {
          const res = execSelect();
          return Promise.resolve(res);
        },
        update(payload: any) { pendingUpdate = payload; return builder; },
        insert(payload: any) { pendingInsert = payload; return builder; },
        maybeSingle() {
          if (pendingUpdate && table === "builder_pages") {
            const idx = builderPagesRows.findIndex((r) =>
              Object.entries(filters).every(([k, v]) => r[k] === v)
            );
            if (idx < 0) return Promise.resolve({ data: null, error: null });
            builderPagesRows[idx] = { ...builderPagesRows[idx], ...pendingUpdate, updated_at: new Date().toISOString() };
            return Promise.resolve({ data: builderPagesRows[idx], error: null });
          }
          const res = execSelect();
          if (res.error) return Promise.resolve({ data: null, error: res.error });
          const rows = Array.isArray(res.data) ? res.data : res.data ? [res.data] : [];
          return Promise.resolve({ data: rows[0] ?? null, error: null });
        },
        single() {
          if (pendingInsert && table === "builder_pages") {
            const inserted = { id: `bp_${builderPagesRows.length + 1}`, ...pendingInsert, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
            builderPagesRows.push(inserted);
            return Promise.resolve({ data: inserted, error: null });
          }
          const res = execSelect();
          if (res.error) return Promise.resolve({ data: null, error: res.error });
          const row = Array.isArray(res.data) ? res.data[0] : res.data;
          return Promise.resolve({ data: row ?? null, error: null });
        },
        then(resolve: any) {
          if (pendingUpdate && table === "stores") {
            storeState[filters.id] = { ...storeState[filters.id], ...pendingUpdate };
            return Promise.resolve({ data: storeState[filters.id], error: null }).then(resolve);
          }
          return Promise.resolve(execSelect()).then(resolve);
        },
      };
      return builder;
    },
  };

  const fallbackList0 = await listStoreBuilderPages(mockClient, "store-1");
  assert(fallbackList0.storageMode === "theme_config_fallback" && fallbackList0.pages.length === 0, "Falls back cleanly when builder_pages table is absent");

  const save1 = await saveBuilderPageDraft(mockClient, {
    storeId: "store-1",
    userId: "user-1",
    slug: "home",
    title: "Home",
    expectedRevision: 1,
    document: doc,
    draftHtml: rendered.html,
    draftCss: rendered.css,
  });
  assert(save1.ok && save1.revision === 1, "Fallback save draft succeeds and initializes revision 1");
  assert(storeState["store-1"].theme_config.general_settings.currency === "PKR", "Fallback save preserves existing theme_config keys");

  const conflictSave = await saveBuilderPageDraft(mockClient, {
    storeId: "store-1",
    userId: "user-1",
    slug: "home",
    title: "Home",
    expectedRevision: 99,
    document: doc,
    draftHtml: rendered.html,
    draftCss: rendered.css,
  });
  assert(!conflictSave.ok && conflictSave.conflict === true && conflictSave.status === 409, "Fallback save enforces optimistic revision conflict (409)");

  const unpubPublic = await getPublishedBuilderPage(mockClient, "store-1", "home");
  assert(unpubPublic === null, "Unpublished draft in fallback storage is never exposed publicly");

  const pub1 = await publishBuilderPage(mockClient, {
    storeId: "store-1",
    userId: "user-1",
    slug: "home",
    title: "Home",
    expectedRevision: 1,
    document: doc,
    html: rendered.html,
    css: rendered.css,
  });
  assert(pub1.ok && pub1.revision === 2, "Fallback publish succeeds and increments revision");

  const pubRead = await getPublishedBuilderPage(mockClient, "store-1", "home");
  assert(Boolean(pubRead && pubRead.page_slug === "home"), "Published fallback page is served publicly");

  // Simulate migration 031 later being applied: pre-migration pages remain readable & promote cleanly on save
  builderPagesMissing = false;
  const postMigList = await listStoreBuilderPages(mockClient, "store-1");
  assert(postMigList.storageMode === "builder_pages" && postMigList.pages.length === 1, "Post-migration list keeps pre-migration fallback pages visible");
  const postMigEditor = await getBuilderPageForEditor(mockClient, "store-1", { slug: "home" });
  assert(Boolean(postMigEditor.row && postMigEditor.row.revision === 2), "Post-migration editor loads pre-migration page");
  const postMigSave = await saveBuilderPageDraft(mockClient, {
    storeId: "store-1",
    userId: "user-1",
    slug: "home",
    title: "Home",
    expectedRevision: 2,
    document: doc,
    draftHtml: rendered.html,
    draftCss: rendered.css,
  });
  assert(postMigSave.ok && postMigSave.revision === 3 && builderPagesRows.length === 1, "Saving after migration promotes fallback page into builder_pages");

  runtime.destroy();
  console.log(`\nSUMMARY: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
