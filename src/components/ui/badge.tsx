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
    default: "bg-[#1e3f20] text-[#e1dde7]",
    secondary: "bg-[#bbb4c4] text-[#000000] border border-[#a59cb0]",
    success: "bg-[#c1d3c1] text-[#1e3f20] border border-[#87a987]",
    warning: "bg-[#c1d3c1] text-[#1e3f20] border border-[#87a987]",
    destructive: "bg-[#dfc5cc] text-[#7f1d1d] border border-[#b98390]",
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
