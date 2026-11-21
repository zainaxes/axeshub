"use client";

import { useState, useTransition } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { StoreError } from "@/lib/types";
import { confirmDialog } from "@/components/ui/feedback";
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
    const ok = await confirmDialog({
      title: "Mark all incidents resolved",
      message: "Are you sure you want to mark all filtered incidents as resolved?",
      confirmLabel: "Mark resolved",
    });
    if (!ok) return;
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
          <h1 className="text-xl font-semibold tracking-tight text-[#000000]">Store health &amp; error monitor</h1>
          <p className="text-xs text-black mt-0.5">
            Incident stream and runtime telemetry across all client storefronts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => handleFilterChange(selectedStore, selectedSeverity, unresolvedOnly)}
            disabled={isPending}
            className="h-8 flex items-center gap-1.5 px-3 text-xs font-medium border border-[#E5E5E5] bg-white text-[#000000] rounded-lg hover:bg-white transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isPending ? "animate-spin" : ""}`} strokeWidth={1.5} />
            Refresh
          </button>

          {stats.unresolvedCount > 0 && (
            <button
              onClick={handleResolveAll}
              disabled={isPending}
              className="h-8 flex items-center gap-1.5 px-3 text-xs font-medium bg-black text-white rounded-lg hover:bg-neutral-800 transition-colors"
            >
              Resolve all
            </button>
          )}
        </div>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* System Health Score */}
        <div className="border border-[#E5E5E5] rounded-xl p-4 bg-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-black">Health index</span>
            <ShieldCheck className="w-4 h-4 text-black" strokeWidth={1.5} />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono text-[#000000] tabular-nums">{stats.healthScore}%</span>
            <span className="text-xs text-black">
              {stats.healthScore >= 95 ? "Optimal" : stats.healthScore >= 80 ? "Attention needed" : "Degraded"}
            </span>
          </div>
        </div>

        {/* Critical Incidents */}
        <div className="border border-[#E5E5E5] rounded-xl p-4 bg-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-black">Critical failures</span>
            <span className={`w-2 h-2 rounded-full ${stats.criticalCount > 0 ? "bg-[#b91c1c]" : "bg-black text-white"}`} />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className={`text-2xl font-semibold font-mono tabular-nums ${stats.criticalCount > 0 ? "text-[#7f1d1d]" : "text-[#000000]"}`}>
              {stats.criticalCount}
            </span>
            <span className="text-xs text-black">unresolved criticals</span>
          </div>
        </div>

        {/* 24h Incident Volume */}
        <div className="border border-[#E5E5E5] rounded-xl p-4 bg-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-black">24h incidents</span>
            <Activity className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono text-[#000000] tabular-nums">{stats.total24h}</span>
            <span className="text-xs text-black">across all stores</span>
          </div>
        </div>

        {/* Affected Stores */}
        <div className="border border-[#E5E5E5] rounded-xl p-4 bg-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-black">Affected stores</span>
            <Building2 className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono text-[#000000] tabular-nums">{stats.affectedStoresCount}</span>
            <span className="text-xs text-black tabular-nums">of {stores.length} registered</span>
          </div>
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="flex flex-col lg:flex-row gap-3 items-start lg:items-center justify-between border border-[#E5E5E5] p-3 rounded-xl bg-white">
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          {/* Store selector */}
          <select
            value={selectedStore}
            onChange={(e) => {
              const val = e.target.value;
              setSelectedStore(val);
              handleFilterChange(val, selectedSeverity, unresolvedOnly);
            }}
            className="h-8 text-xs border border-[#E5E5E5] bg-white text-[#000000] px-3 rounded-lg focus:outline-none focus:border-black font-mono"
          >
            <option value="all">All client stores</option>
            {stores.map((s) => (
              <option key={s.id} value={s.slug}>
                {s.name} ({s.slug})
              </option>
            ))}
          </select>

          {/* Severity tabs */}
          <div className="flex items-center border border-[#E5E5E5] rounded-lg overflow-hidden bg-[#FAFAFA]">
            {["all", "critical", "warning", "info"].map((sev) => (
              <button
                key={sev}
                onClick={() => {
                  setSelectedSeverity(sev);
                  handleFilterChange(selectedStore, sev, unresolvedOnly);
                }}
                className={`h-8 px-3 text-xs font-medium capitalize transition-colors ${
                  selectedSeverity === sev
                    ? "bg-black text-white"
                    : "text-black hover:text-[#000000]"
                }`}
              >
                {sev}
              </button>
            ))}
          </div>

          {/* Unresolved only toggle */}
          <label className="flex items-center gap-2 text-xs font-medium text-black cursor-pointer select-none">
            <input
              type="checkbox"
              checked={unresolvedOnly}
              onChange={(e) => {
                const checked = e.target.checked;
                setUnresolvedOnly(checked);
                handleFilterChange(selectedStore, selectedSeverity, checked);
              }}
              className="rounded border-[#E5E5E5] accent-black"
            />
            Unresolved only
          </label>
        </div>

        {/* Search query */}
        <div className="w-full lg:w-64">
          <input
            type="text"
            placeholder="Search error message or URL..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-8 text-xs border border-[#E5E5E5] bg-white text-[#000000] placeholder:text-[#A3A3A3] px-3 rounded-lg focus:outline-none focus:border-black font-mono"
          />
        </div>
      </div>

      {/* Error incident stream */}
      <div className="space-y-3">
        {filteredErrors.length === 0 ? (
          <div className="border border-[#E5E5E5] rounded-xl p-12 text-center bg-white">
            <ShieldCheck className="w-10 h-10 text-black mx-auto mb-3" strokeWidth={1.5} />
            <h2 className="text-sm font-semibold text-[#000000]">Zero incidents reported</h2>
            <p className="text-xs text-black mt-1 max-w-sm mx-auto leading-relaxed">
              Monitored stores are running without unresolved runtime exceptions or checkout failures.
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
                className={`border rounded-xl p-4 transition-colors bg-white ${
                  err.is_resolved
                    ? "border-[#E5E5E5] opacity-65"
                    : isCritical
                    ? "border-[#E5E5E5] bg-[#F5F5F5]"
                    : "border-[#E5E5E5]"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5 flex-1">
                    {/* Tags row */}
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {/* Severity pill */}
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono font-medium text-[11px] capitalize border ${
                          isCritical
                            ? "bg-[#F5F5F5] text-[#7f1d1d] border-[#E5E5E5]"
                            : isWarning
                            ? "bg-[#F5F5F5] text-black border-[#E5E5E5]"
                            : "bg-white text-[#000000] border-[#E5E5E5]"
                        }`}
                      >
                        {isCritical ? (
                          <AlertCircle className="w-3 h-3" strokeWidth={1.5} />
                        ) : (
                          <AlertTriangle className="w-3 h-3" strokeWidth={1.5} />
                        )}
                        {err.severity}
                      </span>

                      {/* Store pill */}
                      <span className="px-2 py-0.5 rounded-md bg-white border border-[#E5E5E5] font-mono font-medium text-[11px] text-[#000000]">
                        {err.store_name || err.store_slug}
                      </span>

                      {/* Error type */}
                      <span className="font-mono text-[11px] text-black">
                        [{err.error_type}]
                      </span>

                      {/* Timestamp */}
                      <span className="text-[11px] text-[#737373] ml-auto sm:ml-0 font-mono tabular-nums">
                        {new Date(err.created_at).toLocaleString()}
                      </span>
                    </div>

                    {/* Error message */}
                    <div className="font-mono text-sm font-medium text-[#000000] break-words pt-1">
                      {err.message}
                    </div>

                    {/* URL and User Agent context */}
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-black font-mono pt-1">
                      {err.page_url && (
                        <div className="flex items-center gap-1 truncate max-w-md">
                          <span>URL:</span>
                          <span className="text-[#000000] truncate">{err.page_url}</span>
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
                          className="inline-flex items-center gap-1 text-[11px] font-mono text-[#000000] font-medium hover:underline"
                        >
                          {isExpanded ? (
                            <>
                              <span>Hide trace</span>
                              <ChevronUp className="w-3 h-3" strokeWidth={1.5} />
                            </>
                          ) : (
                            <>
                              <span>Inspect stack trace</span>
                              <ChevronDown className="w-3 h-3" strokeWidth={1.5} />
                            </>
                          )}
                        </button>
                        {isExpanded && (
                          <pre className="mt-2 p-3 bg-[#FAFAFA] rounded-lg font-mono text-[11px] text-black overflow-x-auto whitespace-pre-wrap max-h-48 border border-[#E5E5E5]">
                            {err.stack_trace}
                          </pre>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="sm:text-right shrink-0">
                    {err.is_resolved ? (
                      <span className="inline-flex items-center gap-1 text-xs font-mono font-medium text-black">
                        <Check className="w-3.5 h-3.5 text-black" strokeWidth={1.5} />
                        Resolved
                      </span>
                    ) : (
                      <button
                        onClick={() => handleResolve(err.id)}
                        disabled={isPending}
                        className="h-8 px-3 text-xs font-medium border border-[#E5E5E5] bg-white rounded-lg hover:bg-white text-[#000000] transition-colors"
                      >
                        Mark resolved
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
