import type { AxesBreakpoint, AxesBlockNode, AxesPageDocument } from "./document";

export type AxesSaveStatus = "idle" | "dirty" | "saving" | "saved" | "conflict" | "error";

export interface AxesSelectionState {
  selectedNodeId: string | null;
  hoveredNodeId: string | null;
  editingTextNodeId: string | null;
}

export interface AxesDragPayload {
  source: "palette" | "canvas";
  blockType?: string;
  nodeId?: string;
}

export type AxesDropPosition = "before" | "after" | "inside";

export interface AxesDropTarget {
  targetNodeId: string | null; // null = root document end
  position: AxesDropPosition;
  valid: boolean;
  reason?: string;
}

export interface AxesEditorState {
  instanceId: string;
  document: AxesPageDocument;
  selection: AxesSelectionState;
  viewport: AxesBreakpoint;
  canUndo: boolean;
  canRedo: boolean;
  saveStatus: AxesSaveStatus;
  revision: number;
  isPublished: boolean;
  lastError: string | null;
}

export type AxesEditorEventMap = {
  "axes:ready": { instanceId: string; pageId: string };
  "axes:document-change": { instanceId: string; document: AxesPageDocument; dirty: boolean };
  "axes:selection-change": { instanceId: string; selectedNode: AxesBlockNode | null };
  "axes:save-request": { instanceId: string; document: AxesPageDocument };
  "axes:save-state": { instanceId: string; status: AxesSaveStatus; revision?: number; error?: string };
  "axes:publish-request": { instanceId: string; document: AxesPageDocument };
  "axes:runtime-error": { instanceId: string; error: string };
};

export type AxesEditorEventName = keyof AxesEditorEventMap;
