"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  RotateCw,
  ExternalLink,
  ShieldCheck,
  History,
  Trash2,
} from "lucide-react";
import type { AppDefinition, StoreAppInstallationRecord, AppAuditEventRecord } from "@/lib/apps/types";
import { installAppAction, uninstallAppAction } from "../actions";

interface Props {
  app: AppDefinition;
  installation: StoreAppInstallationRecord | null;
  auditEvents: AppAuditEventRecord[];
}

export function AppDetailView({ app, installation, auditEvents }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const isInstalled = Boolean(installation && installation.status === "installed");

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 5000);
  };

  const handleInstall = () => {
    startTransition(async () => {
      const res = await installAppAction(app.slug);
      if (res.success) {
        showToast("success", res.message);
        router.refresh();
      } else {
        showToast("error", res.message);
      }
    });
  };

  const handleUninstall = () => {
    if (
      !confirm(
        `Are you sure you want to uninstall ${app.name}? Storefront features and background tasks will cease immediately. Underlying schema and customer data will remain preserved.`
      )
    ) {
      return;
    }

    startTransition(async () => {
      const res = await uninstallAppAction(app.slug);
      if (res.success) {
        showToast("success", res.message);
        router.refresh();
      } else {
        showToast("error", res.message);
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div
          className={`p-3 border text-xs flex items-center justify-between ${
            toast.type === "success"
              ? "bg-[var(--bg-surface)] border-[var(--border-default)] text-[var(--text-primary)]"
              : "bg-[var(--bg-surface)] border-rose-300 text-rose-800"
          }`}
        >
          <span>{toast.message}</span>
          <button
            onClick={() => setToast(null)}
            className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] ml-4 font-mono"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-4 border-b border-[var(--border-default)]">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <Link
              href="/dashboard/apps"
              className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Apps</span>
            </Link>
            <span>/</span>
            <span className="text-[var(--text-primary)] font-medium">{app.name}</span>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <div className="w-10 h-10 border border-[var(--border-default)] bg-[#F7F5EE] flex items-center justify-center p-2 text-[var(--text-primary)] shrink-0">
              <div
                className="w-full h-full flex items-center justify-center [&>svg]:w-6 [&>svg]:h-6"
                dangerouslySetInnerHTML={{ __html: app.iconSvg }}
              />
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <h1 className="text-xl font-semibold text-[var(--text-primary)] tracking-tight">
                  {app.name}
                </h1>
                <span className="text-xs text-[var(--text-secondary)] font-mono">v{app.version}</span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">{app.tagline}</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 pt-2 sm:pt-0">
          {isInstalled ? (
            <>
              <Link
                href={app.routePath}
                className="px-4 py-2 bg-[var(--text-primary)] hover:bg-black text-[var(--bg-surface)] text-xs font-medium transition inline-flex items-center gap-1.5"
              >
                <span>Open application</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <button
                onClick={handleUninstall}
                disabled={isPending}
                className="px-3 py-2 border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[#F7F5EE] text-rose-700 text-xs font-medium transition inline-flex items-center gap-1.5"
              >
                {isPending ? (
                  <RotateCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>Uninstall</span>
              </button>
            </>
          ) : (
            <button
              onClick={handleInstall}
              disabled={isPending}
              className="px-4 py-2 bg-[var(--text-primary)] hover:bg-black text-[var(--bg-surface)] text-xs font-medium transition inline-flex items-center gap-2"
            >
              {isPending && <RotateCw className="w-3.5 h-3.5 animate-spin" />}
              <span>Install application</span>
            </button>
          )}
        </div>
      </div>

      {/* Horizontal Spec Ledger */}
      <div className="py-2.5 px-4 bg-[var(--bg-surface)] border border-[var(--border-default)] flex flex-wrap items-center gap-6 text-xs">
        <div>
          <span className="text-[var(--text-secondary)]">Status: </span>
          <span
            className={`font-semibold ${
              isInstalled ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)]"
            }`}
          >
            {isInstalled ? "Active / Installed" : "Not installed"}
          </span>
        </div>
        <span className="text-[var(--border-default)]">·</span>
        <div>
          <span className="text-[var(--text-secondary)]">Category: </span>
          <span className="font-medium text-[var(--text-primary)] capitalize">{app.category}</span>
        </div>
        <span className="text-[var(--border-default)]">·</span>
        <div>
          <span className="text-[var(--text-secondary)]">Store isolation: </span>
          <span className="font-medium text-[var(--text-primary)]">Multi-tenant store_id enforced</span>
        </div>
        <span className="text-[var(--border-default)]">·</span>
        <div>
          <span className="text-[var(--text-secondary)]">Route: </span>
          <span className="font-mono text-[var(--text-primary)]">{app.routePath}</span>
        </div>
      </div>

      {/* Specimen Layout: 2 Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Overview & Capabilities */}
        <div className="lg:col-span-2 space-y-6">
          {/* Overview */}
          <div className="border border-[var(--border-default)] bg-[var(--bg-surface)]">
            <div className="px-4 py-3 border-b border-[var(--border-default)]">
              <h2 className="text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wide">
                Specification overview
              </h2>
            </div>
            <div className="p-4">
              <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                {app.description}
              </p>
            </div>
          </div>

          {/* Capabilities */}
          <div className="border border-[var(--border-default)] bg-[var(--bg-surface)]">
            <div className="px-4 py-3 border-b border-[var(--border-default)]">
              <h2 className="text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wide">
                Engineered capabilities
              </h2>
            </div>
            <div className="divide-y divide-[var(--border-default)]">
              {app.features.map((feature, idx) => (
                <div key={idx} className="p-3.5 flex items-start gap-3 text-xs text-[var(--text-primary)]">
                  <span className="w-1.5 h-1.5 bg-[var(--text-primary)] shrink-0 mt-1.5" />
                  <span className="leading-relaxed">{feature}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Permissions / Access Ledger */}
          <div className="border border-[var(--border-default)] bg-[var(--bg-surface)]">
            <div className="px-4 py-3 border-b border-[var(--border-default)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[var(--text-primary)]" />
                <h2 className="text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wide">
                  Scoped permissions & data boundaries
                </h2>
              </div>
              <span className="text-[11px] text-[var(--text-secondary)]">Zero cross-tenant leakage</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-default)] bg-[#F7F5EE] text-[var(--text-secondary)]">
                    <th className="py-2 px-4 font-medium">Scope</th>
                    <th className="py-2 px-4 font-medium">Access scope</th>
                    <th className="py-2 px-4 font-medium">Enforcement mechanism</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-default)]">
                  {app.permissions.map((perm) => (
                    <tr key={perm.key} className="hover:bg-[#F7F5EE]/40 transition">
                      <td className="py-2.5 px-4 font-medium text-[var(--text-primary)]">
                        {perm.label}
                      </td>
                      <td className="py-2.5 px-4 text-[var(--text-secondary)]">
                        {perm.description}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px] text-[var(--text-primary)]">
                        WHERE store_id = current_store
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Col: Specifications & Activity Log */}
        <div className="space-y-6">
          {/* Technical Specs */}
          <div className="border border-[var(--border-default)] bg-[var(--bg-surface)]">
            <div className="px-4 py-3 border-b border-[var(--border-default)]">
              <h2 className="text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wide">
                Technical parameters
              </h2>
            </div>
            <div className="divide-y divide-[var(--border-default)] text-xs">
              <div className="p-3 flex justify-between items-center">
                <span className="text-[var(--text-secondary)]">Package</span>
                <span className="font-mono text-[var(--text-primary)]">@axes/app-{app.slug}</span>
              </div>
              <div className="p-3 flex justify-between items-center">
                <span className="text-[var(--text-secondary)]">Release version</span>
                <span className="font-mono text-[var(--text-primary)]">{app.version}</span>
              </div>
              <div className="p-3 flex justify-between items-center">
                <span className="text-[var(--text-secondary)]">Category</span>
                <span className="text-[var(--text-primary)] capitalize">{app.category}</span>
              </div>
              <div className="p-3 flex justify-between items-center">
                <span className="text-[var(--text-secondary)]">Dependencies</span>
                <span className="text-[var(--text-primary)]">
                  {app.dependencies.length > 0 ? app.dependencies.join(", ") : "None (standalone)"}
                </span>
              </div>
              <div className="p-3 flex justify-between items-center">
                <span className="text-[var(--text-secondary)]">Architecture</span>
                <span className="text-[var(--text-primary)]">Native monorepo</span>
              </div>
              <div className="p-3 flex justify-between items-center">
                <span className="text-[var(--text-secondary)]">Data isolation</span>
                <span className="font-mono text-[11px] text-[var(--text-primary)]">Hard store_id FK</span>
              </div>
            </div>
          </div>

          {/* Activity Log */}
          <div className="border border-[var(--border-default)] bg-[var(--bg-surface)]">
            <div className="px-4 py-3 border-b border-[var(--border-default)] flex items-center gap-2">
              <History className="w-4 h-4 text-[var(--text-primary)]" />
              <h2 className="text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wide">
                Audit event history
              </h2>
            </div>
            {auditEvents.length === 0 ? (
              <div className="p-4 text-xs text-[var(--text-secondary)]">
                No audit entries recorded for this application in this store.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-default)] text-xs">
                {auditEvents.slice(0, 8).map((evt) => (
                  <div key={evt.id} className="p-3 flex items-center justify-between">
                    <div>
                      <span className="font-medium text-[var(--text-primary)] capitalize">{evt.action}</span>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        by {evt.actor_id ? "admin" : "system"}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                      {new Date(evt.created_at).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
