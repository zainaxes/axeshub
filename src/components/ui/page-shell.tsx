import React from "react";

interface PageShellProps {
  children: React.ReactNode;
  title?: string;
  badge?: React.ReactNode;
  primaryAction?: React.ReactNode;
  secondaryActions?: React.ReactNode;
  backAction?: { label?: string; onClick?: () => void; href?: string };
  maxWidth?: "default" | "full" | "narrow";
  className?: string;
}

export function PageShell({
  children,
  title,
  badge,
  primaryAction,
  secondaryActions,
  backAction,
  maxWidth = "default",
  className = "",
}: PageShellProps) {
  const maxWidthClass =
    maxWidth === "full"
      ? "max-w-none"
      : maxWidth === "narrow"
      ? "max-w-[880px]"
      : "max-w-[1040px]";

  return (
    <div className={`w-full min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] ${className}`}>
      <div className={`mx-auto px-4 sm:px-6 py-6 space-y-4 ${maxWidthClass}`}>
        {/* Page Header (Title + Actions Only — No Subtitle Fluff) */}
        {(title || primaryAction || secondaryActions || backAction) && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2">
            <div className="flex items-center gap-3">
              {backAction && (
                backAction.href ? (
                  <a
                    href={backAction.href}
                    className="p-1.5 -ml-1.5 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors"
                    aria-label={backAction.label || "Back"}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                    </svg>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={backAction.onClick}
                    className="p-1.5 -ml-1.5 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
                    aria-label={backAction.label || "Back"}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                    </svg>
                  </button>
                )
              )}
              {title && (
                <div className="flex items-center gap-2.5">
                  <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                    {title}
                  </h1>
                  {badge}
                </div>
              )}
            </div>

            {(primaryAction || secondaryActions) && (
              <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                {secondaryActions}
                {primaryAction}
              </div>
            )}
          </div>
        )}

        {/* Content */}
        {children}
      </div>
    </div>
  );
}
