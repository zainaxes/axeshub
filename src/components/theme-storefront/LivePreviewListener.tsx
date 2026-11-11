"use client";

import React, { useEffect } from "react";
import { CustomizerEventBus, CustomizerPacket } from "@/lib/theme-engine/customizer-protocol";

interface LivePreviewListenerProps {
  onSectionUpdate?: (sectionId: string, newSettings: Record<string, any>) => void;
  onSectionReorder?: (newOrder: string[]) => void;
  onSettingsUpdate?: (newGlobalSettings: Record<string, any>) => void;
}

/**
 * STOREFRONT PREVIEW LIVE HYDRATOR
 * 
 * Injected into the storefront preview iframe.
 * Listens for typed Customizer packets and executes surgical, zero-reload
 * atomic React state re-renders upon sidebar slider or toggle changes.
 */
export function LivePreviewListener({
  onSectionUpdate,
  onSectionReorder,
  onSettingsUpdate,
}: LivePreviewListenerProps) {
  useEffect(() => {
    // Notify parent admin customizer that storefront preview iframe is ready
    if (window.parent && window.parent !== window) {
      CustomizerEventBus.emit(window.parent, "zedot:preview:ready", {
        url: window.location.href,
        pathname: window.location.pathname,
      });
    }

    const handleMessage = (event: MessageEvent) => {
      if (!CustomizerEventBus.isCustomizerPacket(event)) return;

      const packet = event.data;

      switch (packet.event) {
        case "zedot:section:update": {
          if (packet.sectionId && onSectionUpdate) {
            onSectionUpdate(packet.sectionId, packet.payload?.settings || {});
          }
          break;
        }

        case "zedot:section:reorder": {
          if (Array.isArray(packet.payload?.order) && onSectionReorder) {
            onSectionReorder(packet.payload.order);
          }
          break;
        }

        case "zedot:settings:update": {
          if (packet.payload?.settings) {
            // Surgically update CSS variables in the active DOM root
            const settings = packet.payload.settings;
            const root = document.documentElement;

            if (settings.primary) root.style.setProperty("--zedot-color-primary", settings.primary);
            if (settings.accent) root.style.setProperty("--zedot-color-accent", settings.accent);
            if (settings.background) root.style.setProperty("--zedot-color-background", settings.background);
            if (settings.text) root.style.setProperty("--zedot-color-text", settings.text);
            if (settings.max_content_width) root.style.setProperty("--zedot-max-width", `${settings.max_content_width}px`);

            if (onSettingsUpdate) {
              onSettingsUpdate(settings);
            }
          }
          break;
        }

        case "zedot:section:select": {
          if (packet.sectionId) {
            // Find target section DOM node and smoothly scroll into view
            const elem = document.querySelector(`[data-zedot-section-id="${packet.sectionId}"]`);
            if (elem) {
              elem.scrollIntoView({ behavior: "smooth", block: "center" });
              elem.classList.add("ring-2", "ring-[#458fff]", "ring-offset-2");
              setTimeout(() => {
                elem.classList.remove("ring-2", "ring-[#458fff]", "ring-offset-2");
              }, 2000);
            }
          }
          break;
        }

        default:
          break;
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [onSectionUpdate, onSectionReorder, onSettingsUpdate]);

  return null;
}
