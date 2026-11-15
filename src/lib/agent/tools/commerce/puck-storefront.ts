import { z } from "zod";
import type { AgentToolDefinition } from "../../types";
import { slugifyValue } from "./helpers";
import type { Data } from "@measured/puck";
import type { PuckComponents } from "@/components/puck/puck-store-config";

/**
 * Puck AST Operator Tools
 * Enables the Axes Agent to act like a senior frontend developer and 3D designer,
 * mutating the live Puck canvas deterministically without outputting raw code snippets.
 */
export function createPuckStorefrontTools(): AgentToolDefinition<any>[] {
  const getPuckPageSchema = z.object({
    slug: z.string().min(1).max(80).default("home"),
  });

  const getPuckPage: AgentToolDefinition<typeof getPuckPageSchema> = {
    name: "puck.page_get",
    fnName: "puck_page_get",
    namespace: "commerce.storefront",
    description: "Get the current live Puck JSON component tree and sections for a storefront page.",
    inputSchema: getPuckPageSchema,
    requiredPermissions: [],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 8000,
    auditPolicy: "none",
    keywords: ["puck", "sections", "3d", "page get", "builder get"],
    handler: async (args, ctx) => {
      const slug = slugifyValue(args.slug || "home", "home");
      const { data, error } = await ctx.client
        .from("builder_pages")
        .select("id, page_name, page_slug, components_json, is_published, updated_at")
        .eq("store_id", ctx.actor.storeId)
        .eq("page_slug", slug)
        .maybeSingle();

      if (error) {
        return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
      }

      const puckData = (data?.components_json as Data<PuckComponents>) || {
        content: [],
        root: { props: { title: data?.page_name || slug } },
      };

      return {
        success: true,
        message: `Retrieved Puck page "${slug}" with ${puckData.content?.length || 0} component sections.`,
        data: {
          slug,
          pageName: data?.page_name || slug,
          isPublished: Boolean(data?.is_published),
          puckData,
        },
      };
    },
  };

  const insertPuckSectionSchema = z.object({
    slug: z.string().min(1).max(80).default("home"),
    componentType: z.enum([
      "Hero3D",
      "ProductGrid",
      "FeatureCallout",
      "PricingTable",
      "FaqAccordion",
      "FooterSection",
    ]),
    props: z.record(z.string(), z.unknown()),
    insertAt: z.enum(["top", "bottom"]).default("bottom"),
  });

  const insertPuckSection: AgentToolDefinition<typeof insertPuckSectionSchema> = {
    name: "puck.insert_section",
    fnName: "puck_insert_section",
    namespace: "commerce.storefront",
    description:
      "Directly insert an interactive section (including 3D WebGL Showcases, Pricing, FAQs, Product Grids) into the live store page.",
    inputSchema: insertPuckSectionSchema,
    requiredPermissions: ["settings.customize_smart_grid"],
    riskLevel: "medium",
    idempotent: false,
    timeoutMs: 12000,
    auditPolicy: "mutations_only",
    keywords: ["insert section", "add 3d", "puck insert", "3d showcase", "add faq", "add pricing"],
    handler: async (args, ctx) => {
      const slug = slugifyValue(args.slug || "home", "home");

      const { data: existing } = await ctx.client
        .from("builder_pages")
        .select("id, page_name, components_json")
        .eq("store_id", ctx.actor.storeId)
        .eq("page_slug", slug)
        .maybeSingle();

      const prevData = (existing?.components_json as Data<PuckComponents>) || {
        content: [],
        root: { props: { title: slug } },
      };

      const newSection = {
        type: args.componentType,
        props: {
          ...args.props,
          id: `sec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        },
      };

      const updatedContent =
        args.insertAt === "top"
          ? [newSection, ...(prevData.content || [])]
          : [...(prevData.content || []), newSection];

      const nextPuckData: Data<PuckComponents> = {
        ...prevData,
        content: updatedContent as any,
      };

      const nowIso = new Date().toISOString();
      const { error: upsertErr } = await ctx.client.from("builder_pages").upsert(
        {
          store_id: ctx.actor.storeId,
          page_slug: slug,
          page_name: existing?.page_name || (slug === "home" ? "Home" : slug),
          components_json: nextPuckData,
          schema_version: 3,
          renderer_version: "3.0.0-puck",
          is_published: true,
          updated_by: ctx.actor.userId,
          updated_at: nowIso,
        },
        { onConflict: "store_id,page_slug" }
      );

      if (upsertErr) {
        return { success: false, errorCode: "INTERNAL_ERROR", message: upsertErr.message };
      }

      return {
        success: true,
        mutated: true,
        message: `Successfully inserted ${args.componentType} into "${slug}". Live canvas updated immediately.`,
        data: {
          slug,
          insertedComponent: args.componentType,
          totalSections: updatedContent.length,
          puckData: nextPuckData,
        },
      };
    },
  };

  const modifyPuckSectionSchema = z.object({
    slug: z.string().min(1).max(80).default("home"),
    sectionIndex: z.number().int().min(0),
    propPatches: z.record(z.string(), z.unknown()),
  });

  const modifyPuckSection: AgentToolDefinition<typeof modifyPuckSectionSchema> = {
    name: "puck.modify_section",
    fnName: "puck_modify_section",
    namespace: "commerce.storefront",
    description: "Update props, 3D lighting, materials, colors, or copy on an existing Puck section.",
    inputSchema: modifyPuckSectionSchema,
    requiredPermissions: ["settings.customize_smart_grid"],
    riskLevel: "medium",
    idempotent: true,
    timeoutMs: 12000,
    auditPolicy: "mutations_only",
    keywords: ["modify section", "update 3d", "change color", "change lighting", "edit copy"],
    handler: async (args, ctx) => {
      const slug = slugifyValue(args.slug || "home", "home");

      const { data: existing } = await ctx.client
        .from("builder_pages")
        .select("id, page_name, components_json")
        .eq("store_id", ctx.actor.storeId)
        .eq("page_slug", slug)
        .maybeSingle();

      if (!existing || !existing.components_json) {
        return { success: false, errorCode: "NOT_FOUND", message: `Page "${slug}" not found.` };
      }

      const prevData = existing.components_json as Data<PuckComponents>;
      const content = [...(prevData.content || [])];

      if (args.sectionIndex >= content.length) {
        return {
          success: false,
          errorCode: "NOT_FOUND",
          message: `Section index ${args.sectionIndex} out of bounds (total sections: ${content.length}).`,
        };
      }

      const target = content[args.sectionIndex];
      content[args.sectionIndex] = {
        ...target,
        props: {
          ...target.props,
          ...args.propPatches,
        } as any,
      };

      const nextPuckData: Data<PuckComponents> = {
        ...prevData,
        content: content as any,
      };

      await ctx.client
        .from("builder_pages")
        .update({
          components_json: nextPuckData,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id);

      return {
        success: true,
        mutated: true,
        message: `Updated section #${args.sectionIndex} (${target.type}) on "${slug}". Live changes applied.`,
        data: {
          slug,
          sectionIndex: args.sectionIndex,
          componentType: target.type,
          puckData: nextPuckData,
        },
      };
    },
  };

  const removePuckSectionSchema = z.object({
    slug: z.string().min(1).max(80).default("home"),
    sectionIndex: z.number().int().min(0),
  });

  const removePuckSection: AgentToolDefinition<typeof removePuckSectionSchema> = {
    name: "puck.remove_section",
    fnName: "puck_remove_section",
    namespace: "commerce.storefront",
    description: "Remove a section from the Puck store page by index.",
    inputSchema: removePuckSectionSchema,
    requiredPermissions: ["settings.customize_smart_grid"],
    riskLevel: "medium",
    idempotent: true,
    timeoutMs: 8000,
    auditPolicy: "mutations_only",
    keywords: ["delete section", "remove section"],
    handler: async (args, ctx) => {
      const slug = slugifyValue(args.slug || "home", "home");

      const { data: existing } = await ctx.client
        .from("builder_pages")
        .select("id, components_json")
        .eq("store_id", ctx.actor.storeId)
        .eq("page_slug", slug)
        .maybeSingle();

      if (!existing || !existing.components_json) {
        return { success: false, errorCode: "NOT_FOUND", message: `Page "${slug}" not found.` };
      }

      const prevData = existing.components_json as Data<PuckComponents>;
      const content = [...(prevData.content || [])];

      if (args.sectionIndex >= content.length) {
        return {
          success: false,
          errorCode: "NOT_FOUND",
          message: `Section index ${args.sectionIndex} out of bounds.`,
        };
      }

      const removed = content.splice(args.sectionIndex, 1);
      const nextPuckData: Data<PuckComponents> = {
        ...prevData,
        content: content as any,
      };

      await ctx.client
        .from("builder_pages")
        .update({
          components_json: nextPuckData,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id);

      return {
        success: true,
        mutated: true,
        message: `Removed section #${args.sectionIndex} (${removed[0]?.type}) from "${slug}".`,
        data: { slug, remainingCount: content.length },
      };
    },
  };

  return [getPuckPage, insertPuckSection, modifyPuckSection, removePuckSection];
}
