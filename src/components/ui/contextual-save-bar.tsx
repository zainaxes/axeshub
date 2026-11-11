"use client";

import React from "react";
import { Check, Loader2 } from "lucide-react";

interface ContextualSaveBarProps {
  isDirty: boolean;
  isSaving: boolean;
  message?: string;
  onSave: () => void;
  onDiscard: () => void;
  saveLabel?: string;
  discardLabel?: string;
}

export function ContextualSaveBar({
  isDirty,
  isSaving,
  message = "Unsaved changes",
  onSave,
  onDiscard,
  saveLabel = "Save",
  discardLabel = "Discard",
}: ContextualSaveBarProps) {
  if (!isDirty) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[200] bg-[#161513] text-[#efe9de] border-b border-[rgba(239,233,222,0.12)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#d97706] shrink-0" />
          <span className="text-sm font-medium text-[#efe9de]">{message}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDiscard}
            disabled={isSaving}
            className="h-8 px-3 text-xs font-medium rounded-lg text-[#b0a99d] hover:text-[#efe9de] hover:bg-[#262421] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {discardLabel}
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={isSaving}
            className="h-8 px-3.5 text-xs font-medium rounded-lg bg-[#efe9de] hover:bg-[#e2dbd0] text-[#161513] transition-colors duration-150 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin stroke-[1.5]" />
                <span>Saving</span>
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5 stroke-[1.5]" />
                <span>{saveLabel}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
