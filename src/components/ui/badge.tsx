import React from "react";

export type BadgeVariant =
  | "default"
  | "secondary"
  | "success"
  | "warning"
  | "destructive"
  | "outline";

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({
  className = "",
  variant = "default",
  children,
  ...props
}: BadgeProps) {
  const variantStyles: Record<BadgeVariant, string> = {
    default: "bg-[#1a1917] text-[#fdfcf9]",
    secondary: "bg-[#efeee8] text-[#1a1917] border border-[#e4e2da]",
    success: "bg-[#ecfdf3] text-[#166534] border border-[#bbf7d0]",
    warning: "bg-[#fef3c7] text-[#92400e] border border-[#fde68a]",
    destructive: "bg-[#fef2f2] text-[#991b1b] border border-[#fecaca]",
    outline: "border border-[#e4e2da] text-[#5c5952] bg-transparent",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium tabular-nums ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
