/**
 * ZEDOT VISUAL CUSTOMIZER BI-DIRECTIONAL POSTMESSAGE PROTOCOL
 * 
 * Defines strict packet types, handshakes, and event envelopes
 * between the Admin Visual Customizer Sidebar and the Storefront Iframe Preview.
 */

export type CustomizerEventType =
  | "zedot:handshake:init"
  | "zedot:handshake:ack"
  | "zedot:section:select"
  | "zedot:section:update"
  | "zedot:section:reorder"
  | "zedot:section:add"
  | "zedot:section:remove"
  | "zedot:block:select"
  | "zedot:block:update"
  | "zedot:block:reorder"
  | "zedot:settings:update"
  | "zedot:preview:navigate"
  | "zedot:preview:ready";

export interface CustomizerPacket<T = any> {
  protocol: "ZEDOT_CUSTOMIZER_V1";
  event: CustomizerEventType;
  timestamp: number;
  sectionId?: string;
  blockId?: string;
  payload: T;
}

export interface SectionUpdatePayload {
  settings: Record<string, any>;
  blocks?: any[];
}

export interface SectionReorderPayload {
  order: string[];
}

export interface GlobalSettingsUpdatePayload {
  settings: Record<string, any>;
}

export class CustomizerEventBus {
  private static PROTOCOL_ID = "ZEDOT_CUSTOMIZER_V1" as const;

  /**
   * Dispatches a typed packet to the target window (iframe or parent)
   */
  static emit<T>(targetWindow: Window, event: CustomizerEventType, payload: T, sectionId?: string, blockId?: string) {
    if (!targetWindow) return;

    const packet: CustomizerPacket<T> = {
      protocol: this.PROTOCOL_ID,
      event,
      timestamp: Date.now(),
      sectionId,
      blockId,
      payload,
    };

    targetWindow.postMessage(packet, "*");
  }

  /**
   * Validates if an incoming MessageEvent matches the Zedot Customizer protocol
   */
  static isCustomizerPacket(event: MessageEvent): event is MessageEvent<CustomizerPacket> {
    return Boolean(
      event.data &&
      typeof event.data === "object" &&
      event.data.protocol === this.PROTOCOL_ID &&
      typeof event.data.event === "string"
    );
  }
}
