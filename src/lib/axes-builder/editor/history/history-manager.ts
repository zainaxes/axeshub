import type { AxesPageDocument } from "../../types/document";

/**
 * Serialized operation queue modeled on Odoo html_builder's OperationMutex
 * (odoo/odoo@40e9be2b5ab8828bdab450fb6c8c40f2104a36a6, LGPL-3.0).
 * Ensures mutations such as DnD, column resizes, and inline edits never interleave.
 */
export class OperationQueue {
  private chain: Promise<void> = Promise.resolve();
  private cancelled = false;

  exec<T>(fn: () => Promise<T> | T): Promise<T> {
    const run = this.chain.then(async () => {
      if (this.cancelled) {
        throw new Error("OperationQueue cancelled after editor teardown");
      }
      return await fn();
    });
    this.chain = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  cancelAll(): void {
    this.cancelled = true;
  }
}

/**
 * Bounded atomic Undo/Redo history stack for AxesPageDocument snapshots.
 * Cursor movement, hover, and transient selection never push entries.
 */
export class HistoryManager {
  private undoStack: string[] = [];
  private redoStack: string[] = [];
  private readonly maxEntries: number;

  constructor(maxEntries = 40) {
    this.maxEntries = maxEntries;
  }

  push(snapshot: AxesPageDocument): void {
    const serialized = JSON.stringify(snapshot);
    const top = this.undoStack[this.undoStack.length - 1];
    if (top === serialized) return;

    this.undoStack.push(serialized);
    if (this.undoStack.length > this.maxEntries) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  undo(current: AxesPageDocument): AxesPageDocument | null {
    const previous = this.undoStack.pop();
    if (!previous) return null;
    this.redoStack.push(JSON.stringify(current));
    return JSON.parse(previous) as AxesPageDocument;
  }

  redo(current: AxesPageDocument): AxesPageDocument | null {
    const next = this.redoStack.pop();
    if (!next) return null;
    this.undoStack.push(JSON.stringify(current));
    return JSON.parse(next) as AxesPageDocument;
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
  }
}
