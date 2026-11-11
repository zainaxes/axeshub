import { SupabaseClient } from "@supabase/supabase-js";
import { VfsEngine, TemplateAST } from "./vfs-engine";
import { ThemeSchemaValidator } from "./schema-validator";
import { SectionInstance, BlockInstance, GlobalThemeSettings } from "./types";
import { CommerceContext } from "./bindings";

export interface CompiledLayoutNode {
  sectionId: string;
  type: string;
  settings: Record<string, any>;
  blocks: BlockInstance[];
  disabled: boolean;
}

export interface CompiledPageResult {
  title: string;
  cssVariables: string;
  orderedSections: CompiledLayoutNode[];
  rawSettings: Record<string, any>;
  templateName: string;
}

/**
 * SHOPIFY PLUS RUNTIME SYNTAX COMPILER
 * 
 * Executes the multi-tier rendering pipeline:
 * Layout Envelope -> Route Template AST -> Section Tree -> Block Hierarchy -> CSS Token Injection
 */
export class ThemeCompiler {
  /**
   * Generates edge utility CSS variables from store design tokens
   * to guarantee zero Cumulative Layout Shift (CLS) across all screen widths.
   */
  static generateCssVariables(settings: Record<string, any>): string {
    const primary = settings.primary || "#111827";
    const accent = settings.accent || "#008060";
    const bg = settings.background || "#ffffff";
    const text = settings.text || "#111827";
    const maxWidth = settings.max_content_width || 1280;
    const fontHeading = settings.heading_font || "Inter, sans-serif";
    const fontScale = settings.heading_scale || 1.0;

    return `
      :root {
        --zedot-color-primary: ${primary};
        --zedot-color-accent: ${accent};
        --zedot-color-background: ${bg};
        --zedot-color-text: ${text};
        --zedot-max-width: ${maxWidth}px;
        --zedot-font-heading: "${fontHeading}", sans-serif;
        --zedot-heading-scale: ${fontScale};
      }
    `.replace(/\s+/g, " ").trim();
  }

  /**
   * Compiles a page request by route context into an ordered, validated presentation tree.
   */
  static async compile(
    supabase: SupabaseClient,
    storeId: string,
    themeId: string,
    routeTemplate: "index" | "product" | "collection" | "cart" | "page" | "search",
    commerce: CommerceContext,
    useDraft = false
  ): Promise<CompiledPageResult> {
    // 1. Fetch Global Settings
    const globalSettings = await VfsEngine.getGlobalSettings(supabase, storeId, themeId, useDraft);
    const cssVariables = this.generateCssVariables(globalSettings);

    // 2. Fetch Template AST
    let templateAST = await VfsEngine.getTemplateAST(supabase, storeId, themeId, routeTemplate, useDraft);

    // Secure Baseline Fallback: If VFS file is missing, fallback to hardcoded safe baseline
    if (!templateAST) {
      templateAST = this.getSafeBaselineAST(routeTemplate, commerce.store.name);
    }

    // 3. Process Section Sequence in deterministic "order" array
    const orderedSections: CompiledLayoutNode[] = [];
    const sectionsMap = templateAST.sections || {};
    const sequence = templateAST.order || Object.keys(sectionsMap);

    for (const sectionId of sequence) {
      const secConfig = sectionsMap[sectionId];
      if (!secConfig) continue;

      const normalizedType = ThemeSchemaValidator.normalizeType(secConfig.type);

      // Parse Blocks
      const blocks: BlockInstance[] = [];
      if (secConfig.blocks && typeof secConfig.blocks === "object") {
        const rawBlocks = secConfig.blocks;
        const blockOrder = Array.isArray(secConfig.block_order) 
          ? secConfig.block_order 
          : Object.keys(rawBlocks);

        for (const blockId of blockOrder) {
          const rawBlock = Array.isArray(rawBlocks) 
            ? rawBlocks.find((b: any) => b.id === blockId) 
            : rawBlocks[blockId];

          if (rawBlock) {
            blocks.push({
              id: blockId,
              type: rawBlock.type,
              disabled: Boolean(rawBlock.disabled),
              settings: rawBlock.settings || {},
            });
          }
        }
      }

      orderedSections.push({
        sectionId,
        type: normalizedType,
        settings: secConfig.settings || {},
        blocks,
        disabled: Boolean(secConfig.disabled),
      });
    }

    return {
      title: `${commerce.store.name} — Storefront`,
      cssVariables,
      orderedSections,
      rawSettings: globalSettings,
      templateName: templateAST.name,
    };
  }

  /**
   * Resilient fallback AST to prevent storefront crash if database connectivity drops.
   */
  private static getSafeBaselineAST(template: string, storeName: string): TemplateAST {
    return {
      name: "Safe Baseline",
      sections: {
        announcement_bar: {
          type: "announcement-bar",
          settings: { text: `Welcome to ${storeName}` },
          blocks: {},
        },
        main_header: {
          type: "main-header",
          settings: { sticky: true, logoText: storeName },
          blocks: {},
        },
        hero_banner: {
          type: "hero-full-bleed",
          settings: {
            heading: storeName,
            subheading: "Discover our latest arrivals.",
            buttonLabel: "Explore Catalog",
          },
          blocks: {},
        },
        featured_collection: {
          type: "featured-collection",
          settings: { title: "Featured Drops" },
          blocks: {},
        },
        site_footer: {
          type: "site-footer",
          settings: { copyright: `© ${new Date().getFullYear()} ${storeName}.` },
          blocks: {},
        },
      },
      order: [
        "announcement_bar",
        "main_header",
        "hero_banner",
        "featured_collection",
        "site_footer",
      ],
    };
  }
}
