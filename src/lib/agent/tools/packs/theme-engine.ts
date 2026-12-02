import { z } from "zod";
import sanitizeHtml from "sanitize-html";
import { defineAgentTool } from "@/lib/agent/tools/registry";
import type { AgentToolDefinition } from "@/lib/agent/types";

export function buildThemeEngineTools(): AgentToolDefinition[] {
  const inspectTheme = defineAgentTool({
    name: "theme_inspect_files",
    pack: "theme_engine",
    description:
      "Inspect the store's theme virtual files (`theme_files`) and builder pages (`builder_pages`) without exposing private config secrets.",
    inputSchema: z.object({
      pathFilter: z.string().max(120).optional(),
      limit: z.number().int().min(1).max(20).default(15),
    }),
    riskTier: 0,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      let filesReq = ctx.supabase
        .from("theme_files")
        .select("id, theme_id, path, content_type, is_modified, version, updated_at")
        .eq("store_id", ctx.storeId)
        .order("updated_at", { ascending: false })
        .limit(args.limit);

      if (args.pathFilter?.trim()) {
        filesReq = filesReq.ilike("path", `%${args.pathFilter.trim()}%`);
      }

      const [{ data: files }, { data: pages }] = await Promise.all([
        filesReq,
        ctx.supabase
          .from("builder_pages")
          .select("id, title, slug, page_type, is_enabled, seo_title, updated_at")
          .eq("store_id", ctx.storeId)
          .order("sort_order", { ascending: true })
          .limit(args.limit),
      ]);

      return {
        success: true,
        summary: `Inspected ${(files || []).length} theme file(s) and ${(pages || []).length} builder page(s).`,
        data: { themeFiles: files || [], builderPages: pages || [] },
      };
    },
  });

  const saveThemeDraft = defineAgentTool({
    name: "theme_save_draft",
    pack: "theme_engine",
    description:
      "Save sanitized HTML/JSON draft content to a storefront theme file (`theme_files.draft_content`) and render a live ThemePreviewCard before publishing.",
    inputSchema: z.object({
      themeFileId: z.string().uuid().optional(),
      path: z.string().min(2).max(160).default("templates/hero.html"),
      contentType: z.enum(["json", "css", "html"]).default("html"),
      draftContent: z.string().min(1).max(50000),
    }),
    riskTier: 1,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    uiComponentType: "theme_preview",
    captureBeforeSnapshot: async (ctx, args) => {
      if (!ctx.storeId) return null;
      let query = ctx.supabase
        .from("theme_files")
        .select("id, path, draft_content, is_modified")
        .eq("store_id", ctx.storeId);
      query = args.themeFileId ? query.eq("id", args.themeFileId) : query.eq("path", args.path);
      const { data } = await query.maybeSingle();
      if (!data) return null;
      return {
        entityType: "theme_files",
        entityIds: [String(data.id)],
        records: [data as Record<string, unknown>],
        capturedAt: new Date().toISOString(),
      };
    },
    applyRollback: async (ctx, snapshot) => {
      if (!ctx.storeId || snapshot.records.length === 0) return { success: false, summary: "Missing theme snapshot.", error: "No snapshot" };
      const prev = snapshot.records[0];
      await ctx.supabase
        .from("theme_files")
        .update({
          draft_content: prev.draft_content,
          is_modified: prev.is_modified,
          updated_at: new Date().toISOString(),
        })
        .eq("id", prev.id)
        .eq("store_id", ctx.storeId);
      return { success: true, summary: `Restored draft for ${String(prev.path)}.` };
    },
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };

      const safeDraft =
        args.contentType === "html"
          ? sanitizeHtml(args.draftContent, {
              allowedTags: sanitizeHtml.defaults.allowedTags.concat(["section", "article", "header", "footer", "img", "style"]),
              allowedAttributes: {
                "*": ["class", "id", "style", "aria-label"],
                a: ["href", "target", "rel"],
                img: ["src", "alt", "width", "height"],
              },
              disallowedTagsMode: "discard",
            })
          : args.draftContent;

      let fileId = args.themeFileId;
      if (!fileId) {
        const { data: existing } = await ctx.supabase
          .from("theme_files")
          .select("id")
          .eq("store_id", ctx.storeId)
          .eq("path", args.path)
          .maybeSingle();
        fileId = existing?.id;
      }

      if (fileId) {
        const { error } = await ctx.supabase
          .from("theme_files")
          .update({
            draft_content: safeDraft,
            is_modified: true,
            updated_at: new Date().toISOString(),
          })
          .eq("id", fileId)
          .eq("store_id", ctx.storeId);
        if (error) return { success: false, summary: error.message, error: error.message };
      } else {
        const { data: themeRow } = await ctx.supabase
          .from("themes")
          .select("id")
          .eq("store_id", ctx.storeId)
          .limit(1)
          .maybeSingle();

        const themeId = themeRow?.id || ctx.storeId;
        const { data: created, error } = await ctx.supabase
          .from("theme_files")
          .insert({
            store_id: ctx.storeId,
            theme_id: themeId,
            path: args.path,
            content_type: args.contentType,
            raw_content: safeDraft,
            draft_content: safeDraft,
            is_modified: true,
          })
          .select("id")
          .single();

        if (error) return { success: false, summary: error.message, error: error.message };
        fileId = created.id;
      }

      return {
        success: true,
        summary: `Saved draft for "${args.path}". Review the preview before publishing live.`,
        data: { themeFileId: fileId, path: args.path, previewHtml: safeDraft },
        uiComponentType: "theme_preview",
        uiPayload: {
          themeFileId: fileId,
          path: args.path,
          contentType: args.contentType,
          html: safeDraft,
          storeSlug: ctx.identity.storeSlug,
        },
      };
    },
  });

  const publishThemeLive = defineAgentTool({
    name: "theme_publish_live",
    pack: "theme_engine",
    description:
      "Promote modified theme drafts to live production storefront (`raw_content`) and record a revision snapshot. Tier 2 approval required.",
    inputSchema: z.object({
      themeFileId: z.string().uuid().optional(),
      revisionNote: z.string().min(2).max(160).default("Published via Axes Agent"),
    }),
    riskTier: 2,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    buildDryRunDiff: async (ctx, args) => {
      let req = ctx.supabase
        .from("theme_files")
        .select("id, path, raw_content, draft_content")
        .eq("store_id", ctx.storeId!)
        .eq("is_modified", true);
      if (args.themeFileId) req = req.eq("id", args.themeFileId);
      const { data: modified } = await req;

      return {
        title: `Publish ${(modified || []).length} Theme File(s) Live`,
        description: args.revisionNote,
        affectedCount: (modified || []).length,
        items: (modified || []).slice(0, 10).map((f: Record<string, unknown>) => ({
          targetId: String(f.id),
          label: String(f.path),
          before: { preview: String(f.raw_content || "").slice(0, 140) },
          after: { preview: String(f.draft_content || "").slice(0, 140) },
        })),
      };
    },
    captureBeforeSnapshot: async (ctx, args) => {
      if (!ctx.storeId) return null;
      let req = ctx.supabase
        .from("theme_files")
        .select("id, path, raw_content, draft_content, is_modified, version")
        .eq("store_id", ctx.storeId)
        .eq("is_modified", true);
      if (args.themeFileId) req = req.eq("id", args.themeFileId);
      const { data } = await req;
      return {
        entityType: "theme_files",
        entityIds: (data || []).map((d: Record<string, unknown>) => String(d.id)),
        records: (data || []) as Array<Record<string, unknown>>,
        capturedAt: new Date().toISOString(),
      };
    },
    applyRollback: async (ctx, snapshot) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      for (const rec of snapshot.records) {
        await ctx.supabase
          .from("theme_files")
          .update({
            raw_content: rec.raw_content,
            draft_content: rec.draft_content,
            is_modified: true,
            version: rec.version,
          })
          .eq("id", rec.id)
          .eq("store_id", ctx.storeId);
      }
      return { success: true, summary: `Rolled back ${snapshot.records.length} published theme file(s).` };
    },
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      let req = ctx.supabase
        .from("theme_files")
        .select("id, theme_id, path, raw_content, draft_content, version")
        .eq("store_id", ctx.storeId)
        .eq("is_modified", true);
      if (args.themeFileId) req = req.eq("id", args.themeFileId);
      const { data: files, error } = await req;
      if (error) return { success: false, summary: error.message, error: error.message };
      if (!files || files.length === 0) {
        return { success: false, summary: "No modified theme drafts pending publish.", error: "Nothing to publish" };
      }

      for (const file of files) {
        await ctx.supabase.from("theme_file_revisions").insert({
          theme_file_id: file.id,
          store_id: ctx.storeId,
          theme_id: file.theme_id,
          path: file.path,
          content_snapshot: file.raw_content,
          revision_note: args.revisionNote,
          author_id: ctx.identity.userId,
        });
        await ctx.supabase
          .from("theme_files")
          .update({
            raw_content: file.draft_content || file.raw_content,
            is_modified: false,
            version: Number(file.version || 1) + 1,
            updated_at: new Date().toISOString(),
          })
          .eq("id", file.id)
          .eq("store_id", ctx.storeId);
      }

      return {
        success: true,
        summary: `Published ${files.length} theme file(s) live.`,
        data: { publishedCount: files.length },
        uiComponentType: "action_result",
        uiPayload: {
          title: `Published ${files.length} theme file(s)`,
          detail: args.revisionNote,
          status: "success",
        },
      };
    },
  });

  return [inspectTheme, saveThemeDraft, publishThemeLive];
}
