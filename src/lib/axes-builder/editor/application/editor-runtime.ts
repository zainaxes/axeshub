import type { AxesBlockNode, AxesBreakpoint, AxesPageDocument } from "../../types/document";
import type {
  AxesDragPayload,
  AxesEditorEventMap,
  AxesEditorEventName,
  AxesEditorState,
  AxesSaveStatus,
} from "../../types/editor";
import { HistoryManager, OperationQueue } from "../history/history-manager";
import {
  cloneDocument,
  deleteBlockInDocument,
  duplicateBlockInDocument,
  findNodeLocation,
  insertBlockInDocument,
  moveBlockInDocument,
  moveSiblingStep,
  updateBlockFieldInDocument,
} from "./document-ops";

type Listener<K extends AxesEditorEventName> = (payload: AxesEditorEventMap[K]) => void;

export class AxesEditorRuntime {
  readonly instanceId: string;
  private state: AxesEditorState;
  private readonly history = new HistoryManager(40);
  private readonly queue = new OperationQueue();
  private listeners = new Map<AxesEditorEventName, Set<(payload: never) => void>>();
  private stateSubscribers = new Set<(state: AxesEditorState) => void>();
  private destroyed = false;

  public dragPayload: AxesDragPayload | null = null;

  constructor(initialDocument: AxesPageDocument, revision = 1, isPublished = false) {
    this.instanceId = `axes_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    this.state = {
      instanceId: this.instanceId,
      document: cloneDocument(initialDocument),
      selection: {
        selectedNodeId: null,
        hoveredNodeId: null,
        editingTextNodeId: null,
      },
      viewport: "desktop",
      canUndo: false,
      canRedo: false,
      saveStatus: "idle",
      revision,
      isPublished,
      lastError: null,
    };
  }

  getState(): AxesEditorState {
    return this.state;
  }

  getSelectedNode(): AxesBlockNode | null {
    const id = this.state.selection.selectedNodeId;
    if (!id) return null;
    return findNodeLocation(this.state.document.root, id)?.node || null;
  }

  subscribeState(cb: (state: AxesEditorState) => void): () => void {
    this.stateSubscribers.add(cb);
    cb(this.state);
    return () => {
      this.stateSubscribers.delete(cb);
    };
  }

  on<K extends AxesEditorEventName>(event: K, cb: Listener<K>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    const fn = cb as (payload: never) => void;
    set.add(fn);
    return () => {
      set?.delete(fn);
    };
  }

  emit<K extends AxesEditorEventName>(event: K, payload: AxesEditorEventMap[K]): void {
    if (this.destroyed) return;
    const set = this.listeners.get(event);
    if (!set) return;
    for (const cb of set) {
      (cb as Listener<K>)(payload);
    }
  }

  private notifyState(): void {
    if (this.destroyed) return;
    for (const cb of this.stateSubscribers) {
      cb(this.state);
    }
  }

  private commitDocumentMutation(nextDoc: AxesPageDocument, selectedId?: string | null): void {
    this.history.push(this.state.document);
    this.state = {
      ...this.state,
      document: nextDoc,
      canUndo: this.history.canUndo(),
      canRedo: this.history.canRedo(),
      saveStatus: "dirty",
      lastError: null,
      selection:
        selectedId !== undefined
          ? { ...this.state.selection, selectedNodeId: selectedId }
          : this.state.selection,
    };
    this.emit("axes:document-change", {
      instanceId: this.instanceId,
      document: this.state.document,
      dirty: true,
    });
    if (selectedId !== undefined) {
      this.emit("axes:selection-change", {
        instanceId: this.instanceId,
        selectedNode: this.getSelectedNode(),
      });
    }
    this.notifyState();
  }

  selectNode(nodeId: string | null): void {
    if (this.state.selection.selectedNodeId === nodeId) return;
    this.state = {
      ...this.state,
      selection: {
        ...this.state.selection,
        selectedNodeId: nodeId,
        editingTextNodeId: null,
      },
    };
    this.emit("axes:selection-change", {
      instanceId: this.instanceId,
      selectedNode: this.getSelectedNode(),
    });
    this.notifyState();
  }

  hoverNode(nodeId: string | null): void {
    if (this.state.selection.hoveredNodeId === nodeId) return;
    this.state = {
      ...this.state,
      selection: {
        ...this.state.selection,
        hoveredNodeId: nodeId,
      },
    };
    this.notifyState();
  }

  setViewport(viewport: AxesBreakpoint): void {
    if (this.state.viewport === viewport) return;
    this.state = { ...this.state, viewport };
    this.notifyState();
  }

  async insertBlock(
    blockType: string,
    targetParentId: string | null,
    insertIndex?: number
  ): Promise<{ ok: boolean; error?: string }> {
    return this.queue.exec(() => {
      const res = insertBlockInDocument(this.state.document, blockType, targetParentId, insertIndex);
      if (!res.ok) {
        this.reportError(res.error);
        return { ok: false, error: res.error };
      }
      this.commitDocumentMutation(res.document, res.insertedId);
      return { ok: true };
    });
  }

  async moveBlock(
    sourceNodeId: string,
    targetParentId: string | null,
    targetIndex: number
  ): Promise<{ ok: boolean; error?: string }> {
    return this.queue.exec(() => {
      const res = moveBlockInDocument(
        this.state.document,
        sourceNodeId,
        targetParentId,
        targetIndex
      );
      if (!res.ok) {
        this.reportError(res.error);
        return { ok: false, error: res.error };
      }
      this.commitDocumentMutation(res.document, sourceNodeId);
      return { ok: true };
    });
  }

  async moveSibling(nodeId: string, direction: "up" | "down"): Promise<{ ok: boolean; error?: string }> {
    return this.queue.exec(() => {
      const res = moveSiblingStep(this.state.document, nodeId, direction);
      if (!res.ok) return { ok: false, error: res.error };
      this.commitDocumentMutation(res.document, nodeId);
      return { ok: true };
    });
  }

  async duplicateBlock(nodeId: string): Promise<{ ok: boolean; error?: string }> {
    return this.queue.exec(() => {
      const res = duplicateBlockInDocument(this.state.document, nodeId);
      if (!res.ok) {
        this.reportError(res.error);
        return { ok: false, error: res.error };
      }
      this.commitDocumentMutation(res.document, res.clonedId);
      return { ok: true };
    });
  }

  async deleteBlock(nodeId: string): Promise<{ ok: boolean; error?: string }> {
    return this.queue.exec(() => {
      const res = deleteBlockInDocument(this.state.document, nodeId);
      if (!res.ok) {
        this.reportError(res.error);
        return { ok: false, error: res.error };
      }
      const nextSelected =
        this.state.selection.selectedNodeId === nodeId ? null : this.state.selection.selectedNodeId;
      this.commitDocumentMutation(res.document, nextSelected);
      return { ok: true };
    });
  }

  async updateBlockField(
    nodeId: string,
    target: "props" | "styles" | "responsive",
    key: string,
    value: unknown
  ): Promise<void> {
    await this.queue.exec(() => {
      const res = updateBlockFieldInDocument(this.state.document, nodeId, target, key, value);
      if (!res.ok) {
        this.reportError(res.error);
        return;
      }
      this.commitDocumentMutation(res.document);
    });
  }

  async updatePageSettings(
    patch: Partial<AxesPageDocument["settings"]> & { title?: string; slug?: string }
  ): Promise<void> {
    await this.queue.exec(() => {
      const next = cloneDocument(this.state.document);
      if (patch.title !== undefined) next.title = patch.title;
      if (patch.slug !== undefined) next.slug = patch.slug;
      const settingsPatch = { ...patch };
      delete settingsPatch.title;
      delete settingsPatch.slug;
      next.settings = { ...next.settings, ...settingsPatch };
      this.commitDocumentMutation(next);
    });
  }

  async undo(): Promise<void> {
    await this.queue.exec(() => {
      const prev = this.history.undo(this.state.document);
      if (!prev) return;
      this.state = {
        ...this.state,
        document: prev,
        canUndo: this.history.canUndo(),
        canRedo: this.history.canRedo(),
        saveStatus: "dirty",
        lastError: null,
      };
      this.emit("axes:document-change", {
        instanceId: this.instanceId,
        document: this.state.document,
        dirty: true,
      });
      this.notifyState();
    });
  }

  async redo(): Promise<void> {
    await this.queue.exec(() => {
      const next = this.history.redo(this.state.document);
      if (!next) return;
      this.state = {
        ...this.state,
        document: next,
        canUndo: this.history.canUndo(),
        canRedo: this.history.canRedo(),
        saveStatus: "dirty",
        lastError: null,
      };
      this.emit("axes:document-change", {
        instanceId: this.instanceId,
        document: this.state.document,
        dirty: true,
      });
      this.notifyState();
    });
  }

  setSaveState(
    saveStatus: AxesSaveStatus,
    extra?: { revision?: number; isPublished?: boolean; error?: string | null; reloadedDoc?: AxesPageDocument }
  ): void {
    this.state = {
      ...this.state,
      saveStatus,
      revision: extra?.revision ?? this.state.revision,
      isPublished: extra?.isPublished ?? this.state.isPublished,
      lastError: extra?.error !== undefined ? extra.error : this.state.lastError,
      document: extra?.reloadedDoc ? cloneDocument(extra.reloadedDoc) : this.state.document,
    };
    if (extra?.reloadedDoc) {
      this.history.clear();
      this.state.canUndo = false;
      this.state.canRedo = false;
    }
    this.emit("axes:save-state", {
      instanceId: this.instanceId,
      status: saveStatus,
      revision: this.state.revision,
      error: this.state.lastError || undefined,
    });
    this.notifyState();
  }

  reportError(error: string): void {
    this.state = { ...this.state, lastError: error };
    this.emit("axes:runtime-error", { instanceId: this.instanceId, error });
    this.notifyState();
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.queue.cancelAll();
    this.history.clear();
    this.listeners.clear();
    this.stateSubscribers.clear();
  }
}
