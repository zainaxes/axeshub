"use client";

import { useState, useTransition } from "react";
import { StoreError, StoreErrorSeverity } from "@/lib/types";
import { ErrorStats, resolveStoreError, resolveAllStoreErrors, getStoreErrors } from "./actions";

interface ErrorConsoleProps {
  initialErrors: StoreError[];
  initialStats: ErrorStats;
  stores: { id: string; name: string; slug: string }[];
}

export function ErrorConsole({ initialErrors, initialStats, stores }: ErrorConsoleProps) {
  const [errors, setErrors] = useState<StoreError[]>(initialErrors);
  const [stats, setStats] = useState<ErrorStats>(initialStats);
  const [selectedStore, setSelectedStore] = useState<string>("all");
  const [selectedSeverity, setSelectedSeverity] = useState<string>("all");
  const [unresolvedOnly, setUnresolvedOnly] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [expandedStack, setExpandedStack] = useState<Record<string, boolean>>({});
  const [isPending, startTransition] = useTransition();

  async function handleFilterChange(store: string, severity: string, unresolved: boolean) {
    startTransition(async () => {
      const res = await getStoreErrors({
        storeSlug: store,
        severity,
        unresolvedOnly: unresolved,
      });
      setErrors(res.errors);
      setStats(res.stats);
    });
  }

  async function handleResolve(errorId: string) {
    startTransition(async () => {
      await resolveStoreError(errorId);
      setErrors((prev) =>
        prev.map((e) => (e.id === errorId ? { ...e, is_resolved: true, resolved_at: new Date().toISOString() } : e))
      );
      setStats((prev) => ({
        ...prev,
        unresolvedCount: Math.max(0, prev.unresolvedCount - 1),
      }));
    });
  }

  async function handleResolveAll() {
    if (!confirm("Are you sure you want to mark all filtered incidents as resolved?")) return;
    startTransition(async () => {
      await resolveAllStoreErrors(selectedStore);
      setErrors((prev) => prev.map((e) => ({ ...e, is_resolved: true })));
      setStats((prev) => ({ ...prev, unresolvedCount: 0 }));
    });
  }

  const filteredErrors = errors.filter((err) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      err.message.toLowerCase().includes(q) ||
      err.error_type.toLowerCase().includes(q) ||
      err.store_slug.toLowerCase().includes(q) ||
      (err.page_url && err.page_url.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Store Health & Error Monitor</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Real-time incident stream and automated telemetry from all client storefronts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => handleFilterChange(selectedStore, selectedSeverity, unresolvedOnly)}
            disabled={isPending}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-border rounded-md hover:bg-muted transition-colors"
          >
            <svg
              className={`w-3.5 h-3.5 ${isPending ? "animate-spin" : ""}`}
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>

          {stats.unresolvedCount > 0 && (
            <button
              onClick={handleResolveAll}
              disabled={isPending}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-secondary text-secondary-foreground rounded-md hover:bg-secondary/80 transition-colors"
            >
              Resolve All
            </button>
          )}
        </div>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* System Health Score */}
        <div className="border border-border rounded-lg p-4 bg-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Health Index</span>
            <svg className="w-4 h-4 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-foreground">{stats.healthScore}%</span>
            <span className="text-xs text-muted-foreground">
              {stats.healthScore >= 95 ? "Optimal" : stats.healthScore >= 80 ? "Attention Needed" : "Degraded"}
            </span>
          </div>
        </div>

        {/* Critical Incidents */}
        <div className="border border-border rounded-lg p-4 bg-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Critical Failures</span>
            <div className={`w-2 h-2 rounded-full ${stats.criticalCount > 0 ? "bg-red-500 animate-pulse" : "bg-emerald-500"}`} />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className={`text-2xl font-bold font-mono ${stats.criticalCount > 0 ? "text-red-500" : "text-foreground"}`}>
              {stats.criticalCount}
            </span>
            <span className="text-xs text-muted-foreground">unresolved criticals</span>
          </div>
        </div>

        {/* 24h Incident Volume */}
        <div className="border border-border rounded-lg p-4 bg-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">24h Incidents</span>
            <svg className="w-4 h-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-foreground">{stats.total24h}</span>
            <span className="text-xs text-muted-foreground">across all stores</span>
          </div>
        </div>

        {/* Affected Stores */}
        <div className="border border-border rounded-lg p-4 bg-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Affected Stores</span>
            <svg className="w-4 h-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-foreground">{stats.affectedStoresCount}</span>
            <span className="text-xs text-muted-foreground">of {stores.length} registered</span>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col lg:flex-row gap-3 items-start lg:items-center justify-between border border-border p-3 rounded-lg bg-card/50">
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          {/* Store Selector */}
          <select
            value={selectedStore}
            onChange={(e) => {
              const val = e.target.value;
              setSelectedStore(val);
              handleFilterChange(val, selectedSeverity, unresolvedOnly);
            }}
            className="text-xs border border-border bg-background px-3 py-1.5 rounded-md focus:outline-none focus:ring-1 focus:ring-primary font-mono"
          >
            <option value="all">All Client Stores</option>
            {stores.map((s) => (
              <option key={s.id} value={s.slug}>
                {s.name} ({s.slug})
              </option>
            ))}
          </select>

          {/* Severity Tabs */}
          <div className="flex items-center border border-border rounded-md overflow-hidden bg-background">
            {["all", "critical", "warning", "info"].map((sev) => (
              <button
                key={sev}
                onClick={() => {
                  setSelectedSeverity(sev);
                  handleFilterChange(selectedStore, sev, unresolvedOnly);
                }}
                className={`px-2.5 py-1 text-xs font-semibold uppercase tracking-wider transition-colors ${
                  selectedSeverity === sev
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {sev}
              </button>
            ))}
          </div>

          {/* Unresolved Only Toggle */}
          <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={unresolvedOnly}
              onChange={(e) => {
                const checked = e.target.checked;
                setUnresolvedOnly(checked);
                handleFilterChange(selectedStore, selectedSeverity, checked);
              }}
              className="rounded border-border text-primary focus:ring-primary"
            />
            Unresolved Only
          </label>
        </div>

        {/* Search Query */}
        <div className="w-full lg:w-64">
          <input
            type="text"
            placeholder="Search error message / URL..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs border border-border bg-background px-3 py-1.5 rounded-md focus:outline-none focus:ring-1 focus:ring-primary font-mono"
          />
        </div>
      </div>

      {/* Error Incident Stream */}
      <div className="space-y-3">
        {filteredErrors.length === 0 ? (
          <div className="border border-border rounded-lg p-12 text-center bg-card">
            <svg
              className="w-12 h-12 text-emerald-500/60 mx-auto mb-3"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
            <h3 className="font-semibold text-foreground">Zero Incidents Reported</h3>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              All monitored stores are running cleanly without active runtime exceptions or checkout failures.
            </p>
          </div>
        ) : (
          filteredErrors.map((err) => {
            const isCritical = err.severity === "critical";
            const isWarning = err.severity === "warning";
            const isExpanded = expandedStack[err.id] || false;

            return (
              <div
                key={err.id}
                className={`border rounded-lg p-4 transition-all bg-card ${
                  err.is_resolved
                    ? "border-border/60 opacity-60"
                    : isCritical
                    ? "border-red-500/40 bg-red-500/[0.02]"
                    : "border-border"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5 flex-1">
                    {/* Tags row */}
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {/* Severity Pill */}
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono font-bold text-[10px] uppercase ${
                          isCritical
                            ? "bg-red-500/10 text-red-500 border border-red-500/30"
                            : isWarning
                            ? "bg-amber-500/10 text-amber-500 border border-amber-500/30"
                            : "bg-blue-500/10 text-blue-500 border border-blue-500/30"
                        }`}
                      >
                        {isCritical ? (
                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="8" x2="12" y2="12" />
                            <line x1="12" y1="16" x2="12.01" y2="16" />
                          </svg>
                        ) : (
                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                            <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                            <line x1="12" y1="9" x2="12" y2="13" />
                            <line x1="12" y1="17" x2="12.01" y2="17" />
                          </svg>
                        )}
                        {err.severity}
                      </span>

                      {/* Store Pill */}
                      <span className="px-2 py-0.5 rounded bg-muted font-mono font-semibold text-[11px] text-foreground">
                        {err.store_name || err.store_slug}
                      </span>

                      {/* Error Type */}
                      <span className="font-mono text-[11px] text-muted-foreground">
                        [{err.error_type}]
                      </span>

                      {/* Timestamp */}
                      <span className="text-[11px] text-muted-foreground ml-auto sm:ml-0 font-mono">
                        {new Date(err.created_at).toLocaleString()}
                      </span>
                    </div>

                    {/* Error Message */}
                    <div className="font-mono text-sm font-semibold text-foreground break-words pt-1">
                      {err.message}
                    </div>

                    {/* URL and User Agent context */}
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground font-mono pt-1">
                      {err.page_url && (
                        <div className="flex items-center gap-1 truncate max-w-md">
                          <span>URL:</span>
                          <span className="text-foreground/80 truncate">{err.page_url}</span>
                        </div>
                      )}
                      {err.user_agent && (
                        <div className="truncate max-w-sm text-[11px]">
                          Device: {err.user_agent}
                        </div>
                      )}
                    </div>

                    {/* Stack trace toggle */}
                    {err.stack_trace && (
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => setExpandedStack((prev) => ({ ...prev, [err.id]: !isExpanded }))}
                          className="text-[11px] font-mono text-primary hover:underline"
                        >
                          {isExpanded ? "Hide Trace ↑" : "Inspect Stack Trace ↓"}
                        </button>
                        {isExpanded && (
                          <pre className="mt-2 p-3 bg-muted/70 rounded font-mono text-[11px] text-muted-foreground overflow-x-auto whitespace-pre-wrap max-h-48 border border-border">
                            {err.stack_trace}
                          </pre>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="sm:text-right shrink-0">
                    {err.is_resolved ? (
                      <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-emerald-500">
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                        Resolved
                      </span>
                    ) : (
                      <button
                        onClick={() => handleResolve(err.id)}
                        disabled={isPending}
                        className="px-3 py-1.5 text-xs font-semibold border border-border rounded-md hover:bg-muted text-foreground transition-colors"
                      >
                        Mark Resolved
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
