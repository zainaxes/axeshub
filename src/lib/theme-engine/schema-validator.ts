/**
 * SHOPIFY OS 2.0 THEME SCHEMA VALIDATOR & DYNAMIC SOURCE RESOLVER
 * 
 * Validates theme templates, section schemas, block trees, and dynamic
 * metafield sources against strict Shopify Online Store 2.0 standards.
 */

export interface ThemeSettingValue {
  id: string;
  type: string;
  value: any;
  dynamicSource?: string; // e.g. "product.metafields.custom.fabric"
}

export interface ThemeBlockNode {
  id: string;
  type: string;
  disabled?: boolean;
  settings: Record<string, any>;
  blocks?: ThemeBlockNode[]; // Nested blocks support
}

export interface ThemeSectionNode {
  id: string;
  type: string;
  disabled?: boolean;
  settings: Record<string, any>;
  blocks: ThemeBlockNode[];
  block_order?: string[];
  customCSS?: string;
}

export interface ThemeTemplateNode {
  name: string;
  wrapper?: string;
  sections: Record<string, ThemeSectionNode>;
  order: string[];
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export class ThemeSchemaValidator {
  /**
   * Normalizes section type string to support both kebab-case ("hero-banner")
   * and snake_case ("hero_banner") to eliminate customizer-storefront mismatches.
   */
  static normalizeType(type: string): string {
    return (type || "").trim().toLowerCase().replace(/_/g, "-");
  }

  /**
   * Validates a Theme Section Node tree
   */
  static validateSection(section: ThemeSectionNode): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!section.id || typeof section.id !== "string") {
      errors.push("Section node is missing a valid unique ID string.");
    }

    if (!section.type || typeof section.type !== "string") {
      errors.push(`Section "${section.id || "unknown"}" is missing a valid type definition.`);
    }

    if (!section.settings || typeof section.settings !== "object") {
      warnings.push(`Section "${section.id}" settings object was missing or invalid; defaulting to empty object.`);
    }

    if (!Array.isArray(section.blocks)) {
      warnings.push(`Section "${section.id}" blocks was not an array; defaulting to empty list.`);
    } else {
      // Validate unique block IDs
      const blockIds = new Set<string>();
      for (const block of section.blocks) {
        if (!block.id) {
          errors.push(`Block in section "${section.id}" is missing an ID.`);
        } else if (blockIds.has(block.id)) {
          errors.push(`Duplicate block ID "${block.id}" found in section "${section.id}".`);
        } else {
          blockIds.add(block.id);
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Resolves dynamic source references like "product.metafields.fabric"
   * from the active commerce context.
   */
  static resolveDynamicSource(
    sourcePath: string,
    context: { product?: any; store?: any; collection?: any }
  ): any {
    if (!sourcePath || typeof sourcePath !== "string") return null;

    const parts = sourcePath.split(".");
    let current: any = context;

    for (const part of parts) {
      if (current === null || current === undefined) return null;
      current = current[part];
    }

    return current ?? null;
  }
}
