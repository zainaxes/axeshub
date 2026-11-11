"use client";

import React, { createContext, useContext, useState, ReactNode } from "react";
import { 
  CheckCircle2, 
  AlertCircle, 
  Info, 
  X, 
  ChevronRight, 
  Check, 
  Trash2, 
  Copy, 
  ArrowUpRight 
} from "lucide-react";

// --- POLARIS TOAST SYSTEM ---
export interface ToastMessage {
  id: string;
  message: string;
  type?: "success" | "error" | "info";
  duration?: number;
}

interface ToastContextType {
  toast: (msg: string, type?: "success" | "error" | "info") => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toast = (message: string, type: "success" | "error" | "info" = "success") => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  };

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-lg border text-xs font-medium transition-opacity duration-200 ${
              t.type === "error"
                ? "bg-[#7f1d1d] text-[#e1dde7] border-[#7f1d1d]"
                : "bg-[#000000] text-[#e1dde7] border-[#000000]"
            }`}
          >
            <div className="flex items-center gap-2">
              {t.type === "error" && <AlertCircle className="w-4 h-4 text-[#e1dde7]" strokeWidth={1.5} />}
              {t.type === "info" && <Info className="w-4 h-4 text-[#c8c2cf]" strokeWidth={1.5} />}
              {t.type === "success" && <CheckCircle2 className="w-4 h-4 text-[#87a987]" strokeWidth={1.5} />}
              <span>{t.message}</span>
            </div>
            <button
              onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
              aria-label="Dismiss toast"
              className="text-[#c8c2cf] hover:text-[#e1dde7] transition-colors"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      toast: (msg: string) => console.log("[Toast fallback]:", msg),
    };
  }
  return ctx;
}

// --- POLARIS STATUS BADGE ---
export interface PolarisBadgeProps {
  status?: "success" | "attention" | "critical" | "info" | "neutral";
  children: ReactNode;
  size?: "small" | "medium";
}

export function PolarisBadge({
  status = "neutral",
  children,
  size = "medium",
}: PolarisBadgeProps) {
  const styles = {
    success: "bg-[#c1d3c1] text-[#1e3f20] border-[#87a987]",
    attention: "bg-[#c1d3c1] text-[#1e3f20] border-[#87a987]",
    critical: "bg-[#dfc5cc] text-[#7f1d1d] border-[#b98390]",
    info: "bg-[#bbb4c4] text-[#000000] border-[#968da3]",
    neutral: "bg-[#bbb4c4] text-[#1f1c24] border-[#a59cb0]",
  };

  const sizes = {
    small: "px-2 py-0.5 text-[11px] font-medium",
    medium: "px-2.5 py-0.5 text-xs font-medium",
  };

  return (
    <span
      className={`inline-flex items-center justify-center rounded-md border tabular-nums transition-colors ${styles[status]} ${sizes[size]}`}
    >
      {children}
    </span>
  );
}

// --- POLARIS SLIDE-OUT DRAWER ---
export interface PolarisDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footerActions?: ReactNode;
}

export function PolarisDrawer({
  isOpen,
  onClose,
  title,
  children,
  footerActions,
}: PolarisDrawerProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-[#000000]/50 transition-opacity duration-200"
        onClick={onClose}
      />
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-[#d6d1dc] border-l border-[#a59cb0] shadow-2xl flex flex-col justify-between">
          {/* Header */}
          <div className="px-5 py-4 border-b border-[#a59cb0] flex items-center justify-between bg-[#c8c2cf]">
            <div>
              <h3 className="text-sm font-semibold text-[#000000]">{title}</h3>
            </div>
            <button
              onClick={onClose}
              aria-label="Close drawer"
              className="p-1 rounded-md text-[#1f1c24] hover:text-[#000000] hover:bg-[#bbb4c4] transition-colors"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 overflow-y-auto flex-1 space-y-4 text-sm text-[#000000]">
            {children}
          </div>

          {/* Footer Actions */}
          {footerActions && (
            <div className="px-5 py-3.5 border-t border-[#a59cb0] bg-[#c8c2cf] flex items-center justify-end gap-2">
              {footerActions}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// --- POLARIS CONTEXTUAL ACTION BAR ---
export interface ContextualActionBarProps {
  selectedCount: number;
  onClear: () => void;
  actions: Array<{
    label: string;
    icon?: ReactNode;
    onClick: () => void;
    destructive?: boolean;
  }>;
}

export function ContextualActionBar({
  selectedCount,
  onClear,
  actions,
}: ContextualActionBarProps) {
  if (selectedCount <= 0) return null;

  return (
    <div className="sticky top-0 z-30 mb-4 flex items-center justify-between px-4 py-2.5 bg-[#000000] text-[#e1dde7] border border-[#262421] rounded-lg">
      <div className="flex items-center gap-3">
        <span className="text-xs font-medium bg-[#262421] border border-[#3a3630] px-2 py-0.5 rounded-md tabular-nums">
          {selectedCount} selected
        </span>
        <button
          onClick={onClear}
          className="text-xs text-[#3d3745] hover:text-[#e1dde7] underline underline-offset-2 transition-colors"
        >
          Deselect all
        </button>
      </div>
      <div className="flex items-center gap-2">
        {actions.map((act, idx) => (
          <button
            key={idx}
            onClick={act.onClick}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              act.destructive
                ? "bg-[#7f1d1d] hover:bg-[#641515] text-[#e1dde7]"
                : "bg-[#000000] text-[#e1dde7] border-[#000000]"
            }`}
          >
            {act.icon}
            <span>{act.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// --- POLARIS SKELETON LOADERS ---
export function PolarisSkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="w-full bg-[#d6d1dc] border border-[#a59cb0] rounded-xl overflow-hidden">
      <div className="h-11 bg-[#c8c2cf] border-b border-[#a59cb0] flex items-center px-4 gap-4">
        <div className="h-4 w-4 bg-[#ada4b8] rounded" />
        <div className="h-4 w-1/4 bg-[#ada4b8] rounded" />
        <div className="h-4 w-1/6 bg-[#ada4b8] rounded" />
        <div className="h-4 w-1/6 bg-[#ada4b8] rounded" />
        <div className="h-4 w-1/12 ml-auto bg-[#ada4b8] rounded" />
      </div>
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="h-14 border-b border-[#a59cb0] flex items-center px-4 gap-4"
        >
        <div className="h-4 w-4 bg-[#ada4b8] rounded" />
          <div className="h-10 w-10 bg-[#bbb4c4] rounded-md" />
          <div className="space-y-1.5 flex-1">
            <div className="h-3.5 w-1/3 bg-[#bbb4c4] rounded" />
            <div className="h-2.5 w-1/5 bg-[#c8c2cf] rounded" />
          </div>
          <div className="h-4 w-16 bg-[#bbb4c4] rounded-md" />
          <div className="h-4 w-12 bg-[#bbb4c4] rounded" />
        </div>
      ))}
    </div>
  );
}
