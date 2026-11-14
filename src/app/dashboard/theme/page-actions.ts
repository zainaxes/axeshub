"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { revalidatePath } from "next/cache";
import { seedAppifyDefaultPages } from "@/lib/theme-engine/appify-defaults";

export interface PageActionResponse {
  success: boolean;
  error?: string;
  page?: any;
}

export async function createPageAction(params: {
  pageName: string;
  pageSlug: string;
  pageType?: string;
  showInNavigation?: boolean;
  navLocation?: "main" | "footer" | "both" | "none";
}): Promise<PageActionResponse> {
  try {
    const { storeId, client, ctx } = await getStoreAndClient();
    const cleanSlug = params.pageSlug
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-|-$/g, "");

    if (!cleanSlug) {
      return { success: false, error: "A valid URL slug is required." };
    }

    // Check slug collision
    const { data: existing } = await client
      .from("builder_pages")
      .select("id")
      .eq("store_id", storeId)
      .eq("page_slug", cleanSlug)
      .maybeSingle();

    if (existing) {
      return { success: false, error: `A page with URL slug "/pages/${cleanSlug}" already exists.` };
    }

    const { data: inserted, error: insertError } = await client
      .from("builder_pages")
      .insert({
        store_id: storeId,
        page_name: params.pageName.trim() || "Untitled Page",
        page_slug: cleanSlug,
        theme_id: "appify",
        page_type: params.pageType || "custom",
        is_system: false,
        is_required: false,
        is_enabled: true,
        show_in_navigation: Boolean(params.showInNavigation),
        nav_location: params.navLocation || "none",
        is_published: true,
        revision: 1,
        schema_version: 1,
        renderer_version: "1.0.0",
      })
      .select()
      .single();

    if (insertError) {
      return { success: false, error: insertError.message };
    }

    revalidatePath("/dashboard/theme");
    revalidatePath(`/s/${ctx.storeSlug}/pages/${cleanSlug}`);

    return { success: true, page: inserted };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to create page." };
  }
}

export async function updatePageAction(params: {
  pageId: string;
  pageName?: string;
  pageSlug?: string;
  isEnabled?: boolean;
  isPublished?: boolean;
  showInNavigation?: boolean;
  navLocation?: "main" | "footer" | "both" | "none";
  seoTitle?: string;
  seoDescription?: string;
}): Promise<PageActionResponse> {
  try {
    const { storeId, client, ctx } = await getStoreAndClient();

    const { data: existing } = await client
      .from("builder_pages")
      .select("id, is_required, is_system, page_slug")
      .eq("id", params.pageId)
      .eq("store_id", storeId)
      .single();

    if (!existing) {
      return { success: false, error: "Page not found." };
    }

    // Prevent disabling critical required pages
    if (existing.is_required && params.isEnabled === false) {
      return {
        success: false,
        error: `The ${existing.page_slug} page is required for core store operation and cannot be disabled.`,
      };
    }

    const patch: any = {};
    if (params.pageName !== undefined) patch.page_name = params.pageName.trim();
    if (params.isEnabled !== undefined) patch.is_enabled = params.isEnabled;
    if (params.isPublished !== undefined) patch.is_published = params.isPublished;
    if (params.showInNavigation !== undefined) patch.show_in_navigation = params.showInNavigation;
    if (params.navLocation !== undefined) patch.nav_location = params.navLocation;
    if (params.seoTitle !== undefined) patch.seo_title = params.seoTitle;
    if (params.seoDescription !== undefined) patch.seo_description = params.seoDescription;

    if (params.pageSlug !== undefined && !existing.is_system) {
      const cleanSlug = params.pageSlug
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-|-$/g, "");
      if (cleanSlug && cleanSlug !== existing.page_slug) {
        patch.page_slug = cleanSlug;
      }
    }

    const { data: updated, error: updateErr } = await client
      .from("builder_pages")
      .update(patch)
      .eq("id", params.pageId)
      .eq("store_id", storeId)
      .select()
      .single();

    if (updateErr) {
      return { success: false, error: updateErr.message };
    }

    revalidatePath("/dashboard/theme");
    revalidatePath(`/s/${ctx.storeSlug}`);
    if (existing.page_slug) {
      revalidatePath(`/s/${ctx.storeSlug}/pages/${existing.page_slug}`);
    }

    return { success: true, page: updated };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to update page." };
  }
}

export async function deletePageAction(pageId: string): Promise<PageActionResponse> {
  try {
    const { storeId, client, ctx } = await getStoreAndClient();

    const { data: page } = await client
      .from("builder_pages")
      .select("id, page_slug, is_required, is_system")
      .eq("id", pageId)
      .eq("store_id", storeId)
      .single();

    if (!page) {
      return { success: false, error: "Page not found." };
    }

    if (page.is_required) {
      return {
        success: false,
        error: `Cannot delete "${page.page_slug}": This is a core required store page.`,
      };
    }

    const { error: delErr } = await client
      .from("builder_pages")
      .delete()
      .eq("id", pageId)
      .eq("store_id", storeId);

    if (delErr) {
      return { success: false, error: delErr.message };
    }

    revalidatePath("/dashboard/theme");
    revalidatePath(`/s/${ctx.storeSlug}`);
    revalidatePath(`/s/${ctx.storeSlug}/pages/${page.page_slug}`);

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to delete page." };
  }
}

export async function restoreAppifyDefaultsAction(): Promise<{ success: boolean; error?: string; seededCount?: number }> {
  try {
    const { storeId, client, ctx } = await getStoreAndClient();
    const result = await seedAppifyDefaultPages(client, storeId);

    revalidatePath("/dashboard/theme");
    revalidatePath(`/s/${ctx.storeSlug}`);

    return { success: true, seededCount: result.seededCount };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to restore Appify default pages." };
  }
}
