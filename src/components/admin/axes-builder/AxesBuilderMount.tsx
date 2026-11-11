"use client";

import React, { useEffect, useRef, useState } from "react";
import "@/lib/axes-builder/styles/axes-builder.css";
import { AxesBuilderLoading } from "./AxesBuilderLoading";

interface AxesBuilderMountProps {
  initialSlug?: string;
  initialPageId?: string;
  onReady?: (info: { instanceId: string; pageId: string }) => void;
  onDirtyChange?: (dirty: boolean) => void;
}

export function AxesBuilderMount({
  initialSlug = "home",
  initialPageId,
  onReady,
  onDirtyChange,
}: AxesBuilderMountProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mountAttempt, setMountAttempt] = useState(0);

  useEffect(() => {
    const hostEl = mountRef.current;
    if (!hostEl) return;

    let cancelled = false;
    let handle: { unmount: () => void } | null = null;

    const handleReadyEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ instanceId: string; pageId: string }>).detail;
      onReady?.(detail);
    };

    const handleDocChangeEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ dirty: boolean }>).detail;
      onDirtyChange?.(Boolean(detail?.dirty));
    };

    const handleSaveStateEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ status: string }>).detail;
      if (detail?.status === "saved") {
        onDirtyChange?.(false);
      }
    };

    hostEl.addEventListener("axes:ready", handleReadyEvent);
    hostEl.addEventListener("axes:document-change", handleDocChangeEvent);
    hostEl.addEventListener("axes:save-state", handleSaveStateEvent);

    async function start() {
      try {
        setStatus("loading");
        setErrorMessage(null);

        const [{ bootstrapAxesClient }, { HostAxesPlatformAdapter }] = await Promise.all([
          import("@/lib/axes-builder/runtime/bootstrap-client"),
          import("@/lib/axes-builder/adapters/supabase-page-adapter"),
        ]);

        if (cancelled || !mountRef.current) return;

        const adapter = new HostAxesPlatformAdapter();
        handle = await bootstrapAxesClient({
          hostElement: mountRef.current,
          adapter,
          initialSlug,
          initialPageId,
          isCancelled: () => cancelled,
        });

        if (!cancelled) {
          setStatus("ready");
        }
      } catch (err) {
        if (!cancelled) {
          setStatus("error");
          setErrorMessage(err instanceof Error ? err.message : "Failed to initialize Axes Builder.");
        }
      }
    }

    void start();

    return () => {
      cancelled = true;
      hostEl.removeEventListener("axes:ready", handleReadyEvent);
      hostEl.removeEventListener("axes:document-change", handleDocChangeEvent);
      hostEl.removeEventListener("axes:save-state", handleSaveStateEvent);
      if (handle) {
        handle.unmount();
        handle = null;
      }
    };
  }, [initialSlug, initialPageId, mountAttempt, onReady, onDirtyChange]);

  return (
    <div className="relative w-full h-full min-h-[760px]">
      {status === "loading" && (
        <div className="absolute inset-0 z-10">
          <AxesBuilderLoading />
        </div>
      )}

      {status === "error" && (
        <div
          className="rounded-xl border border-[#b98390] bg-[#dfc5cc] p-6 text-red-900 space-y-3"
          role="alert"
        >
          <h3 className="text-sm font-bold">Unable to load Axes Builder</h3>
          <p className="text-xs">{errorMessage}</p>
          <button
            type="button"
            onClick={() => setMountAttempt((n) => n + 1)}
            className="px-3 py-1.5 rounded-lg bg-[#000000] text-[#e1dde7] text-xs font-semibold hover:bg-neutral-800"
          >
            Retry Initialization
          </button>
        </div>
      )}

      {/* Dedicated OWL DOM Ownership Root — React never reconciles descendants */}
      <div
        ref={mountRef}
        className="axes-builder-runtime-root w-full h-full"
        style={{ display: status === "error" ? "none" : "block" }}
      />
    </div>
  );
}
