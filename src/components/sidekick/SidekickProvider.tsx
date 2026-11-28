"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CopilotKit, useCopilotReadable } from "@copilotkit/react-core";
import { CopilotSidebar, useChatContext } from "@copilotkit/react-ui";
import "@copilotkit/react-ui/styles.css";
import { Sliders, Sparkles, X } from "lucide-react";
import {
  DEFAULT_BYOK_CONFIG,
  SIDEKICK_PROVIDERS,
  buildByokHeaders,
  loadByokConfig,
  saveByokConfig,
  type SidekickByokConfig,
} from "@/lib/sidekick/byok";
import { SidekickHitlActions } from "./SidekickHitlActions";

interface SidekickContextValue {
  byokConfig: SidekickByokConfig;
  updateByokConfig: (next: SidekickByokConfig) => void;
}

const SidekickContext = createContext<SidekickContextValue>({
  byokConfig: DEFAULT_BYOK_CONFIG,
  updateByokConfig: () => {},
});

export function useSidekick() {
  return useContext(SidekickContext);
}

function AxesSidekickHeader() {
  const { setOpen } = useChatContext();
  const { byokConfig } = useSidekick();

  return (
    <div className="h-12 px-4 border-b border-[#E5E5E5] bg-white flex items-center justify-between shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-6 h-6 bg-black text-white flex items-center justify-center shrink-0">
          <Sparkles className="w-3.5 h-3.5" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-black tracking-tight truncate">
            Axes Sidekick
          </div>
          <div className="text-[10px] font-mono text-[#737373] truncate">
            {byokConfig.model}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <Link
          href="/dashboard/settings/ai"
          title="Configure AI Model & Key"
          className="w-7 h-7 flex items-center justify-center text-[#737373] hover:text-black hover:bg-[#F5F5F5] transition-colors"
        >
          <Sliders className="w-3.5 h-3.5" />
        </Link>
        <button
          type="button"
          onClick={() => setOpen(false)}
          title="Close Sidekick"
          className="w-7 h-7 flex items-center justify-center text-[#737373] hover:text-black hover:bg-[#F5F5F5] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

function AxesSidekickButton() {
  const { open, setOpen } = useChatContext();

  if (open) return null;

  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label="Open Axes Sidekick"
      className="fixed bottom-5 right-5 z-40 h-10 px-4 bg-black hover:bg-neutral-800 text-white text-xs font-medium inline-flex items-center gap-2 border border-black shadow-lg transition-colors cursor-pointer"
    >
      <Sparkles className="w-3.5 h-3.5" />
      <span>Axes Sidekick</span>
    </button>
  );
}

function DashboardScreenAwareness({
  storeId,
  storeName,
  storeSlug,
  userEmail,
  byokConfig,
}: {
  storeId: string;
  storeName: string;
  storeSlug: string;
  userEmail: string;
  byokConfig: SidekickByokConfig;
}) {
  const pathname = usePathname();

  useCopilotReadable({
    description:
      "Active dashboard route, authenticated store metadata, and current AI provider configuration.",
    value: {
      currentRoute: pathname,
      storeId,
      storeName,
      storeSlug,
      adminUserEmail: userEmail,
      activeAiProvider: SIDEKICK_PROVIDERS[byokConfig.provider].label,
      activeAiModel: byokConfig.model,
    },
  });

  return null;
}

export function SidekickProvider({
  children,
  storeId,
  storeName,
  storeSlug,
  userEmail,
  enabled = true,
}: {
  children: React.ReactNode;
  storeId: string;
  storeName: string;
  storeSlug: string;
  userEmail: string;
  enabled?: boolean;
}) {
  const [byokConfig, setByokConfig] = useState<SidekickByokConfig>(DEFAULT_BYOK_CONFIG);

  useEffect(() => {
    setByokConfig(loadByokConfig());
  }, []);

  const updateByokConfig = (next: SidekickByokConfig) => {
    setByokConfig(next);
    saveByokConfig(next);
  };

  const headers = useMemo(() => buildByokHeaders(byokConfig), [byokConfig]);

  if (!enabled || !storeId) {
    return (
      <SidekickContext.Provider value={{ byokConfig, updateByokConfig }}>
        {children}
      </SidekickContext.Provider>
    );
  }

  return (
    <SidekickContext.Provider value={{ byokConfig, updateByokConfig }}>
      <CopilotKit
        runtimeUrl="/api/copilotkit"
        headers={headers}
        showDevConsole={false}
        enableInspector={false}
      >
        <DashboardScreenAwareness
          storeId={storeId}
          storeName={storeName}
          storeSlug={storeSlug}
          userEmail={userEmail}
          byokConfig={byokConfig}
        />
        <SidekickHitlActions />
        <CopilotSidebar
          defaultOpen={false}
          clickOutsideToClose={false}
          Header={AxesSidekickHeader}
          Button={AxesSidekickButton}
          labels={{
            title: "Axes Sidekick",
            initial: `Hi! I'm Axes Sidekick for ${storeName}. Ask me about your products, orders, customers, discounts, or analytics—or tell me what to update.`,
            placeholder: "Ask Sidekick anything about your store...",
          }}
        >
          {children}
        </CopilotSidebar>
      </CopilotKit>
    </SidekickContext.Provider>
  );
}
