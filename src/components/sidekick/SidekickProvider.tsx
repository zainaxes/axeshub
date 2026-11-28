"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { CopilotKit, useCopilotReadable } from "@copilotkit/react-core";
import {
  DEFAULT_BYOK_CONFIG,
  SIDEKICK_PROVIDERS,
  buildByokHeaders,
  loadByokConfig,
  saveByokConfig,
  type SidekickByokConfig,
} from "@/lib/sidekick/byok";
import { SidekickHitlActions } from "./SidekickHitlActions";
import { FloatingAssistant } from "./FloatingAssistant";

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
      "Active dashboard route, authenticated store metadata, execution mode, and active AI model.",
    value: {
      currentRoute: pathname,
      storeId,
      storeName,
      storeSlug,
      adminUserEmail: userEmail,
      executionMode: byokConfig.mode,
      activeAiProvider: SIDEKICK_PROVIDERS[byokConfig.provider].label,
      activeAiModel: byokConfig.model,
      thinkingEffort: byokConfig.thinkingEffort,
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
        {children}
        <FloatingAssistant storeName={storeName} />
      </CopilotKit>
    </SidekickContext.Provider>
  );
}
