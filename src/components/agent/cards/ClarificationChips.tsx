"use client";

import React from "react";

interface ClarificationChipsProps {
  question?: string;
  options: string[];
  onSelect: (option: string) => void;
  disabled?: boolean;
}

export function ClarificationChips({
  question,
  options,
  onSelect,
  disabled = false,
}: ClarificationChipsProps) {
  if (!options || options.length === 0) return null;

  return (
    <div className="mt-2 rounded-md border border-[#E5E5E5] bg-[#FAFAFA] p-3 space-y-2">
      {question && (
        <p className="text-xs font-medium text-[#171717] leading-snug">{question}</p>
      )}
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(opt)}
            className="px-2.5 py-1 rounded border border-[#E5E5E5] bg-white hover:bg-[#171717] hover:text-white hover:border-[#171717] text-xs font-medium text-[#171717] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}
