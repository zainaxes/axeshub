// Global State Store for Axes Agent Right Sidebar
// Manages open/close state and width so the dashboard layout flexes alongside it with zero overlap.

type AxesAgentSidebarListener = () => void;

class AxesAgentSidebarStore {
  private isOpen = false;
  private width = 400; // default 400px
  private listeners: Set<AxesAgentSidebarListener> = new Set();

  public getIsOpen(): boolean {
    return this.isOpen;
  }

  public getWidth(): number {
    return this.width;
  }

  public setIsOpen(val: boolean) {
    this.isOpen = val;
    this.notify();
  }

  public setWidth(val: number) {
    this.width = Math.max(320, Math.min(680, val));
    this.notify();
  }

  public toggle() {
    this.isOpen = !this.isOpen;
    this.notify();
  }

  public subscribe(listener: AxesAgentSidebarListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    for (const l of this.listeners) {
      try {
        l();
      } catch (e) {
        console.error(e);
      }
    }
  }
}

export const axesAgentSidebarStore = new AxesAgentSidebarStore();
export type AxesAgentSidebarListenerType = AxesAgentSidebarListener;
