import React from "react";

interface WorkbenchShellProps {
  sidebar?: React.ReactNode;
  children: React.ReactNode;
  topBar?: React.ReactNode;
  sidebarWidth?: number;
}

export function WorkbenchShell({
  sidebar,
  children,
  topBar,
  sidebarWidth = 320,
}: WorkbenchShellProps) {
  return (
    <div className="w-full h-screen flex flex-col bg-[var(--bg-canvas)] overflow-hidden text-[var(--text-primary)]">
      {topBar && (
        <header className="h-12 bg-[var(--bg-surface)] border-b border-[var(--border-default)] px-4 flex items-center justify-between shrink-0">
          {topBar}
        </header>
      )}

      <div className="flex-1 flex overflow-hidden">
        {sidebar && (
          <aside
            style={{ width: `${sidebarWidth}px` }}
            className="border-r border-[var(--border-default)] bg-[var(--bg-sidebar)] overflow-y-auto shrink-0"
          >
            {sidebar}
          </aside>
        )}

        <main className="flex-1 overflow-y-auto bg-[var(--bg-canvas)]">
          {children}
        </main>
      </div>
    </div>
  );
}
