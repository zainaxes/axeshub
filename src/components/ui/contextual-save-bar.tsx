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
    <div className="fixed top-0 left-0 right-0 z-[200] bg-[#000000] text-[#e1dde7] border-b border-[rgba(239,233,222,0.12)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#d97706] shrink-0" />
          <span className="text-sm font-medium text-[#e1dde7]">{message}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDiscard}
            disabled={isSaving}
            className="h-8 px-3 text-xs font-medium rounded-lg text-[#3d3745] hover:text-[#e1dde7] hover:bg-[#262421] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {discardLabel}
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={isSaving}
            className="h-8 px-3.5 text-xs font-medium rounded-lg bg-[#bbb4c4] hover:bg-[#e2dbd0] text-[#000000] transition-colors duration-150 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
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
