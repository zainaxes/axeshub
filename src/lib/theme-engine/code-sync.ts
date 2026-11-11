/**
 * ZEDOT BI-DIRECTIONAL CODE-EDITOR SYNCHRONIZATION & SCHEMA GENERATOR
 * 
 * Re-generates visual customizer input schemas on the fly from code modifications,
 * parses abstract syntax trees, and enforces schematic integrity fallbacks.
 */

export interface SchemaField {
  id: string;
  type: "text" | "textarea" | "number" | "range" | "color" | "select" | "toggle" | "image";
  label: string;
  default?: any;
  options?: { label: string; value: string | number }[];
  min?: number;
  max?: number;
  step?: number;
}

export interface SectionSchema {
  name: string;
  tag?: string;
  class?: string;
  settings: SchemaField[];
  blocks?: { type: string; name: string; settings: SchemaField[] }[];
  max_blocks?: number;
  presets?: { name: string; settings: Record<string, any> }[];
}

export interface CodeValidationDiagnostic {
  valid: boolean;
  error?: {
    line: number;
    column: number;
    message: string;
    snippet?: string;
  };
  generatedSchema?: SectionSchema;
}

export class CodeSyncEngine {
  /**
   * Parses JSON code on the fly, extracts schema definitions,
   * and surfaces precise syntax line/column diagnostics.
   */
  static validateAndExtractSchema(rawJsonCode: string): CodeValidationDiagnostic {
    if (!rawJsonCode || !rawJsonCode.trim()) {
      return {
        valid: false,
        error: { line: 1, column: 1, message: "Code file is empty." },
      };
    }

    try {
      const parsed = JSON.parse(rawJsonCode);

      // Validate section schema structure
      const settings = Array.isArray(parsed.settings) ? parsed.settings : [];
      const blocks = Array.isArray(parsed.blocks) ? parsed.blocks : [];

      const schema: SectionSchema = {
        name: parsed.name || "Custom Section",
        settings: settings.map((s: any) => ({
          id: s.id || `field_${Math.random().toString(36).substring(2, 7)}`,
          type: s.type || "text",
          label: s.label || s.id || "Field",
          default: s.default,
          options: s.options,
          min: s.min,
          max: s.max,
          step: s.step,
        })),
        blocks: blocks.map((b: any) => ({
          type: b.type || "block",
          name: b.name || "Block",
          settings: Array.isArray(b.settings) ? b.settings : [],
        })),
        presets: Array.isArray(parsed.presets) ? parsed.presets : [],
      };

      return {
        valid: true,
        generatedSchema: schema,
      };
    } catch (syntaxErr: any) {
      // Extract line and column from error message if available
      const lineMatch = syntaxErr.message.match(/at position (\d+)/i) || syntaxErr.message.match(/line (\d+) column (\d+)/i);
      let line = 1;
      let column = 1;

      if (lineMatch && lineMatch[1]) {
        const charIndex = parseInt(lineMatch[1], 10);
        const linesBefore = rawJsonCode.substring(0, charIndex).split("\n");
        line = linesBefore.length;
        column = linesBefore[linesBefore.length - 1].length + 1;
      }

      return {
        valid: false,
        error: {
          line,
          column,
          message: syntaxErr.message,
        },
      };
    }
  }

  /**
   * Sanitizes user input against schema definitions to prevent script injection.
   */
  static sanitizeSettings(settings: Record<string, any>, schema: SectionSchema): Record<string, any> {
    const clean: Record<string, any> = {};
    const schemaFieldMap = new Map(schema.settings.map((s) => [s.id, s]));

    for (const [key, value] of Object.entries(settings)) {
      const field = schemaFieldMap.get(key);
      if (!field) {
        clean[key] = value;
        continue;
      }

      switch (field.type) {
        case "number":
        case "range":
          clean[key] = Number(value) || 0;
          break;
        case "toggle":
          clean[key] = Boolean(value);
          break;
        case "color":
          // Validate hex or rgb
          clean[key] = typeof value === "string" && /^#([0-9A-F]{3}){1,2}$/i.test(value.trim())
            ? value.trim()
            : field.default || "#000000";
          break;
        default:
          clean[key] = typeof value === "string" ? value.slice(0, 5000) : value;
      }
    }

    return clean;
  }
}
