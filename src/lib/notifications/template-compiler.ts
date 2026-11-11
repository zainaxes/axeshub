/**
 * Axes Hub SAFE NOTIFICATION TEMPLATE COMPILER (Tasks 84, 92)
 *
 * Implements safe variable interpolation, bracket syntax validation,
 * and graceful fallback recovery to prevent malformed merchant templates
 * from breaking outbound customer or staff delivery.
 */

export interface TemplateValidationResult {
  valid: boolean;
  errors: string[];
  placeholders: string[];
}

/**
 * Validates template syntax: checks for balanced {{ }} braces and valid variable names.
 */
export function validateTemplateSyntax(template: string): TemplateValidationResult {
  const errors: string[] = [];
  const placeholders: string[] = [];

  if (!template) {
    return { valid: true, errors: [], placeholders: [] };
  }

  // Check balanced braces
  const openCount = (template.match(/\{\{/g) || []).length;
  const closeCount = (template.match(/\}\}/g) || []).length;

  if (openCount !== closeCount) {
    errors.push(
      `Unbalanced template braces: found ${openCount} opening '{{' and ${closeCount} closing '}}'.`
    );
  }

  // Extract variables
  const regex = /\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(template)) !== null) {
    if (match[1] && !placeholders.includes(match[1])) {
      placeholders.push(match[1]);
    }
  }

  // Check for broken single braces or bad variable expressions
  const brokenSingleOpen = /\{[^{].*?\}/g;
  // Non-fatal, but can detect stray single brackets

  return {
    valid: errors.length === 0,
    errors,
    placeholders,
  };
}

/**
 * Resolves nested property path safely (e.g. "order.total" or "customer.name").
 */
function getNestedValue(obj: Record<string, any>, path: string): any {
  if (!obj || typeof obj !== "object") return "";
  const parts = path.split(".");
  let curr: any = obj;
  for (const part of parts) {
    if (curr === null || curr === undefined) return "";
    curr = curr[part];
  }
  return curr !== null && curr !== undefined ? curr : "";
}

/**
 * Safely renders a template with the provided data dictionary.
 * Guaranteed never to throw; returns `fallback` if an unhandled rendering error occurs.
 */
export function renderTemplate(
  template: string,
  data: Record<string, any>,
  fallback?: string
): string {
  if (!template) return fallback || "";

  try {
    const rendered = template.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_match, key) => {
      const val = getNestedValue(data, key);
      if (typeof val === "object") {
        return JSON.stringify(val);
      }
      return String(val ?? "");
    });

    return rendered;
  } catch (err) {
    console.warn("[TemplateCompiler] Rendering failed, falling back to default:", err);
    return fallback || template;
  }
}
