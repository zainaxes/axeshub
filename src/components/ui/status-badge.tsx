import React from "react";

export type StatusTone = "success" | "warning" | "neutral" | "critical";

interface StatusBadgeProps {
  children: React.ReactNode;
  tone?: StatusTone;
  className?: string;
}

export function StatusBadge({
  children,
  tone = "neutral",
  className = "",
}: StatusBadgeProps) {
  const toneClasses: Record<StatusTone, string> = {
    success: "border border-black text-black bg-white",
    warning: "border border-[#E5E5E5] text-black bg-[#F5F5F5]",
    neutral: "border border-[#E5E5E5] text-[#737373] bg-white",
    critical: "border border-black bg-black text-white",
  };

  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 text-[11px] font-mono leading-none whitespace-nowrap ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
