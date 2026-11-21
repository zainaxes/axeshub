import React from "react";

interface StudioShellProps {
  topBar: React.ReactNode;
  leftPanel?: React.ReactNode;
  centerCanvas: React.ReactNode;
  rightPanel?: React.ReactNode;
  leftPanelWidth?: number;
  rightPanelWidth?: number;
}

export function StudioShell({
  topBar,
  leftPanel,
  centerCanvas,
  rightPanel,
  leftPanelWidth = 260,
  rightPanelWidth = 300,
}: StudioShellProps) {
  return (
    <div className="w-full h-screen flex flex-col bg-[var(--bg-canvas)] overflow-hidden select-none">
      {/* 48px Top Navigation Studio Bar */}
      <header className="h-12 bg-[var(--bg-surface)] border-b border-[var(--border-default)] px-4 flex items-center justify-between shrink-0 z-20">
        {topBar}
      </header>

      {/* 3-Pane Studio Workbench */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Structure / Tree Panel */}
        {leftPanel && (
          <aside
            style={{ width: `${leftPanelWidth}px` }}
            className="border-r border-[var(--border-default)] bg-[var(--bg-subtle)] overflow-y-auto shrink-0 z-10"
          >
            {leftPanel}
          </aside>
        )}

        {/* Center Preview Canvas */}
        <main className="flex-1 overflow-auto bg-[var(--bg-canvas)] flex items-center justify-center p-4">
          {centerCanvas}
        </main>

        {/* Right Inspector Panel */}
        {rightPanel && (
          <aside
            style={{ width: `${rightPanelWidth}px` }}
            className="border-l border-[var(--border-default)] bg-[var(--bg-surface)] overflow-y-auto shrink-0 z-10"
          >
            {rightPanel}
          </aside>
        )}
      </div>
    </div>
  );
}
