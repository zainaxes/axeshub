import React from "react";

interface AuthShellProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  maxWidth?: "narrow" | "default";
}

export function AuthShell({
  children,
  title,
  subtitle,
  maxWidth = "narrow",
}: AuthShellProps) {
  const widthClass = maxWidth === "default" ? "max-w-[560px]" : "max-w-[400px]";

  return (
    <div className="w-full min-h-screen bg-[var(--bg-canvas)] flex flex-col justify-center items-center p-4">
      <div className={`w-full ${widthClass} space-y-6`}>
        {/* Brand Header */}
        <div className="text-center space-y-1">
          <div className="w-10 h-10 rounded-lg bg-[var(--action-primary)] text-white font-bold flex items-center justify-center mx-auto text-lg">
            A
          </div>
          {title && (
            <h1 className="text-xl font-semibold text-[var(--text-primary)] tracking-tight">
              {title}
            </h1>
          )}
          {subtitle && (
            <p className="text-xs text-[var(--text-secondary)]">{subtitle}</p>
          )}
        </div>

        {/* Flat White Container */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-6 sm:p-8 shadow-none space-y-4">
          {children}
        </div>
      </div>
    </div>
  );
}
