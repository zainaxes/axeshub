'use client';

import React, { useState, useEffect } from 'react';
import { axesAgentSidebarStore } from '@/lib/axes-agent/sidebar-store';

export function DashboardMainShell({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [agentSidebarWidth, setAgentSidebarWidth] = useState(400);

  useEffect(() => {
    const unsub = axesAgentSidebarStore.subscribe(() => {
      setIsOpen(axesAgentSidebarStore.getIsOpen());
      setAgentSidebarWidth(axesAgentSidebarStore.getWidth());
    });
    setIsOpen(axesAgentSidebarStore.getIsOpen());
    setAgentSidebarWidth(axesAgentSidebarStore.getWidth());
    return () => unsub();
  }, []);

  return (
    <main
      className="flex-1 overflow-y-auto bg-[var(--bg-canvas)] pb-20 md:pb-4 transition-all duration-200"
      style={{
        marginRight: isOpen ? `${agentSidebarWidth}px` : '0px',
      }}
    >
      <div className="min-h-full w-full">
        {children}
      </div>
    </main>
  );
}
