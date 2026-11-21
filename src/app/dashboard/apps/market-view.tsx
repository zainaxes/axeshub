"use client";

import { useState } from "react";
import Link from "next/link";
import type { AppDefinition, StoreAppInstallationRecord } from "@/lib/apps/types";

interface Props {
  apps: AppDefinition[];
  installedMap: Record<string, StoreAppInstallationRecord>;
}

export function AppMarketView({ apps, installedMap }: Props) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [showInstalledOnly, setShowInstalledOnly] = useState(false);

  const categories = [
    { id: "all", label: "All applications" },
    { id: "storefront", label: "Storefront" },
    { id: "merchandising", label: "Merchandising" },
    { id: "marketing", label: "Marketing" },
    { id: "operations", label: "Operations" },
    { id: "analytics", label: "Analytics" },
  ];

  const filteredApps = apps.filter((app) => {
    const isInstalled = Boolean(installedMap[app.slug] && installedMap[app.slug].status === "installed");
    if (showInstalledOnly && !isInstalled) return false;
    if (selectedCategory !== "all" && app.category !== selectedCategory) return false;

    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      app.name.toLowerCase().includes(q) ||
      app.tagline.toLowerCase().includes(q) ||
      app.description.toLowerCase().includes(q) ||
      app.features.some((f) => f.toLowerCase().includes(q))
    );
  });

  const installedCount = Object.values(installedMap).filter((i) => i.status === "installed").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-4 pb-4 border-b border-[var(--border-default)]">
        <div>
          <h1 className="text-xl font-semibold text-[var(--text-primary)] tracking-tight">
            Apps
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Native modular commerce applications catalog. Install and configure only what your store requires.
          </p>
        </div>

        <div className="text-xs text-[var(--text-secondary)] self-start">
          Installed: <span className="font-semibold text-[var(--text-primary)]">{installedCount}</span> of {apps.length}
        </div>
      </div>

      {/* Horizontal Metric Ledger */}
      <div className="py-2.5 px-4 bg-[var(--bg-surface)] border border-[var(--border-default)] flex flex-wrap items-center gap-6 text-xs">
        <div>
          <span className="text-[var(--text-secondary)]">Total catalog: </span>
          <span className="font-semibold text-[var(--text-primary)]">{apps.length} native applications</span>
        </div>
        <span className="text-[var(--border-default)]">·</span>
        <div>
          <span className="text-[var(--text-secondary)]">Active on store: </span>
          <span className="font-semibold text-[var(--text-primary)]">{installedCount} installed</span>
        </div>
        <span className="text-[var(--border-default)]">·</span>
        <div>
          <span className="text-[var(--text-secondary)]">Architecture: </span>
          <span className="font-medium text-[var(--text-primary)]">Store-isolated multi-tenant</span>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <input
            type="text"
            placeholder="Search applications by name, capability, or feature..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full sm:flex-1 px-3 py-2 border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] placeholder-[var(--text-secondary)]"
          />
          <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer self-start sm:self-auto whitespace-nowrap">
            <input
              type="checkbox"
              checked={showInstalledOnly}
              onChange={(e) => setShowInstalledOnly(e.target.checked)}
              className="border-[var(--border-default)]"
            />
            <span>Installed only</span>
          </label>
        </div>

        {/* Category Tabs */}
        <div className="border-b border-[var(--border-default)] flex items-center gap-6 text-xs overflow-x-auto">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`pb-2.5 whitespace-nowrap transition-colors ${
                selectedCategory === cat.id
                  ? "border-b-2 border-[var(--text-primary)] text-[var(--text-primary)] font-medium"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Applications Directory Specimen Table */}
      <div className="border border-[var(--border-default)] bg-[var(--bg-surface)] overflow-x-auto">
        {filteredApps.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--text-secondary)]">
            No applications match your filter.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-default)] bg-[#F7F5EE] text-[var(--text-secondary)]">
                <th className="py-2.5 px-4 font-medium">Application</th>
                <th className="py-2.5 px-4 font-medium">Category</th>
                <th className="py-2.5 px-4 font-medium">Core capability</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)]">
              {filteredApps.map((app) => {
                const isInstalled = Boolean(installedMap[app.slug] && installedMap[app.slug].status === "installed");

                return (
                  <tr key={app.slug} className="hover:bg-[#F7F5EE]/40 transition-colors">
                    <td className="py-3 px-4 font-medium text-[var(--text-primary)]">
                      <div className="flex items-center gap-3">
                        <div className="w-7 h-7 bg-[#F7F5EE] border border-[var(--border-default)] flex items-center justify-center p-1.5 shrink-0 text-[var(--text-primary)]">
                          <div
                            className="w-full h-full flex items-center justify-center [&>svg]:w-4 [&>svg]:h-4"
                            dangerouslySetInnerHTML={{ __html: app.iconSvg }}
                          />
                        </div>
                        <div>
                          <Link
                            href={`/dashboard/apps/${app.slug}`}
                            className="font-semibold text-[var(--text-primary)] hover:underline"
                          >
                            {app.name}
                          </Link>
                          <div className="text-[11px] text-[var(--text-secondary)] line-clamp-1">{app.tagline}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[var(--text-secondary)] font-mono text-[11px] capitalize">
                      {app.category}
                    </td>
                    <td className="py-3 px-4 text-[var(--text-secondary)] max-w-sm truncate">
                      {app.description}
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-[var(--text-primary)] text-xs">
                        {isInstalled ? "Installed" : "Available"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                      {isInstalled ? (
                        <>
                          <Link
                            href={app.routePath}
                            className="text-xs text-[var(--text-primary)] font-medium underline"
                          >
                            Manage
                          </Link>
                          <Link
                            href={`/dashboard/apps/${app.slug}`}
                            className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline"
                          >
                            Details
                          </Link>
                        </>
                      ) : (
                        <Link
                          href={`/dashboard/apps/${app.slug}`}
                          className="px-2.5 py-1 bg-[var(--text-primary)] text-[var(--bg-surface)] text-xs font-medium hover:bg-[#3D3C35] transition-colors"
                        >
                          View &amp; install
                        </Link>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
