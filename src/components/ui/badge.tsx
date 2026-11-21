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
    default: "bg-black text-white",
    secondary: "bg-white text-[#000000] border border-[#E5E5E5]",
    success: "bg-[#F5F5F5] text-black border border-[#E5E5E5]",
    warning: "bg-[#F5F5F5] text-black border border-[#E5E5E5]",
    destructive: "bg-[#F5F5F5] text-[#7f1d1d] border border-[#E5E5E5]",
    outline: "border border-[#E5E5E5] text-black bg-transparent",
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
