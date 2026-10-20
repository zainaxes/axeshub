'use client';

import React from 'react';
import { CloseIcon } from '../icons/PolarisIcons';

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
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-bottom-5 duration-200">
      <div className="flex items-center gap-4 bg-[#202223] text-white px-5 py-3 rounded-lg shadow-2xl border border-white/10">
        <div className="flex items-center gap-2 pr-3 border-r border-white/20">
          <button
            onClick={onClearSelection}
            className="p-1 hover:bg-white/10 rounded transition text-white/80 hover:text-white"
            title="Deselect all"
          >
            <CloseIcon size={16} />
          </button>
          <span className="text-sm font-semibold tracking-wide">
            {selectedCount} selected {totalCount ? `of ${totalCount}` : ''}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {actions.map((act, index) => (
            <button
              key={index}
              onClick={act.onAction}
              className={`px-3 py-1.5 text-xs font-medium rounded transition ${
                act.destructive
                  ? 'bg-[#d82c0d] hover:bg-[#bc2200] text-white'
                  : 'bg-white/10 hover:bg-white/20 text-white'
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
