import type { AxesEditorEventMap, AxesEditorEventName } from "../types/editor";

export function dispatchHostEditorEvent<K extends AxesEditorEventName>(
  hostElement: HTMLElement | null,
  eventName: K,
  detail: AxesEditorEventMap[K]
): void {
  if (!hostElement) return;
  const event = new CustomEvent(eventName, {
    detail,
    bubbles: false,
    composed: false,
  });
  hostElement.dispatchEvent(event);
}
