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
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 select-none">
      <div className="flex items-center gap-4 bg-black text-white px-4 h-11 border border-[#333333] shadow-2xl">
        <div className="flex items-center gap-2 pr-3 border-r border-[#333333]">
          <button
            onClick={onClearSelection}
            className="p-1 hover:bg-[#222222] transition-colors text-[#A3A3A3] hover:text-white cursor-pointer"
            title="Deselect all"
            aria-label="Deselect all"
          >
            <X className="w-3.5 h-3.5 stroke-[1.75]" />
          </button>
          <span className="text-xs font-medium tabular-nums font-mono">
            {selectedCount} selected{totalCount ? ` of ${totalCount}` : ''}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {actions.map((act, index) => (
            <button
              key={index}
              onClick={act.onAction}
              className={`h-7.5 px-3 text-xs font-medium transition-colors cursor-pointer ${
                act.destructive
                  ? 'bg-neutral-900 border border-[#444444] hover:bg-neutral-800 text-white underline'
                  : 'bg-white text-black hover:bg-neutral-200'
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
