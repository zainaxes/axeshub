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
            className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-lg shadow-xl text-xs font-medium text-white transition-all transform animate-in slide-in-from-bottom-3 duration-200 ${
              t.type === "error"
                ? "bg-[#d82c0d]"
                : t.type === "info"
                ? "bg-[#2c3e50]"
                : "bg-[#202223]"
            }`}
          >
            <div className="flex items-center gap-2">
              {t.type === "error" && <AlertCircle className="w-4 h-4 text-white" />}
              {t.type === "info" && <Info className="w-4 h-4 text-cyan-300" />}
              {t.type === "success" && <CheckCircle2 className="w-4 h-4 text-[#aee9d1]" />}
              <span>{t.message}</span>
            </div>
            <button
              onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
              className="text-gray-300 hover:text-white transition-colors"
            >
              <X className="w-3.5 h-3.5" />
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
    success: "bg-[#e3f1df] text-[#008060] border-[#aee9d1]",
    attention: "bg-[#fcf1cd] text-[#825d00] border-[#fedc80]",
    critical: "bg-[#fed3d1] text-[#d72c0d] border-[#ffb6b2]",
    info: "bg-[#e0f5f5] text-[#007a8c] border-[#bbf0f4]",
    neutral: "bg-[#f1f2f3] text-[#454f5b] border-[#d2d5d8]",
  };

  const sizes = {
    small: "px-1.5 py-0.5 text-[10px] font-semibold tracking-wide",
    medium: "px-2.5 py-1 text-xs font-semibold tracking-normal",
  };

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full border transition-colors ${styles[status]} ${sizes[size]}`}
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
        className="absolute inset-0 bg-black/40 backdrop-blur-xs transition-opacity duration-300"
        onClick={onClose}
      />
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white border-l border-[#e1e3e5] shadow-2xl flex flex-col justify-between transform transition-transform duration-300 ease-in-out">
          {/* Header */}
          <div className="px-5 py-4 border-b border-[#e1e3e5] flex items-center justify-between bg-[#fafbfc]">
            <div>
              <h3 className="text-sm font-semibold text-[#202223]">{title}</h3>
            </div>
            <button
              onClick={onClose}
              className="p-1 rounded-md text-[#6d7175] hover:text-[#202223] hover:bg-[#edeeef] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 overflow-y-auto flex-1 space-y-4 text-sm text-[#202223]">
            {children}
          </div>

          {/* Footer Actions */}
          {footerActions && (
            <div className="px-5 py-3.5 border-t border-[#e1e3e5] bg-[#fafbfc] flex items-center justify-end gap-2">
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
    <div className="sticky top-0 z-30 mb-4 flex items-center justify-between px-4 py-2.5 bg-[#202223] text-white rounded-lg shadow-md animate-in fade-in duration-150">
      <div className="flex items-center gap-3">
        <span className="text-xs font-semibold bg-white/20 px-2 py-0.5 rounded-full">
          {selectedCount} selected
        </span>
        <button
          onClick={onClear}
          className="text-xs text-[#b8b8b8] hover:text-white underline underline-offset-2"
        >
          Deselect all
        </button>
      </div>
      <div className="flex items-center gap-2">
        {actions.map((act, idx) => (
          <button
            key={idx}
            onClick={act.onClick}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors ${
              act.destructive
                ? "bg-[#d82c0d] hover:bg-[#b02409] text-white"
                : "bg-white/10 hover:bg-white/20 text-white"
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
    <div className="w-full bg-white border border-[#e1e3e5] rounded-xl overflow-hidden shadow-xs animate-pulse">
      <div className="h-11 bg-[#f7f8f9] border-b border-[#e1e3e5] flex items-center px-4 gap-4">
        <div className="h-4 w-4 bg-[#e4e5e7] rounded" />
        <div className="h-4 w-1/4 bg-[#e4e5e7] rounded" />
        <div className="h-4 w-1/6 bg-[#e4e5e7] rounded" />
        <div className="h-4 w-1/6 bg-[#e4e5e7] rounded" />
        <div className="h-4 w-1/12 ml-auto bg-[#e4e5e7] rounded" />
      </div>
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="h-14 border-b border-[#f1f2f3] flex items-center px-4 gap-4"
        >
          <div className="h-4 w-4 bg-[#f1f2f3] rounded" />
          <div className="h-10 w-10 bg-[#f1f2f3] rounded-md" />
          <div className="space-y-1.5 flex-1">
            <div className="h-3.5 w-1/3 bg-[#f1f2f3] rounded" />
            <div className="h-2.5 w-1/5 bg-[#f6f6f7] rounded" />
          </div>
          <div className="h-4 w-16 bg-[#f1f2f3] rounded-full" />
          <div className="h-4 w-12 bg-[#f1f2f3] rounded" />
        </div>
      ))}
    </div>
  );
}
