"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, RotateCcw, Loader2, AlertTriangle } from "lucide-react";

interface ActionResultCardProps {
  title: string;
  detail?: string;
  status?: string;
  deepLink?: string;
  undoSnapshotId?: string;
  initialRolledBack?: boolean;
  onUndo?: (auditId: string) => Promise<{ success: boolean; summary: string }>;
}

export function ActionResultCard({
  title,
  detail,
  status = "success",
  deepLink,
  undoSnapshotId,
  initialRolledBack = false,
  onUndo,
}: ActionResultCardProps) {
  const [undoLoading, setUndoLoading] = useState(false);
  const [rolledBack, setRolledBack] = useState(initialRolledBack);
  const [undoError, setUndoError] = useState<string | null>(null);
  const [undoSummary, setUndoSummary] = useState<string | null>(null);

  const handleUndo = async () => {
    if (!undoSnapshotId || !onUndo || rolledBack || undoLoading) return;
    setUndoLoading(true);
    setUndoError(null);
    try {
      const res = await onUndo(undoSnapshotId);
      if (res.success) {
        setRolledBack(true);
        setUndoSummary(res.summary);
      } else {
        setUndoError(res.summary || "Rollback failed.");
      }
    } catch (err) {
      setUndoError(err instanceof Error ? err.message : "Rollback failed.");
    } finally {
      setUndoLoading(false);
    }
  };

  const isErr = status === "error";

  return (
    <div className="mt-2 rounded-md border border-[#E5E5E5] bg-white p-3 text-[#171717]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2 min-w-0">
          {isErr ? (
            <AlertTriangle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5 stroke-[1.5]" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5 stroke-[1.5]" />
          )}
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#171717] truncate">
              {rolledBack ? `${title} (Rolled Back)` : title}
            </div>
            {(undoSummary || detail) && (
              <p className="text-xs text-[#737373] mt-0.5 break-words">
                {undoSummary || detail}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {undoSnapshotId && onUndo && (
            <button
              type="button"
              onClick={handleUndo}
              disabled={rolledBack || undoLoading}
              className="h-7 px-2 rounded border border-[#E5E5E5] bg-[#FAFAFA] hover:bg-[#F5F5F5] text-[11px] font-medium text-[#171717] flex items-center gap-1 disabled:opacity-50 cursor-pointer transition-colors"
            >
              {undoLoading ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <RotateCcw className="w-3 h-3 stroke-[1.5]" />
              )}
              <span>{rolledBack ? "Restored" : "Undo"}</span>
            </button>
          )}

          {deepLink && (
            <Link
              href={deepLink}
              className="h-7 px-2 rounded border border-[#E5E5E5] bg-white hover:bg-[#F5F5F5] text-[11px] font-medium text-[#171717] flex items-center gap-1 transition-colors"
            >
              <span>Open</span>
              <ArrowUpRight className="w-3 h-3 stroke-[1.5]" />
            </Link>
          )}
        </div>
      </div>

      {undoError && (
        <p className="mt-2 text-[11px] text-[#EF4444] font-medium">{undoError}</p>
      )}
    </div>
  );
}
