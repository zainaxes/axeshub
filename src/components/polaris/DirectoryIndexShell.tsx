import React from "react";
import { PageShell } from "../ui/page-shell";

export interface DirectoryItem {
  id: string;
  title: string;
  description: string;
  icon?: React.ReactNode;
  href: string;
  badge?: React.ReactNode;
}

interface DirectoryIndexShellProps {
  title: string;
  primaryAction?: React.ReactNode;
  secondaryActions?: React.ReactNode;
  items: DirectoryItem[];
  columns?: 2 | 3;
}

export function DirectoryIndexShell({
  title,
  primaryAction,
  secondaryActions,
  items,
  columns = 2,
}: DirectoryIndexShellProps) {
  const colClass = columns === 3 ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2";

  return (
    <PageShell
      title={title}
      primaryAction={primaryAction}
      secondaryActions={secondaryActions}
      maxWidth="default"
    >
      <div className={`grid grid-cols-1 ${colClass} gap-3`}>
        {items.map((item) => (
          <a
            key={item.id}
            href={item.href}
            className="p-4 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg hover:border-[var(--border-strong)] transition-colors flex items-start gap-3.5 group shadow-none"
          >
            {item.icon && (
              <div className="w-8 h-8 rounded bg-[var(--bg-subtle)] border border-[var(--border-default)] flex items-center justify-center shrink-0 text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors">
                {item.icon}
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-semibold text-[var(--text-primary)] group-hover:underline">
                  {item.title}
                </span>
                {item.badge}
              </div>
              <p className="text-[13px] text-[var(--text-secondary)] line-clamp-2">
                {item.description}
              </p>
            </div>
          </a>
        ))}
      </div>
    </PageShell>
  );
}
