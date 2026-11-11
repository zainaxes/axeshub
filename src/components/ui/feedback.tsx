"use client";

import React, { useEffect, useState, useCallback } from "react";
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from "lucide-react";

export type FeedbackVariant = "info" | "success" | "error" | "warning";

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

export interface PromptOptions {
  title?: string;
  message: string;
  defaultValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  cancelLabel?: string;
}

interface ToastItem {
  id: string;
  variant: FeedbackVariant;
  title?: string;
  message: string;
}

interface PendingConfirm extends ConfirmOptions {
  resolve: (value: boolean) => void;
}

interface PendingPrompt extends PromptOptions {
  resolve: (value: string | null) => void;
}

type FeedbackHandlers = {
  toast: (toast: Omit<ToastItem, "id">) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  prompt: (options: PromptOptions) => Promise<string | null>;
};

let activeHandlers: FeedbackHandlers | null = null;

export function showFeedback(
  message: string,
  variant: FeedbackVariant = "info",
  title?: string
): void {
  if (activeHandlers) {
    activeHandlers.toast({ message, variant, title });
  }
}

export function confirmDialog(input: string | ConfirmOptions): Promise<boolean> {
  const options: ConfirmOptions =
    typeof input === "string" ? { message: input } : input;
  if (activeHandlers) {
    return activeHandlers.confirm(options);
  }
  return Promise.resolve(false);
}

export function promptDialog(options: PromptOptions): Promise<string | null> {
  if (activeHandlers) {
    return activeHandlers.prompt(options);
  }
  return Promise.resolve(null);
}

export function FeedbackHost() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<PendingConfirm | null>(null);
  const [promptState, setPromptState] = useState<PendingPrompt | null>(null);
  const [promptValue, setPromptValue] = useState("");

  const addToast = useCallback((item: Omit<ToastItem, "id">) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { ...item, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  useEffect(() => {
    activeHandlers = {
      toast: addToast,
      confirm: (options) =>
        new Promise<boolean>((resolve) => {
          setConfirmState({ ...options, resolve });
        }),
      prompt: (options) =>
        new Promise<string | null>((resolve) => {
          setPromptValue(options.defaultValue ?? "");
          setPromptState({ ...options, resolve });
        }),
    };
    return () => {
      activeHandlers = null;
    };
  }, [addToast]);

  useEffect(() => {
    if (!confirmState && !promptState) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (confirmState) {
          confirmState.resolve(false);
          setConfirmState(null);
        }
        if (promptState) {
          promptState.resolve(null);
          setPromptState(null);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmState, promptState]);

  const iconFor = (variant: FeedbackVariant) => {
    if (variant === "success") return <CheckCircle2 className="w-4 h-4 text-[#005454] shrink-0" />;
    if (variant === "error") return <AlertCircle className="w-4 h-4 text-[#991b1b] shrink-0" />;
    if (variant === "warning") return <AlertTriangle className="w-4 h-4 text-[#92400e] shrink-0" />;
    return <Info className="w-4 h-4 text-[#000000] shrink-0" />;
  };

  return (
    <>
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              role={t.variant === "error" ? "alert" : "status"}
              className={`pointer-events-auto rounded-xl border p-3.5 shadow-lg flex items-start gap-2.5 text-xs ${
                t.variant === "error"
                  ? "bg-[#dfc5cc] border-[#b98390] text-[#7f1d1d]"
                  : t.variant === "success"
                    ? "bg-[#c6d4d2] border-[#8fb3b0] text-[#005454]"
                    : t.variant === "warning"
                      ? "bg-[#d9cfa8] border-[#b5a36b] text-[#5c3a04]"
                      : "bg-[#d6d1dc] border-[#968da3] text-[#000000]"
              }`}
            >
              {iconFor(t.variant)}
              <div className="flex-1 min-w-0">
                {t.title && <div className="font-semibold mb-0.5">{t.title}</div>}
                <div className="leading-relaxed break-words">{t.message}</div>
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
                className="p-0.5 rounded hover:bg-black/10 text-current"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {confirmState && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="axeshub-confirm-title"
          className="fixed inset-0 z-[9998] bg-[#000000]/60 flex items-center justify-center p-4"
          onClick={() => {
            confirmState.resolve(false);
            setConfirmState(null);
          }}
        >
          <div
            className="bg-[#d6d1dc] border border-[#968da3] rounded-xl max-w-md w-full p-5 shadow-2xl space-y-4 text-[#000000]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h3 id="axeshub-confirm-title" className="text-sm font-semibold text-[#000000]">
                {confirmState.title || "Confirm action"}
              </h3>
              <p className="text-xs text-[#1f1c24] leading-relaxed">{confirmState.message}</p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#a59cb0]">
              <button
                type="button"
                onClick={() => {
                  confirmState.resolve(false);
                  setConfirmState(null);
                }}
                className="h-8 px-3 rounded-lg border border-[#968da3] bg-[#bbb4c4] text-[#000000] text-xs font-medium hover:bg-[#ada4b8] transition-colors"
              >
                {confirmState.cancelLabel || "Cancel"}
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => {
                  confirmState.resolve(true);
                  setConfirmState(null);
                }}
                className={`h-8 px-4 rounded-lg text-xs font-medium text-[#e1dde7] transition-colors ${
                  confirmState.destructive
                    ? "bg-[#991b1b] hover:bg-[#7f1d1d]"
                    : "bg-[#000000] hover:bg-[#1d1a22]"
                }`}
              >
                {confirmState.confirmLabel || "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}

      {promptState && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="axeshub-prompt-title"
          className="fixed inset-0 z-[9998] bg-[#000000]/60 flex items-center justify-center p-4"
          onClick={() => {
            promptState.resolve(null);
            setPromptState(null);
          }}
        >
          <form
            className="bg-[#d6d1dc] border border-[#968da3] rounded-xl max-w-md w-full p-5 shadow-2xl space-y-4 text-[#000000]"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              promptState.resolve(promptValue);
              setPromptState(null);
            }}
          >
            <div className="space-y-1.5">
              <h3 id="axeshub-prompt-title" className="text-sm font-semibold text-[#000000]">
                {promptState.title || "Enter details"}
              </h3>
              <p className="text-xs text-[#1f1c24] leading-relaxed">{promptState.message}</p>
            </div>
            <input
              type="text"
              autoFocus
              value={promptValue}
              onChange={(e) => setPromptValue(e.target.value)}
              placeholder={promptState.placeholder || ""}
              className="w-full h-9 px-3 rounded-lg border border-[#968da3] bg-[#e1dde7] text-xs text-[#000000] placeholder:text-[#3d3745] focus:outline-none focus:border-[#000000]"
            />
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#a59cb0]">
              <button
                type="button"
                onClick={() => {
                  promptState.resolve(null);
                  setPromptState(null);
                }}
                className="h-8 px-3 rounded-lg border border-[#968da3] bg-[#bbb4c4] text-[#000000] text-xs font-medium hover:bg-[#ada4b8] transition-colors"
              >
                {promptState.cancelLabel || "Cancel"}
              </button>
              <button
                type="submit"
                className="h-8 px-4 rounded-lg bg-[#000000] hover:bg-[#1d1a22] text-[#e1dde7] text-xs font-medium transition-colors"
              >
                {promptState.confirmLabel || "Submit"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
