import { z } from "zod";
import { defineAgentTool } from "@/lib/agent/tools/registry";
import type { AgentToolDefinition } from "@/lib/agent/types";

export function buildSeoGeoTools(): AgentToolDefinition[] {
  const auditStoreSeo = defineAgentTool({
    name: "seo_audit_store",
    pack: "seo_geo",
    description:
      "Audit store SEO, AEO, and GEO health: missing product meta titles/descriptions, store SEO fields, redirects count, and JSON-LD/robots/llms readiness.",
    inputSchema: z.object({}),
    riskTier: 0,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    uiComponentType: "data_card",
    execute: async (ctx) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const [{ data: store }, { data: products }, { count: redirectCount }, { data: seoSettings }] =
        await Promise.all([
          ctx.supabase
            .from("stores")
            .select("id, name, slug, seo_title, seo_description")
            .eq("id", ctx.storeId)
            .maybeSingle(),
          ctx.supabase
            .from("products")
            .select("id, name, seo_title, seo_description")
            .eq("store_id", ctx.storeId)
            .eq("status", "published")
            .limit(100),
          ctx.supabase
            .from("seo_redirects")
            .select("id", { count: "exact", head: true })
            .eq("store_id", ctx.storeId),
          ctx.supabase
            .from("seo_settings")
            .select("enable_sitemap, enable_json_ld, robots_txt_custom")
            .eq("store_id", ctx.storeId)
            .maybeSingle(),
        ]);

      const missingMeta = (products || [])
        .filter((p: Record<string, unknown>) => !p.seo_title || !p.seo_description)
        .slice(0, 15);

      return {
        success: true,
        summary: `SEO Audit: ${missingMeta.length} published product(s) missing SEO title/description; ${redirectCount || 0} redirect(s) configured.`,
        data: {
          storeSeo: {
            seoTitle: store?.seo_title || null,
            seoDescription: store?.seo_description || null,
          },
          seoSettings: seoSettings || { enable_sitemap: true, enable_json_ld: true },
          redirectCount: redirectCount || 0,
          missingProductMetaCount: missingMeta.length,
          missingProductSamples: missingMeta,
        },
        uiComponentType: "data_card",
        uiPayload: {
          title: "Products Missing SEO Metadata",
          columns: [
            { key: "name", label: "Product" },
            { key: "seo_title", label: "SEO Title" },
            { key: "seo_description", label: "Meta Description" },
          ],
          rows: missingMeta.map((p: Record<string, unknown>) => ({
            id: p.id,
            name: String(p.name || ""),
            seo_title: p.seo_title ? String(p.seo_title) : "Missing",
            seo_description: p.seo_description ? String(p.seo_description) : "Missing",
          })),
        },
      };
    },
  });

  const upsertSeoMeta = defineAgentTool({
    name: "seo_upsert_metadata",
    pack: "seo_geo",
    description: "Update SEO title and meta description for the store or a specific product.",
    inputSchema: z.object({
      targetType: z.enum(["store", "product"]),
      productId: z.string().uuid().optional(),
      seoTitle: z.string().min(3).max(80),
      seoDescription: z.string().min(10).max(200),
    }),
    riskTier: 1,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    uiComponentType: "action_result",
    captureBeforeSnapshot: async (ctx, args) => {
      if (!ctx.storeId) return null;
      if (args.targetType === "store") {
        const { data } = await ctx.supabase
          .from("stores")
          .select("id, seo_title, seo_description")
          .eq("id", ctx.storeId)
          .maybeSingle();
        return data
          ? {
              entityType: "stores",
              entityIds: [ctx.storeId],
              records: [data as Record<string, unknown>],
              capturedAt: new Date().toISOString(),
            }
          : null;
      }
      if (!args.productId) return null;
      const { data } = await ctx.supabase
        .from("products")
        .select("id, seo_title, seo_description")
        .eq("id", args.productId)
        .eq("store_id", ctx.storeId)
        .maybeSingle();
      return data
        ? {
            entityType: "products",
            entityIds: [args.productId],
            records: [data as Record<string, unknown>],
            capturedAt: new Date().toISOString(),
          }
        : null;
    },
    applyRollback: async (ctx, snapshot) => {
      if (!ctx.storeId || !snapshot.records.length) return { success: false, summary: "Missing snapshot.", error: "No snapshot" };
      const prev = snapshot.records[0];
      await ctx.supabase
        .from(snapshot.entityType)
        .update({ seo_title: prev.seo_title, seo_description: prev.seo_description })
        .eq("id", prev.id);
      return { success: true, summary: "Restored previous SEO title & description." };
    },
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      if (args.targetType === "store") {
        const { error } = await ctx.supabase
          .from("stores")
          .update({
            seo_title: args.seoTitle.trim(),
            seo_description: args.seoDescription.trim(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", ctx.storeId);
        if (error) return { success: false, summary: error.message, error: error.message };
        return {
          success: true,
          summary: `Updated store SEO metadata ("${args.seoTitle.trim()}").`,
          data: { targetType: "store", seoTitle: args.seoTitle },
          uiComponentType: "action_result",
          uiPayload: {
            title: "Store SEO Updated",
            detail: args.seoTitle,
            status: "success",
          },
        };
      }

      if (!args.productId) {
        return { success: false, summary: "productId is required when targetType='product'.", error: "Missing productId" };
      }
      const { error } = await ctx.supabase
        .from("products")
        .update({
          seo_title: args.seoTitle.trim(),
          seo_description: args.seoDescription.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", args.productId)
        .eq("store_id", ctx.storeId);

      if (error) return { success: false, summary: error.message, error: error.message };
      return {
        success: true,
        summary: `Updated SEO metadata for product ${args.productId}.`,
        data: { targetType: "product", productId: args.productId, seoTitle: args.seoTitle },
        deepLink: `/dashboard/products/${args.productId}/edit`,
        uiComponentType: "action_result",
        uiPayload: {
          title: "Product SEO Updated",
          detail: args.seoTitle,
          deepLink: `/dashboard/products/${args.productId}/edit`,
          status: "success",
        },
      };
    },
  });

  const createRedirect = defineAgentTool({
    name: "seo_create_redirect",
    pack: "seo_geo",
    description: "Create a 301/302 URL redirect rule in `seo_redirects`.",
    inputSchema: z.object({
      sourcePath: z.string().min(1).max(200),
      targetPath: z.string().min(1).max(200),
      statusCode: z.number().int().min(301).max(308).default(301),
    }),
    riskTier: 1,
    allowedModes: ["PUBLIC_MERCHANT", "FOUNDER_OWNER"],
    idempotent: true,
    captureBeforeSnapshot: async () => ({
      entityType: "seo_redirects_create",
      entityIds: [],
      records: [],
      capturedAt: new Date().toISOString(),
    }),
    applyRollback: async (ctx, _snap, args, afterSnapshot) => {
      const id =
        typeof afterSnapshot?.createdRedirectId === "string"
          ? afterSnapshot.createdRedirectId
          : typeof args.createdRedirectId === "string"
          ? args.createdRedirectId
          : "";
      if (!id || !ctx.storeId) return { success: false, summary: "Missing redirect ID.", error: "No id" };
      await ctx.supabase.from("seo_redirects").delete().eq("id", id).eq("store_id", ctx.storeId);
      return { success: true, summary: "Deleted created redirect." };
    },
    execute: async (ctx, args) => {
      if (!ctx.storeId) return { success: false, summary: "Missing store context.", error: "Missing storeId" };
      const src = args.sourcePath.startsWith("/") ? args.sourcePath : `/${args.sourcePath}`;
      const dst = args.targetPath.startsWith("/") || args.targetPath.startsWith("http")
        ? args.targetPath
        : `/${args.targetPath}`;

      const { data, error } = await ctx.supabase
        .from("seo_redirects")
        .upsert(
          {
            store_id: ctx.storeId,
            source_path: src,
            target_path: dst,
            status_code: args.statusCode,
          },
          { onConflict: "store_id,source_path" }
        )
        .select("id, source_path, target_path, status_code")
        .single();
      if (error || !data) return { success: false, summary: error?.message || "Redirect failed.", error: error?.message };
      return {
        success: true,
        summary: `Redirect ${data.source_path} -> ${data.target_path} (${data.status_code}) saved.`,
        data: { redirect: data, createdRedirectId: data.id },
      };
    },
  });

  return [auditStoreSeo, upsertSeoMeta, createRedirect];
}
