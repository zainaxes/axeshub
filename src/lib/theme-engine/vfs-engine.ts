import { SupabaseClient } from "@supabase/supabase-js";
import { ThemeSchemaValidator, ThemeTemplateNode, ValidationResult } from "./schema-validator";

export interface VfsFile {
  id?: string;
  storeId: string;
  themeId: string;
  path: string;
  contentType: "json" | "css" | "js" | "liquid" | "html";
  rawContent: string;
  draftContent?: string | null;
  isModified: boolean;
  version: number;
}

export interface TemplateAST {
  name: string;
  wrapper?: string;
  sections: Record<string, {
    type: string;
    settings: Record<string, any>;
    blocks?: Record<string, { type: string; settings: Record<string, any> }> | any[];
    block_order?: string[];
    disabled?: boolean;
  }>;
  order: string[];
}

/**
 * SHOPIFY PLUS DATABASE-BACKED VIRTUAL FILE SYSTEM (VFS)
 * 
 * Provides atomic, isolated multi-tenant file system operations for
 * layouts, templates, sections, and configuration schemas.
 */
export class VfsEngine {
  /**
   * Reads a file from the theme Virtual File System.
   * If `useDraft` is true, returns the visual customizer working copy (draft_content).
   */
  static async readFile(
    supabase: SupabaseClient,
    storeId: string,
    themeId: string,
    path: string,
    useDraft = false
  ): Promise<{ content: string; contentType: string; isModified: boolean } | null> {
    try {
      const { data, error } = await supabase
        .from("theme_files")
        .select("raw_content, draft_content, content_type, is_modified")
        .eq("store_id", storeId)
        .eq("theme_id", themeId)
        .eq("path", path)
        .maybeSingle();

      if (error || !data) {
        return null;
      }

      const content = (useDraft && data.draft_content !== null) 
        ? data.draft_content 
        : data.raw_content;

      return {
        content,
        contentType: data.content_type,
        isModified: Boolean(data.is_modified),
      };
    } catch (err) {
      console.error(`VfsEngine.readFile error for ${path}:`, err);
      return null;
    }
  }

  /**
   * Writes a file to the Virtual File System.
   * By default, writes to `draft_content` and marks `is_modified = true`
   * ensuring zero live storefront disruption during merchant visual editing.
   */
  static async writeFile(
    supabase: SupabaseClient,
    storeId: string,
    themeId: string,
    path: string,
    content: string,
    contentType: "json" | "css" | "js" | "liquid" | "html" = "json",
    asDraft = true
  ): Promise<{ success: boolean; error?: string }> {
    try {
      // Validate JSON syntax if content is JSON
      if (contentType === "json") {
        try {
          JSON.parse(content);
        } catch (jsonErr: any) {
          return { success: false, error: `Invalid JSON syntax: ${jsonErr.message}` };
        }
      }

      const updatePayload = asDraft
        ? { draft_content: content, is_modified: true, updated_at: new Date().toISOString() }
        : { raw_content: content, draft_content: content, is_modified: false, updated_at: new Date().toISOString() };

      const { error: upsertErr } = await supabase
        .from("theme_files")
        .upsert(
          {
            store_id: storeId,
            theme_id: themeId,
            path,
            content_type: contentType,
            ...updatePayload,
          },
          { onConflict: "store_id,theme_id,path" }
        );

      if (upsertErr) {
        return { success: false, error: upsertErr.message };
      }

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || "Failed to write VFS file." };
    }
  }

  /**
   * Loads and parses a template into an Abstract Syntax Tree (AST).
   * Validates section structure and deterministic order array.
   */
  static async getTemplateAST(
    supabase: SupabaseClient,
    storeId: string,
    themeId: string,
    templateName: string, // e.g. "index", "product", "collection"
    useDraft = false
  ): Promise<TemplateAST | null> {
    const path = `templates/${templateName}.json`;
    const fileResult = await this.readFile(supabase, storeId, themeId, path, useDraft);

    if (!fileResult) {
      return null;
    }

    try {
      const parsed = JSON.parse(fileResult.content);

      // Validate Shopify template AST structure
      const sections = parsed.sections || {};
      const order = Array.isArray(parsed.order) 
        ? parsed.order 
        : Object.keys(sections);

      return {
        name: parsed.name || templateName,
        wrapper: parsed.wrapper,
        sections,
        order,
      };
    } catch (err) {
      console.error(`Error parsing template AST for ${path}:`, err);
      return null;
    }
  }

  /**
   * Atomically promotes visual customizer draft changes to the live production storefront.
   */
  static async publishDraft(
    supabase: SupabaseClient,
    storeId: string,
    themeId: string,
    revisionNote = "Published via Visual Customizer"
  ): Promise<{ success: boolean; publishedCount?: number; error?: string }> {
    try {
      const { data, error } = await supabase.rpc("rpc_publish_theme_draft", {
        p_store_id: storeId,
        p_theme_id: themeId,
        p_revision_note: revisionNote,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true, publishedCount: data?.publishedFilesCount };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Discards staging modifications and rolls back to live production content.
   */
  static async discardDraft(
    supabase: SupabaseClient,
    storeId: string,
    themeId: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { data, error } = await supabase.rpc("rpc_discard_theme_draft", {
        p_store_id: storeId,
        p_theme_id: themeId,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Retrieves global store design tokens (config/settings_data.json)
   */
  static async getGlobalSettings(
    supabase: SupabaseClient,
    storeId: string,
    themeId: string,
    useDraft = false
  ): Promise<Record<string, any>> {
    const file = await this.readFile(supabase, storeId, themeId, "config/settings_data.json", useDraft);
    if (!file) {
      return {
        primary: "#111827",
        accent: "#008060",
        background: "#ffffff",
        text: "#111827",
        heading_font: "Inter",
        heading_scale: 1.0,
        max_content_width: 1280,
      };
    }

    try {
      const parsed = JSON.parse(file.content);
      return parsed.current || parsed;
    } catch {
      return {};
    }
  }
}
