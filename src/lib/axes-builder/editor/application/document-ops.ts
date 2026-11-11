import type { AxesBlockNode, AxesPageDocument } from "../../types/document";
import {
  canAcceptChild,
  cloneBlockNodeTree,
  createBlockNode,
} from "../../blocks/registry";

export interface NodeLocation {
  node: AxesBlockNode;
  parent: AxesBlockNode | null;
  siblings: AxesBlockNode[];
  index: number;
}

export function findNodeLocation(
  root: AxesBlockNode[],
  nodeId: string,
  parent: AxesBlockNode | null = null
): NodeLocation | null {
  for (let i = 0; i < root.length; i++) {
    const item = root[i];
    if (item.id === nodeId) {
      return { node: item, parent, siblings: root, index: i };
    }
    if (item.children && item.children.length > 0) {
      const found = findNodeLocation(item.children, nodeId, item);
      if (found) return found;
    }
  }
  return null;
}

export function cloneDocument(doc: AxesPageDocument): AxesPageDocument {
  return JSON.parse(JSON.stringify(doc)) as AxesPageDocument;
}

export function insertBlockInDocument(
  doc: AxesPageDocument,
  blockType: string,
  targetParentId: string | null,
  insertIndex?: number
): { ok: true; document: AxesPageDocument; insertedId: string } | { ok: false; error: string } {
  const next = cloneDocument(doc);

  if (targetParentId === null) {
    const check = canAcceptChild("root", blockType, next.root.length);
    if (!check.allowed) {
      return { ok: false, error: check.reason || "Invalid placement at document root." };
    }
    const newNode = createBlockNode(blockType);
    const idx =
      insertIndex !== undefined
        ? Math.max(0, Math.min(next.root.length, insertIndex))
        : next.root.length;
    next.root.splice(idx, 0, newNode);
    return { ok: true, document: next, insertedId: newNode.id };
  }

  const parentLoc = findNodeLocation(next.root, targetParentId);
  if (!parentLoc) {
    return { ok: false, error: `Parent block "${targetParentId}" not found.` };
  }

  const children = parentLoc.node.children || (parentLoc.node.children = []);
  const check = canAcceptChild(parentLoc.node.type, blockType, children.length);
  if (!check.allowed) {
    return { ok: false, error: check.reason || "Invalid nesting." };
  }

  const newNode = createBlockNode(blockType);
  const idx =
    insertIndex !== undefined
      ? Math.max(0, Math.min(children.length, insertIndex))
      : children.length;
  children.splice(idx, 0, newNode);
  return { ok: true, document: next, insertedId: newNode.id };
}

export function isDescendant(parent: AxesBlockNode, potentialChildId: string): boolean {
  if (parent.id === potentialChildId) return true;
  for (const child of parent.children || []) {
    if (isDescendant(child, potentialChildId)) return true;
  }
  return false;
}

export function moveBlockInDocument(
  doc: AxesPageDocument,
  sourceNodeId: string,
  targetParentId: string | null,
  targetIndex: number
): { ok: true; document: AxesPageDocument } | { ok: false; error: string } {
  const next = cloneDocument(doc);
  const srcLoc = findNodeLocation(next.root, sourceNodeId);
  if (!srcLoc) {
    return { ok: false, error: "Source block not found." };
  }

  if (targetParentId !== null) {
    if (isDescendant(srcLoc.node, targetParentId)) {
      return { ok: false, error: "Cannot move a block inside itself or its own descendants." };
    }
    const dstLoc = findNodeLocation(next.root, targetParentId);
    if (!dstLoc) {
      return { ok: false, error: "Target parent container not found." };
    }
    const targetChildren = dstLoc.node.children || (dstLoc.node.children = []);
    const sameParent = srcLoc.parent?.id === dstLoc.node.id;
    const check = canAcceptChild(
      dstLoc.node.type,
      srcLoc.node.type,
      sameParent ? targetChildren.length - 1 : targetChildren.length
    );
    if (!check.allowed) {
      return { ok: false, error: check.reason || "Invalid target container." };
    }

    const [removed] = srcLoc.siblings.splice(srcLoc.index, 1);
    let adjustedIndex = targetIndex;
    if (sameParent && srcLoc.index < targetIndex) {
      adjustedIndex = Math.max(0, targetIndex - 1);
    }
    adjustedIndex = Math.max(0, Math.min(targetChildren.length, adjustedIndex));
    targetChildren.splice(adjustedIndex, 0, removed);
    return { ok: true, document: next };
  }

  const check = canAcceptChild("root", srcLoc.node.type, next.root.length);
  if (!check.allowed) {
    return { ok: false, error: check.reason || "Block cannot be placed at page root." };
  }

  const sameRoot = srcLoc.parent === null;
  const [removed] = srcLoc.siblings.splice(srcLoc.index, 1);
  let adjustedIndex = targetIndex;
  if (sameRoot && srcLoc.index < targetIndex) {
    adjustedIndex = Math.max(0, targetIndex - 1);
  }
  adjustedIndex = Math.max(0, Math.min(next.root.length, adjustedIndex));
  next.root.splice(adjustedIndex, 0, removed);
  return { ok: true, document: next };
}

export function moveSiblingStep(
  doc: AxesPageDocument,
  nodeId: string,
  direction: "up" | "down"
): { ok: true; document: AxesPageDocument } | { ok: false; error: string } {
  const next = cloneDocument(doc);
  const loc = findNodeLocation(next.root, nodeId);
  if (!loc) return { ok: false, error: "Block not found." };

  const targetIdx = direction === "up" ? loc.index - 1 : loc.index + 1;
  if (targetIdx < 0 || targetIdx >= loc.siblings.length) {
    return { ok: false, error: "Block is already at the boundary." };
  }

  const [item] = loc.siblings.splice(loc.index, 1);
  loc.siblings.splice(targetIdx, 0, item);
  return { ok: true, document: next };
}

export function duplicateBlockInDocument(
  doc: AxesPageDocument,
  nodeId: string
): { ok: true; document: AxesPageDocument; clonedId: string } | { ok: false; error: string } {
  const next = cloneDocument(doc);
  const loc = findNodeLocation(next.root, nodeId);
  if (!loc) return { ok: false, error: "Block not found." };

  if (loc.parent) {
    const check = canAcceptChild(loc.parent.type, loc.node.type, loc.siblings.length);
    if (!check.allowed) {
      return { ok: false, error: check.reason || "Maximum child limit reached." };
    }
  }

  const cloned = cloneBlockNodeTree(loc.node);
  loc.siblings.splice(loc.index + 1, 0, cloned);
  return { ok: true, document: next, clonedId: cloned.id };
}

export function deleteBlockInDocument(
  doc: AxesPageDocument,
  nodeId: string
): { ok: true; document: AxesPageDocument } | { ok: false; error: string } {
  const next = cloneDocument(doc);
  const loc = findNodeLocation(next.root, nodeId);
  if (!loc) return { ok: false, error: "Block not found." };

  if (loc.parent?.type === "columns-grid" && loc.siblings.length <= 1) {
    return { ok: false, error: "A columns grid must contain at least 1 column." };
  }

  loc.siblings.splice(loc.index, 1);
  return { ok: true, document: next };
}

export function updateBlockFieldInDocument(
  doc: AxesPageDocument,
  nodeId: string,
  target: "props" | "styles" | "responsive",
  key: string,
  value: unknown
): { ok: true; document: AxesPageDocument } | { ok: false; error: string } {
  const next = cloneDocument(doc);
  const loc = findNodeLocation(next.root, nodeId);
  if (!loc) return { ok: false, error: "Block not found." };

  if (target === "props") {
    loc.node.props = { ...loc.node.props, [key]: value };
  } else if (target === "styles") {
    loc.node.styles = { ...(loc.node.styles || {}), [key]: value };
  } else if (target === "responsive") {
    let normalizedValue = value;
    if (key.startsWith("colSpan") && typeof value === "number") {
      normalizedValue = Math.min(12, Math.max(2, Math.round(value)));
    }
    loc.node.responsive = { ...(loc.node.responsive || {}), [key]: normalizedValue };
  }

  return { ok: true, document: next };
}
