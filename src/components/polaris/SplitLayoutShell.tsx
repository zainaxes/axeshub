import React from "react";
import { PageShell } from "../ui/page-shell";
import { SplitLayout } from "../ui/split-layout";

interface SplitLayoutShellProps {
  title: string;
  badge?: React.ReactNode;
  primaryAction?: React.ReactNode;
  secondaryActions?: React.ReactNode;
  backAction?: { label?: string; onClick?: () => void; href?: string };
  children: React.ReactNode;
  sidebar: React.ReactNode;
  sidebarWidth?: "default" | "wide";
}

export function SplitLayoutShell({
  title,
  badge,
  primaryAction,
  secondaryActions,
  backAction,
  children,
  sidebar,
  sidebarWidth = "default",
}: SplitLayoutShellProps) {
  return (
    <PageShell
      title={title}
      badge={badge}
      primaryAction={primaryAction}
      secondaryActions={secondaryActions}
      backAction={backAction}
      maxWidth="default"
    >
      <SplitLayout sidebar={sidebar} sidebarWidth={sidebarWidth}>
        {children}
      </SplitLayout>
    </PageShell>
  );
}
