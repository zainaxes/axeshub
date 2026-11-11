import type { AxesBlockNode, AxesPageDocument } from "../types/document";
import {
  AXES_MAX_TOTAL_NODES,
  AXES_MAX_TREE_DEPTH,
  sanitizeBlockNode,
} from "./block.schema";
import { AxesPageDocumentSchema } from "./document.schema";
import { canAcceptChild, getBlockDefinition } from "../blocks/registry";
import { isSafeColor } from "../serialization/sanitize-css";

export interface DocumentValidationResult {
  valid: boolean;
  document?: AxesPageDocument;
  errors: string[];
  warnings: string[];
}

export function validateAxesDocument(
  rawDocument: unknown,
  options: { allowUnknownBlocks?: boolean } = { allowUnknownBlocks: true }
): DocumentValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const parsed = AxesPageDocumentSchema.safeParse(rawDocument);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
      warnings,
    };
  }

  const doc = parsed.data;
  const seenIds = new Set<string>();
  let totalNodes = 0;

  function inspectNode(node: AxesBlockNode, parentType: string | "root", depth: number): void {
    totalNodes++;
    if (totalNodes > AXES_MAX_TOTAL_NODES) {
      errors.push(`Document exceeds maximum allowed block count (${AXES_MAX_TOTAL_NODES}).`);
      return;
    }
    if (depth > AXES_MAX_TREE_DEPTH) {
      errors.push(`Document exceeds maximum nesting depth (${AXES_MAX_TREE_DEPTH}) at block "${node.id}".`);
      return;
    }
    if (seenIds.has(node.id)) {
      errors.push(`Duplicate block ID "${node.id}" detected.`);
    }
    seenIds.add(node.id);

    const def = getBlockDefinition(node.type);
    if (!def) {
      if (options.allowUnknownBlocks && node.type === "unknown") {
        warnings.push(`Preserved unsupported legacy block "${node.id}".`);
        return;
      }
      if (options.allowUnknownBlocks) {
        warnings.push(`Unknown block type "${node.type}" (${node.id}) will render safely as unsupported.`);
        return;
      }
      errors.push(`Unknown block type "${node.type}" (${node.id}).`);
      return;
    }

    const childCount = node.children?.length || 0;
    const nesting = canAcceptChild(parentType, node.type, 0);
    if (!nesting.allowed) {
      errors.push(nesting.reason || `Invalid nesting for "${node.type}" under "${parentType}".`);
    }
    if (def.maxChildren !== undefined && childCount > def.maxChildren) {
      errors.push(`Block "${node.id}" (${node.type}) exceeds maxChildren (${def.maxChildren}).`);
    }

    for (const child of node.children || []) {
      inspectNode(child, node.type, depth + 1);
    }
  }

  for (const rootNode of doc.root) {
    inspectNode(rootNode, "root", 1);
  }

  if (errors.length > 0) {
    return { valid: false, errors, warnings };
  }

  const sanitizedDoc: AxesPageDocument = {
    ...doc,
    settings: {
      widthMode: doc.settings.widthMode,
      background: isSafeColor(doc.settings.background) ? doc.settings.background : "#ffffff",
      textColor: isSafeColor(doc.settings.textColor) ? doc.settings.textColor : "#111111",
      accentColor: isSafeColor(doc.settings.accentColor) ? doc.settings.accentColor : "#111111",
      fontFamily: doc.settings.fontFamily.replace(/[;<>{}]/g, "").slice(0, 120) || "Inter, system-ui, sans-serif",
    },
    root: doc.root.map(sanitizeBlockNode),
  };

  return { valid: true, document: sanitizedDoc, errors, warnings };
}
