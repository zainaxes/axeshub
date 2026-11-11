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
    default: "bg-[#000000] text-[#e1dde7]",
    secondary: "bg-[#bbb4c4] text-[#000000] border border-[#a59cb0]",
    success: "bg-[#c6d4d2] text-[#005454] border border-[#8fb3b0]",
    warning: "bg-[#fef3c7] text-[#92400e] border border-[#fde68a]",
    destructive: "bg-[#fef2f2] text-[#991b1b] border border-[#fecaca]",
    outline: "border border-[#a59cb0] text-[#1f1c24] bg-transparent",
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
