'use client';

import React, { useState, useEffect } from 'react';
import { axesAgentSidebarStore } from '@/lib/axes-agent/sidebar-store';
import { MobileUpdateBanner } from '@/components/mobile/MobileUpdateBanner';

export function DashboardMainShell({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [agentSidebarWidth, setAgentSidebarWidth] = useState(400);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const updateMatch = () => setIsDesktop(mq.matches);
    updateMatch();
    mq.addEventListener('change', updateMatch);

    const unsub = axesAgentSidebarStore.subscribe(() => {
      setIsOpen(axesAgentSidebarStore.getIsOpen());
      setAgentSidebarWidth(axesAgentSidebarStore.getWidth());
    });
    setIsOpen(axesAgentSidebarStore.getIsOpen());
    setAgentSidebarWidth(axesAgentSidebarStore.getWidth());
    return () => {
      unsub();
      mq.removeEventListener('change', updateMatch);
    };
  }, []);

  return (
    <main
      className="flex-1 overflow-y-auto bg-[var(--bg-canvas)] pb-24 md:pb-4 transition-all duration-200"
      style={{
        marginRight: isOpen && isDesktop ? `${agentSidebarWidth}px` : '0px',
      }}
    >
      <MobileUpdateBanner />
      <div className="min-h-full w-full">
        {children}
      </div>
    </main>
  );
}
