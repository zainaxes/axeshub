/**
 * Standalone Axes Plugin Lifecycle & Cleanup Base
 * Adapted from Odoo html_editor/static/src/plugin.js (commit 40e9be2b5ab8828bdab450fb6c8c40f2104a36a6, LGPL-3.0).
 * Tracks all DOM listeners, timers, and observers so unmount guarantees zero leaks.
 */
export abstract class AxesEditorPlugin {
  abstract readonly id: string;
  private cleanups: Array<() => void> = [];
  protected destroyed = false;

  setup(): void {}

  protected addDomListener(
    target: EventTarget,
    eventName: string,
    handler: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions
  ): void {
    target.addEventListener(eventName, handler, options);
    this.cleanups.push(() => target.removeEventListener(eventName, handler, options));
  }

  protected addCleanup(fn: () => void): void {
    this.cleanups.push(fn);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const cleanup of this.cleanups) {
      try {
        cleanup();
      } catch {
        // Ensure every remaining cleanup executes even if one throws
      }
    }
    this.cleanups = [];
  }
}
