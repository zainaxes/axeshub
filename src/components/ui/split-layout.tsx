import React from "react";

interface SplitLayoutProps {
  children: React.ReactNode;
  sidebar: React.ReactNode;
  className?: string;
  sidebarWidth?: "default" | "wide";
}

export function SplitLayout({
  children,
  sidebar,
  className = "",
  sidebarWidth = "default",
}: SplitLayoutProps) {
  const sidebarGridClass =
    sidebarWidth === "wide"
      ? "grid-cols-1 lg:grid-cols-[1fr_380px]"
      : "grid-cols-1 lg:grid-cols-[1fr_340px]";

  return (
    <div className={`grid ${sidebarGridClass} gap-4 items-start ${className}`}>
      {/* Primary Left Work Area (65%) */}
      <div className="space-y-4 min-w-0">{children}</div>

      {/* Auxiliary Right Column (35%) */}
      <div className="space-y-4 min-w-0">{sidebar}</div>
    </div>
  );
}
