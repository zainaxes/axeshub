import React from "react";
import { PageShell } from "../ui/page-shell";
import { DataTable, type DataTableColumn } from "../ui/data-table";

export interface FilterTab {
  id: string;
  label: string;
  count?: number;
}

interface DataTableShellProps<T> {
  title: string;
  badge?: React.ReactNode;
  primaryAction?: React.ReactNode;
  secondaryActions?: React.ReactNode;
  filterTabs?: FilterTab[];
  selectedTab?: string;
  onSelectTab?: (tabId: string) => void;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  columns: DataTableColumn<T>[];
  data: T[];
  keyExtractor: (item: T) => string;
  emptyTitle?: string;
  emptyMessage?: string;
  emptyAction?: React.ReactNode;
  onRowClick?: (item: T) => void;
}

export function DataTableShell<T>({
  title,
  badge,
  primaryAction,
  secondaryActions,
  filterTabs,
  selectedTab,
  onSelectTab,
  searchValue,
  onSearchChange,
  searchPlaceholder = "Filter items...",
  columns,
  data,
  keyExtractor,
  emptyTitle,
  emptyMessage,
  emptyAction,
  onRowClick,
}: DataTableShellProps<T>) {
  return (
    <PageShell
      title={title}
      badge={badge}
      primaryAction={primaryAction}
      secondaryActions={secondaryActions}
      maxWidth="default"
    >
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden shadow-none">
        {/* Tabs and Search Bar */}
        {(filterTabs || onSearchChange) && (
          <div className="border-b border-[var(--border-default)]">
            {filterTabs && filterTabs.length > 0 && (
              <div className="flex items-center gap-1 px-3 pt-2 overflow-x-auto border-b border-[var(--border-default)]">
                {filterTabs.map((tab) => {
                  const isActive = tab.id === selectedTab;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => onSelectTab?.(tab.id)}
                      className={`px-3 py-1.5 text-[13px] font-medium border-b-2 -mb-[1px] transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? "border-[var(--text-primary)] text-[var(--text-primary)]"
                          : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {tab.label}
                      {typeof tab.count === "number" && (
                        <span className="ml-1.5 px-1.5 py-0.2 rounded text-[11px] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                          {tab.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {onSearchChange && (
              <div className="p-3">
                <input
                  type="text"
                  placeholder={searchPlaceholder}
                  value={searchValue ?? ""}
                  onChange={(e) => onSearchChange(e.target.value)}
                  className="w-full px-3 py-1.5 text-[13px] border border-[var(--border-default)] rounded bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder-[var(--text-disabled)]"
                />
              </div>
            )}
          </div>
        )}

        {/* Data Table */}
        <DataTable
          columns={columns}
          data={data}
          keyExtractor={keyExtractor}
          emptyTitle={emptyTitle}
          emptyMessage={emptyMessage}
          emptyAction={emptyAction}
          onRowClick={onRowClick}
        />
      </div>
    </PageShell>
  );
}
