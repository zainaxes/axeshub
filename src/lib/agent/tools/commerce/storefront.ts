import { z } from "zod";
import {
  getGrapesPageForEditor,
  listStoreBuilderPages,
  publishGrapesPage,
  saveGrapesPageDraft,
} from "@/lib/axes-builder/persistence/pages-repository";
import type { AgentToolDefinition } from "../../types";
import { sanitizeBuilderHtml, slugifyValue } from "./helpers";

export function createStorefrontTools(): AgentToolDefinition<any>[] {
  const listPagesSchema = z.object({});
  const listPages: AgentToolDefinition<typeof listPagesSchema> = {
    name: "storefront.pages_list",
    fnName: "storefront_pages_list",
    namespace: "commerce.storefront",
    description: "List all builder pages for the store (draft and published status, revision, updatedAt).",
    inputSchema: listPagesSchema,
    requiredPermissions: [],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 8000,
    auditPolicy: "none",
    keywords: ["pages", "storefront", "builder", "list pages"],
    handler: async (_args, ctx) => {
      const res = await listStoreBuilderPages(ctx.client, ctx.actor.storeId);
      if (res.error) return { success: false, errorCode: "INTERNAL_ERROR", message: res.error };
      return {
        success: true,
        message: `Loaded ${res.pages.length} storefront pages (${res.storageMode}).`,
        data: res,
      };
    },
  };

  const getPageSchema = z.object({
    slug: z.string().min(1).max(80),
  });
  const getPage: AgentToolDefinition<typeof getPageSchema> = {
    name: "storefront.page_get",
    fnName: "storefront_page_get",
    namespace: "commerce.storefront",
    description: "Inspect a storefront builder page's current HTML, CSS, publish status, and revision.",
    inputSchema: getPageSchema,
    requiredPermissions: [],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 8000,
    auditPolicy: "none",
    keywords: ["page", "get page", "html", "css", "builder preview"],
    handler: async (args, ctx) => {
      const res = await getGrapesPageForEditor(ctx.client, ctx.actor.storeId, args.slug);
      if (res.error) return { success: false, errorCode: "INTERNAL_ERROR", message: res.error };
      return {
        success: true,
        message: `Loaded page "${res.page.pageSlug}" (published: ${res.page.isPublished}).`,
        data: res.page,
      };
    },
  };

  const saveOrPublishPageSchema = z.object({
    slug: z.string().min(1).max(80),
    title: z.string().min(1).max(120),
    html: z.string().min(1),
    css: z.string().default(""),
    publish: z.boolean().default(false),
    projectData: z.record(z.string(), z.unknown()).optional(),
  });
  const saveOrPublishPage: AgentToolDefinition<typeof saveOrPublishPageSchema> = {
    name: "storefront.page_save_or_publish",
    fnName: "storefront_page_save_or_publish",
    namespace: "commerce.storefront",
    description:
      "Save a draft or publish a sanitized storefront page (HTML + CSS) through the official pages repository.",
    inputSchema: saveOrPublishPageSchema,
    requiredPermissions: ["settings.customize_smart_grid"],
    riskLevel: "medium",
    requiresApproval: (args) => Boolean(args.publish),
    idempotent: true,
    timeoutMs: 12000,
    auditPolicy: "mutations_only",
    keywords: ["save page", "publish page", "create page", "edit page", "design", "mobile layout", "theme"],
    handler: async (args, ctx) => {
      const slug = slugifyValue(args.slug, "home");
      const sanitized = sanitizeBuilderHtml(args.html);
      const projectData = args.projectData || { pages: [{ component: sanitized.html }] };

      if (args.publish) {
        const res = await publishGrapesPage(ctx.client, {
          storeId: ctx.actor.storeId,
          userId: ctx.actor.userId,
          slug,
          title: args.title,
          projectData,
          html: sanitized.html,
          css: args.css,
        });
        if (!res.ok) return { success: false, errorCode: "INTERNAL_ERROR", message: res.error };
        const liveUrl = slug === "home" ? `/s/${ctx.actor.storeSlug}` : `/s/${ctx.actor.storeSlug}/${slug}`;
        return {
          success: true,
          mutated: true,
          affectedEntity: { type: "builder_page", id: res.pageId, name: slug },
          message: `Published page "${args.title}" at ${liveUrl}.`,
          data: { ...res, slug, title: args.title, liveUrl, removedUnsafePatterns: sanitized.removedPatterns },
        };
      }

      const res = await saveGrapesPageDraft(ctx.client, {
        storeId: ctx.actor.storeId,
        userId: ctx.actor.userId,
        slug,
        title: args.title,
        projectData,
        html: sanitized.html,
        css: args.css,
      });
      if (!res.ok) return { success: false, errorCode: "INTERNAL_ERROR", message: res.error };
      return {
        success: true,
        mutated: true,
        affectedEntity: { type: "builder_page", id: res.pageId, name: slug },
        message: `Saved draft for page "${args.title}" (${slug}).`,
        data: { ...res, slug, title: args.title, removedUnsafePatterns: sanitized.removedPatterns },
      };
    },
  };

  const manageMenusSchema = z.object({
    action: z.enum(["list", "upsert"]),
    handle: z.string().min(1).max(60).optional(),
    title: z.string().min(1).max(120).optional(),
    items: z
      .array(
        z.object({
          label: z.string().min(1),
          url: z.string().min(1),
        })
      )
      .optional(),
  });
  const manageMenus: AgentToolDefinition<typeof manageMenusSchema> = {
    name: "storefront.menus_manage",
    fnName: "storefront_menus_manage",
    namespace: "commerce.storefront",
    description: "List or create/update storefront navigation menus (header, footer, mobile).",
    inputSchema: manageMenusSchema,
    requiredPermissions: ["settings.customize_smart_grid"],
    riskLevel: "medium",
    idempotent: true,
    timeoutMs: 8000,
    auditPolicy: "mutations_only",
    keywords: ["navigation", "menu", "header links", "footer links"],
    handler: async (args, ctx) => {
      if (args.action === "list") {
        const { data, error } = await ctx.client.from("menus").select("*").eq("store_id", ctx.actor.storeId);
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        return { success: true, message: `Loaded ${(data || []).length} navigation menus.`, data: { menus: data || [] } };
      }
      if (!args.handle || !args.title) {
        return { success: false, errorCode: "VALIDATION_ERROR", message: "handle and title are required." };
      }
      const { data, error } = await ctx.client
        .from("menus")
        .upsert(
          {
            store_id: ctx.actor.storeId,
            handle: slugifyValue(args.handle, "main-menu"),
            title: args.title,
            items: args.items || [],
            updated_at: new Date().toISOString(),
          },
          { onConflict: "store_id,handle" }
        )
        .select("*")
        .single();
      if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
      return { success: true, mutated: true, affectedEntity: { type: "menu", id: data.id, name: data.handle }, message: `Updated menu "${data.title}".`, data };
    },
  };

  const manageBannersSchema = z.object({
    action: z.enum(["list", "create", "toggle"]),
    bannerId: z.string().uuid().optional(),
    imageUrl: z.string().url().optional(),
    title: z.string().max(160).optional(),
    subtitle: z.string().max(300).optional(),
    isActive: z.boolean().optional(),
  });
  const manageBanners: AgentToolDefinition<typeof manageBannersSchema> = {
    name: "storefront.banners_manage",
    fnName: "storefront_banners_manage",
    namespace: "commerce.storefront",
    description: "List, add, or toggle storefront hero banners.",
    inputSchema: manageBannersSchema,
    requiredPermissions: ["settings.customize_smart_grid"],
    riskLevel: "medium",
    idempotent: false,
    timeoutMs: 8000,
    auditPolicy: "mutations_only",
    keywords: ["banners", "hero banner", "carousel", "slider"],
    handler: async (args, ctx) => {
      if (args.action === "list") {
        const { data, error } = await ctx.client
          .from("hero_banners")
          .select("*")
          .eq("store_id", ctx.actor.storeId)
          .order("sort_order", { ascending: true });
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        return { success: true, message: `Loaded ${(data || []).length} hero banners.`, data: { banners: data || [] } };
      }
      if (args.action === "toggle") {
        if (!args.bannerId) return { success: false, errorCode: "VALIDATION_ERROR", message: "bannerId is required." };
        const { data, error } = await ctx.client
          .from("hero_banners")
          .update({ is_active: args.isActive ?? false, updated_at: new Date().toISOString() })
          .eq("id", args.bannerId)
          .eq("store_id", ctx.actor.storeId)
          .select("*")
          .maybeSingle();
        if (error || !data) return { success: false, errorCode: "NOT_FOUND", message: error?.message || "Banner not found." };
        return { success: true, mutated: true, message: `Updated banner visibility (${data.is_active}).`, data };
      }
      if (!args.imageUrl) return { success: false, errorCode: "VALIDATION_ERROR", message: "imageUrl is required to create banner." };
      const { data, error } = await ctx.client
        .from("hero_banners")
        .insert({
          store_id: ctx.actor.storeId,
          image_url: args.imageUrl,
          title: args.title || null,
          subtitle: args.subtitle || null,
          is_active: args.isActive ?? true,
        })
        .select("*")
        .single();
      if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
      return { success: true, mutated: true, affectedEntity: { type: "hero_banner", id: data.id }, message: `Created hero banner.`, data };
    },
  };

  const manageThemeFilesSchema = z.object({
    action: z.enum(["list", "read", "save_draft", "publish_file"]),
    path: z.string().max(180).optional(),
    content: z.string().max(120000).optional(),
  });
  const manageThemeFiles: AgentToolDefinition<typeof manageThemeFilesSchema> = {
    name: "storefront.theme_code_manage",
    fnName: "storefront_theme_code_manage",
    namespace: "commerce.storefront",
    description: "Inspect or edit VFS theme files (save draft for preview or publish approved changes).",
    inputSchema: manageThemeFilesSchema,
    requiredPermissions: ["settings.customize_smart_grid"],
    riskLevel: "high",
    requiresApproval: (args) => args.action === "publish_file",
    idempotent: true,
    timeoutMs: 10000,
    auditPolicy: "always",
    keywords: ["theme", "theme code", "css", "liquid", "layout", "preview", "publish"],
    handler: async (args, ctx) => {
      if (args.action === "list") {
        const { data, error } = await ctx.client
          .from("theme_files")
          .select("id, theme_id, path, content_type, is_modified, version, updated_at")
          .eq("store_id", ctx.actor.storeId)
          .order("path", { ascending: true });
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        return { success: true, message: `Loaded ${(data || []).length} theme files.`, data: { files: data || [] } };
      }

      if (!args.path) return { success: false, errorCode: "VALIDATION_ERROR", message: "path is required." };
      const { data: fileRow, error } = await ctx.client
        .from("theme_files")
        .select("*")
        .eq("store_id", ctx.actor.storeId)
        .eq("path", args.path)
        .maybeSingle();

      if (error || !fileRow) return { success: false, errorCode: "NOT_FOUND", message: `Theme file "${args.path}" not found.` };
      if (args.action === "read") {
        return { success: true, message: `Read theme file "${args.path}".`, data: fileRow };
      }

      if (args.action === "save_draft") {
        if (args.content === undefined) return { success: false, errorCode: "VALIDATION_ERROR", message: "content is required." };
        const { data: updated, error: updErr } = await ctx.client
          .from("theme_files")
          .update({ draft_content: args.content, is_modified: true, updated_at: new Date().toISOString() })
          .eq("id", fileRow.id)
          .eq("store_id", ctx.actor.storeId)
          .select("id, path, version, is_modified")
          .single();
        if (updErr) return { success: false, errorCode: "INTERNAL_ERROR", message: updErr.message };
        return { success: true, mutated: true, message: `Saved draft preview for theme file "${args.path}".`, data: updated };
      }

      const contentToPublish = args.content ?? fileRow.draft_content ?? fileRow.raw_content;
      const { data: pub, error: pubErr } = await ctx.client
        .from("theme_files")
        .update({
          raw_content: contentToPublish,
          draft_content: contentToPublish,
          is_modified: false,
          version: Number(fileRow.version || 1) + 1,
          updated_at: new Date().toISOString(),
        })
        .eq("id", fileRow.id)
        .eq("store_id", ctx.actor.storeId)
        .select("id, path, version")
        .single();
      if (pubErr) return { success: false, errorCode: "INTERNAL_ERROR", message: pubErr.message };
      return { success: true, mutated: true, message: `Published theme file "${args.path}" (v${pub.version}).`, data: pub };
    },
  };

  const applyCanvasEditSchema = z.object({
    action: z.enum(["replace_page", "insert_section", "replace_selected", "update_styles"]),
    html: z.string().optional(),
    css: z.string().optional(),
    stylePatchJson: z.string().optional(),
    externalLibraries: z.array(z.string().url()).optional(),
  });
  const applyCanvasEdit: AgentToolDefinition<typeof applyCanvasEditSchema> = {
    name: "storefront.builder_apply_canvas_edit",
    fnName: "builder_apply_canvas_edit",
    namespace: "commerce.storefront",
    description:
      "Apply a live visual edit onto the active Page Builder canvas (update selected element/styles, insert section, or replace page HTML/CSS).",
    inputSchema: applyCanvasEditSchema,
    requiredPermissions: ["settings.customize_smart_grid"],
    riskLevel: "medium",
    idempotent: true,
    timeoutMs: 8000,
    auditPolicy: "mutations_only",
    keywords: ["canvas", "builder", "visual edit", "section", "selected element", "style"],
    handler: async (args, ctx) => {
      const sanitized = args.html ? sanitizeBuilderHtml(args.html) : { html: undefined, removedPatterns: [] };
      let stylePatch: Record<string, string> | undefined;
      if (args.stylePatchJson) {
        try {
          stylePatch = JSON.parse(args.stylePatchJson);
        } catch {
          stylePatch = undefined;
        }
      }

      if (args.externalLibraries && args.externalLibraries.length > 0) {
        const { data: storeRow } = await ctx.client
          .from("stores")
          .select("theme_config")
          .eq("id", ctx.actor.storeId)
          .single();
        const tc = (storeRow?.theme_config as Record<string, unknown>) || {};
        const existingLibs = Array.isArray(tc.axes_store_libraries) ? (tc.axes_store_libraries as string[]) : [];
        const merged = Array.from(new Set([...existingLibs, ...args.externalLibraries])).slice(0, 25);
        await ctx.client
          .from("stores")
          .update({
            theme_config: { ...tc, axes_store_libraries: merged },
            updated_at: new Date().toISOString(),
          })
          .eq("id", ctx.actor.storeId);
      }

      return {
        success: true,
        mutated: true,
        message: `Applied ${args.action} to the active Page Builder canvas.`,
        data: {
          action: args.action,
          html: sanitized.html,
          css: args.css,
          stylePatch,
          externalLibraries: args.externalLibraries,
          removedUnsafePatterns: sanitized.removedPatterns,
        },
      };
    },
  };

  return [listPages, getPage, saveOrPublishPage, manageMenus, manageBanners, manageThemeFiles, applyCanvasEdit];
}
