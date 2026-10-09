import type { ZedCommand } from "../types";
import { slugify } from "@/lib/slugify";

export const categoriesListCommand: ZedCommand = {
  id: "categories.list",
  name: "List Product Categories",
  description: "View all product collections and categories in the store catalog.",
  category: "products",
  aliases: ["show categories", "list categories", "collections", "show collections", "product categories"],
  requiredPermissions: [],
  parameters: [],
  riskLevel: "low",
  handler: async (ctx) => {
    const { data: categories, error } = await ctx.client
      .from("categories")
      .select("id, name, slug, description, sort_order, created_at")
      .eq("store_id", ctx.storeId)
      .order("sort_order", { ascending: true });

    if (error) {
      return { success: false, message: `Failed to query categories: ${error.message}`, error: error.message };
    }

    if (!categories || categories.length === 0) {
      return {
        success: true,
        data: [],
        message: "No product categories configured yet. Products are uncategorized.",
      };
    }

    const lines = categories.map((c: any) => {
      return `• **${c.name}** (slug: \`${c.slug}\`)${c.description ? ` — _${c.description}_` : ""}`;
    });

    return {
      success: true,
      data: categories,
      message: `📂 **Product Categories (${categories.length}):**\n${lines.join("\n")}`,
    };
  },
};

export const categoryCreateCommand: ZedCommand = {
  id: "categories.create",
  name: "Create Category",
  description: "Create a new product collection or category.",
  category: "products",
  aliases: ["create category", "add category", "new category", "create collection"],
  requiredPermissions: [],
  parameters: [
    {
      name: "name",
      type: "string",
      description: "Name of the new category",
      required: true,
    },
    {
      name: "description",
      type: "string",
      description: "Optional description of the category",
      required: false,
    },
  ],
  riskLevel: "low",
  handler: async (ctx, params) => {
    const name = String(params?.name || "").trim();
    if (!name) {
      return { success: false, message: "Category name is required." };
    }

    const slug = slugify(name);

    // Check duplicate
    const { data: existing } = await ctx.client
      .from("categories")
      .select("id, name")
      .eq("store_id", ctx.storeId)
      .eq("slug", slug)
      .maybeSingle();

    if (existing) {
      return {
        success: false,
        message: `Category "${existing.name}" already exists with slug "${slug}".`,
      };
    }

    // Get max sort_order
    const { data: lastCat } = await ctx.client
      .from("categories")
      .select("sort_order")
      .eq("store_id", ctx.storeId)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();

    const sortOrder = (lastCat?.sort_order ?? -1) + 1;

    const { data: created, error } = await ctx.client
      .from("categories")
      .insert({
        store_id: ctx.storeId,
        name,
        slug,
        description: params.description ? String(params.description) : null,
        sort_order: sortOrder,
      })
      .select()
      .single();

    if (error) {
      return { success: false, message: `Failed to create category: ${error.message}`, error: error.message };
    }

    return {
      success: true,
      data: created,
      affectedEntity: { type: "category", id: created.id, name: created.name },
      message: `✅ Created category **${created.name}** (slug: \`${created.slug}\`).`,
    };
  },
};
