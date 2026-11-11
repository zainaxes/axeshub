import type { AxesBlockNode } from "../types/document";
import type { AxesBlockDefinition } from "./options/option-schemas";
import { STRUCTURE_BLOCK_DEFINITIONS } from "./definitions/structure-blocks";
import { INNER_BLOCK_DEFINITIONS } from "./definitions/inner-blocks";

const ALL_DEFINITIONS: AxesBlockDefinition[] = [
  ...STRUCTURE_BLOCK_DEFINITIONS,
  ...INNER_BLOCK_DEFINITIONS,
];

const BLOCK_MAP = new Map<string, AxesBlockDefinition>(
  ALL_DEFINITIONS.map((def) => [def.type, def])
);

export function getBlockDefinition(type: string): AxesBlockDefinition | undefined {
  return BLOCK_MAP.get(type);
}

export function getAllBlockDefinitions(): AxesBlockDefinition[] {
  return ALL_DEFINITIONS;
}

export function getPaletteBlockDefinitions(): AxesBlockDefinition[] {
  return ALL_DEFINITIONS.filter((def) => def.type !== "column-item");
}

export function generateBlockId(prefix = "blk"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createBlockNode(
  type: string,
  overrides?: Partial<Pick<AxesBlockNode, "props" | "styles" | "responsive" | "children">>
): AxesBlockNode {
  const def = getBlockDefinition(type);
  if (!def) {
    throw new Error(`Unknown Axes block type: "${type}"`);
  }

  let children: AxesBlockNode[] = overrides?.children ? [...overrides.children] : [];
  if (type === "columns-grid" && children.length === 0) {
    children = [1, 2, 3].map((idx) =>
      createBlockNode("column-item", {
        props: {
          title: `Highlight ${idx}`,
          body: "<p>Describe a key product benefit or store policy.</p>",
        },
        responsive: {
          colSpanDesktop: 4,
          colSpanTablet: 6,
          colSpanMobile: 12,
        },
      })
    );
  }

  return {
    id: generateBlockId(),
    type: def.type,
    version: 1,
    props: { ...structuredClone(def.defaultProps), ...(overrides?.props || {}) },
    styles: { ...(def.defaultStyles || {}), ...(overrides?.styles || {}) },
    responsive: { ...(overrides?.responsive || {}) },
    children,
  };
}

export function cloneBlockNodeTree(node: AxesBlockNode): AxesBlockNode {
  return {
    ...structuredClone(node),
    id: generateBlockId(),
    children: (node.children || []).map((child) => cloneBlockNodeTree(child)),
  };
}

/**
 * Enforces structural nesting rules (Manifest Section 5.1.B).
 * Rejects invalid nesting cleanly with an explanatory reason.
 */
export function canAcceptChild(
  parentType: string | "root",
  childType: string,
  currentChildCount = 0
): { allowed: boolean; reason?: string } {
  const childDef = getBlockDefinition(childType);
  if (!childDef) {
    return { allowed: false, reason: `Unsupported block type "${childType}".` };
  }

  if (parentType === "root") {
    if (!childDef.allowedParents.includes("root")) {
      return {
        allowed: false,
        reason: `"${childDef.name}" is an inner block and must be placed inside a structure section or column.`,
      };
    }
    return { allowed: true };
  }

  const parentDef = getBlockDefinition(parentType);
  if (!parentDef) {
    return { allowed: false, reason: `Unknown parent container "${parentType}".` };
  }

  if (!parentDef.allowedChildren.includes(childType) || !childDef.allowedParents.includes(parentType)) {
    return {
      allowed: false,
      reason: `"${childDef.name}" cannot be nested inside "${parentDef.name}".`,
    };
  }

  if (parentDef.maxChildren !== undefined && currentChildCount >= parentDef.maxChildren) {
    return {
      allowed: false,
      reason: `"${parentDef.name}" supports at most ${parentDef.maxChildren} child blocks.`,
    };
  }

  return { allowed: true };
}
