import React from "react";
import { PageShell } from "../ui/page-shell";

interface SettingsStackShellProps {
  title: string;
  badge?: React.ReactNode;
  primaryAction?: React.ReactNode;
  secondaryActions?: React.ReactNode;
  backAction?: { label?: string; onClick?: () => void; href?: string };
  children: React.ReactNode;
}

export function SettingsStackShell({
  title,
  badge,
  primaryAction,
  secondaryActions,
  backAction,
  children,
}: SettingsStackShellProps) {
  return (
    <PageShell
      title={title}
      badge={badge}
      primaryAction={primaryAction}
      secondaryActions={secondaryActions}
      backAction={backAction}
      maxWidth="narrow"
    >
      <div className="space-y-5">{children}</div>
    </PageShell>
  );
}
