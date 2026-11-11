'use client';

import React from 'react';
import { X } from 'lucide-react';

export interface BulkActionItem {
  content: string;
  onAction: () => void;
  destructive?: boolean;
}

interface BulkActionBarProps {
  selectedCount: number;
  totalCount?: number;
  onClearSelection: () => void;
  actions: BulkActionItem[];
}

export const BulkActionBar: React.FC<BulkActionBarProps> = ({
  selectedCount,
  totalCount,
  onClearSelection,
  actions,
}) => {
  if (selectedCount <= 0) return null;

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
      <div className="flex items-center gap-4 bg-[#1e3f20] text-[#e1dde7] px-4 h-12 rounded-xl shadow-[0_8px_24px_rgba(0,0,0,0.22)] border border-[rgba(239,233,222,0.14)]">
        <div className="flex items-center gap-2 pr-3 border-r border-[rgba(239,233,222,0.14)]">
          <button
            onClick={onClearSelection}
            className="p-1 hover:bg-[#142c16] rounded-md transition-colors text-[#3d3745] hover:text-[#e1dde7] cursor-pointer"
            title="Deselect all"
            aria-label="Deselect all"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
          <span className="text-xs font-medium tabular-nums">
            {selectedCount} selected{totalCount ? ` of ${totalCount}` : ''}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {actions.map((act, index) => (
            <button
              key={index}
              onClick={act.onAction}
              className={`h-8 px-3 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                act.destructive
                  ? 'bg-[#b91c1c] hover:bg-[#641515] text-[#e1dde7]'
                  : 'bg-[#1e3f20] hover:bg-[#142c16] text-[#e1dde7] border border-[rgba(239,233,222,0.12)]'
              }`}
            >
              {act.content}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
