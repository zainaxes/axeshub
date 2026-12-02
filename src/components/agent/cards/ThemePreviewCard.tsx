"use client";

import React, { useState } from "react";
import { Monitor, Smartphone, Maximize2 } from "lucide-react";
import type { CanvasArtifact } from "../client-types";

interface ThemePreviewCardProps {
  title: string;
  filePath?: string;
  html?: string;
  previewUrl?: string;
  onExpandCanvas?: (artifact: CanvasArtifact) => void;
}

export function ThemePreviewCard({
  title,
  filePath,
  html,
  previewUrl,
  onExpandCanvas,
}: ThemePreviewCardProps) {
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");

  const srcDoc =
    html ||
    `<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:24px;color:#171717;background:#fff"><div style="border:1px solid #e5e5e5;border-radius:6px;padding:16px"><div style="font-size:12px;color:#737373;margin-bottom:6px">${
      filePath || "theme/preview"
    }</div><div style="font-size:15px;font-weight:600">${title}</div></div></body></html>`;

  return (
    <div className="mt-2 rounded-md border border-[#E5E5E5] bg-white text-[#171717] overflow-hidden">
      <div className="px-3 py-2 bg-[#FAFAFA] border-b border-[#E5E5E5] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold truncate">{title}</div>
          {filePath && (
            <div className="text-[10px] font-mono text-[#737373] truncate">{filePath}</div>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <div className="flex items-center rounded border border-[#E5E5E5] bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewport("desktop")}
              aria-label="Desktop preview"
              className={`p-1 rounded-xs cursor-pointer ${
                viewport === "desktop" ? "bg-[#171717] text-white" : "text-[#737373] hover:text-black"
              }`}
            >
              <Monitor className="w-3 h-3 stroke-[1.5]" />
            </button>
            <button
              type="button"
              onClick={() => setViewport("mobile")}
              aria-label="Mobile preview"
              className={`p-1 rounded-xs cursor-pointer ${
                viewport === "mobile" ? "bg-[#171717] text-white" : "text-[#737373] hover:text-black"
              }`}
            >
              <Smartphone className="w-3 h-3 stroke-[1.5]" />
            </button>
          </div>

          {onExpandCanvas && (
            <button
              type="button"
              onClick={() =>
                onExpandCanvas({
                  id: `canvas-theme-${filePath || title}`,
                  kind: "theme_preview",
                  title,
                  payload: { filePath, html: srcDoc, previewUrl },
                })
              }
              className="h-6 px-2 rounded border border-[#E5E5E5] bg-white hover:bg-[#F5F5F5] text-[11px] font-medium text-[#525252] flex items-center gap-1 cursor-pointer"
            >
              <Maximize2 className="w-3 h-3 stroke-[1.5]" />
              <span className="hidden sm:inline">Canvas</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-3 bg-[#F5F5F5] flex justify-center">
        <div
          className={`bg-white border border-[#E5E5E5] rounded overflow-hidden transition-all ${
            viewport === "mobile" ? "w-[360px] max-w-full" : "w-full"
          }`}
        >
          <iframe
            title={title}
            sandbox="allow-same-origin"
            src={previewUrl || undefined}
            srcDoc={previewUrl ? undefined : srcDoc}
            className="w-full h-56 border-0 bg-white"
          />
        </div>
      </div>
    </div>
  );
}
