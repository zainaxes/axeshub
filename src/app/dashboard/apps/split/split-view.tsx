"use client";

import React, { useState } from "react";
import Link from "next/link";
import { SplitExperiment, ExperimentResults } from "@/lib/apps/split/service";
import {
  createSplitExperimentAction,
  getSplitExperimentResultsAction,
  updateSplitExperimentStatusAction,
} from "./actions";

interface SplitViewProps {
  storeId: string;
  initialExperiments: SplitExperiment[];
  initialResults?: ExperimentResults | null;
}

export function SplitView({ storeId, initialExperiments, initialResults }: SplitViewProps) {
  const [experiments, setExperiments] = useState<SplitExperiment[]>(initialExperiments);
  const [selectedExpId, setSelectedExpId] = useState<string | null>(
    initialExperiments.length > 0 ? initialExperiments[0].id : null
  );
  const [results, setResults] = useState<ExperimentResults | null>(initialResults || null);
  const [loadingResults, setLoadingResults] = useState(false);

  // New Experiment Modal
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState("");
  const [hypothesis, setHypothesis] = useState("");
  const [pageType, setPageType] = useState<"home" | "product" | "cart" | "custom">("home");
  const [controlHeadline, setControlHeadline] = useState("Experience Timeless Craft");
  const [variantHeadline, setVariantHeadline] = useState("Elevate Your Daily Rituals");
  const [trafficSplit, setTrafficSplit] = useState(50);

  // Fetch results when experiment changes
  React.useEffect(() => {
    if (!selectedExpId) {
      setResults(null);
      return;
    }

    let isMounted = true;
    setLoadingResults(true);
    getSplitExperimentResultsAction(storeId, selectedExpId).then((res) => {
      if (!isMounted) return;
      setLoadingResults(false);
      if (res.success && res.results) {
        setResults(res.results);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [storeId, selectedExpId]);

  const activeExp = experiments.find((e) => e.id === selectedExpId);

  const handleStatusChange = async (newStatus: "draft" | "running" | "paused" | "completed") => {
    if (!selectedExpId) return;
    const res = await updateSplitExperimentStatusAction(storeId, selectedExpId, newStatus);
    if (res.success) {
      setExperiments((prev) =>
        prev.map((e) => (e.id === selectedExpId ? { ...e, status: newStatus } : e))
      );
      if (results) {
        setResults({
          ...results,
          experiment: { ...results.experiment, status: newStatus },
        });
      }
    } else {
      alert(res.error || "Failed to update status");
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const res = await createSplitExperimentAction({
      storeId,
      name: name.trim(),
      hypothesis: hypothesis.trim(),
      targetPageType: pageType,
      primaryMetric: "conversion_rate",
      variants: [
        {
          variantKey: "control",
          name: "Control (Default)",
          trafficWeight: 100 - trafficSplit,
          payload: { headline: controlHeadline },
        },
        {
          variantKey: "variant_b",
          name: "Variant B",
          trafficWeight: trafficSplit,
          payload: { headline: variantHeadline },
        },
      ],
    });

    if (res.success && res.experiment) {
      setExperiments((prev) => [res.experiment!, ...prev]);
      setSelectedExpId(res.experiment.id);
      setShowModal(false);
      setName("");
      setHypothesis("");
    } else {
      alert(res.error || "Failed to create experiment");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-4 pb-4 border-b border-[#E7E3D8]">
        <div>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/apps"
              className="text-xs text-[#68665D] hover:text-[#292923] transition-colors"
            >
              Apps
            </Link>
            <span className="text-xs text-[#E7E3D8]">/</span>
            <span className="text-xs text-[#292923] font-medium">Split</span>
          </div>
          <h1 className="text-xl font-semibold text-[#292923] mt-1 tracking-tight">
            Split
          </h1>
          <p className="text-xs text-[#68665D] mt-0.5">
            Deterministic visitor traffic bucketing, A/B experiments, and statistical significance tracking.
          </p>
        </div>

        <div className="flex items-center gap-4 self-start">
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="px-3 py-1.5 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors"
          >
            New experiment
          </button>
          <Link
            href="/dashboard/apps/split"
            className="text-xs text-[#68665D] hover:text-[#292923] transition-colors"
          >
            App details
          </Link>
        </div>
      </div>

      {/* Horizontal Metric Ledger */}
      <div className="py-2.5 px-4 bg-[#FFFEFA] border border-[#E7E3D8] flex flex-wrap items-center gap-6 text-xs">
        <div>
          <span className="text-[#68665D]">Total experiments: </span>
          <span className="font-semibold text-[#292923]">{experiments.length}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Running: </span>
          <span className="font-semibold text-[#292923]">
            {experiments.filter((e) => e.status === "running").length}
          </span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Exposures recorded: </span>
          <span className="font-semibold text-[#292923]">{results?.totalExposures || 0}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Conversions: </span>
          <span className="font-medium text-[#292923]">{results?.totalConversions || 0}</span>
        </div>
      </div>

      {/* Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* Left column: Experiment List */}
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 border-b border-[#E7E3D8] bg-[#F7F5EE]">
            <h2 className="text-xs font-medium text-[#292923]">
              Experiments ({experiments.length})
            </h2>
          </div>

          <div className="divide-y divide-[#E7E3D8] overflow-y-auto max-h-[500px]">
            {experiments.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#68665D]">No experiments created yet.</div>
            ) : (
              experiments.map((exp) => {
                const isSelected = exp.id === selectedExpId;
                return (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => setSelectedExpId(exp.id)}
                    className={`w-full text-left p-3 text-xs transition-colors ${
                      isSelected ? "bg-[#F7F5EE]" : "hover:bg-[#F7F5EE]/40"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-[#292923] truncate">{exp.name}</span>
                      <span className="text-[10px] uppercase font-mono text-[#68665D]">
                        {exp.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#68665D] capitalize">
                      {exp.target_page_type} page
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right 3 columns: Active Experiment Details & Results */}
        <div className="lg:col-span-3 space-y-4">
          {activeExp && results ? (
            <>
              {/* Active Header & Actions */}
              <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <h2 className="text-sm font-semibold text-[#292923]">{activeExp.name}</h2>
                      <span className="text-[11px] text-[#68665D] capitalize">
                        ({activeExp.status})
                      </span>
                    </div>
                    {activeExp.hypothesis && (
                      <p className="text-xs text-[#68665D] italic">&ldquo;{activeExp.hypothesis}&rdquo;</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {activeExp.status !== "running" && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange("running")}
                        className="px-3 py-1.5 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors"
                      >
                        Start test
                      </button>
                    )}
                    {activeExp.status === "running" && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange("paused")}
                        className="px-3 py-1.5 border border-[#E7E3D8] text-[#292923] text-xs font-medium hover:bg-[#F7F5EE] transition-colors"
                      >
                        Pause test
                      </button>
                    )}
                  </div>
                </div>

                {/* SRM Warning */}
                {results.srmWarning && (
                  <div className="p-3 border border-red-300 bg-red-50 text-xs text-red-800">
                    Sample Ratio Mismatch (SRM) detected (p &lt; 0.001). Traffic is not dividing as allocated. Check bot filtering or proxy caches.
                  </div>
                )}

                {/* Statistical Summary */}
                <div className="p-3 bg-[#F7F5EE] border border-[#E7E3D8] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-[#292923] font-medium">
                    {results.statisticallySignificant
                      ? `Winner detected: ${results.recommendedWinner} with ${results.confidencePercent}% confidence.`
                      : "Sample size collecting. No statistically significant winner yet."}
                  </span>
                  <span className="text-[11px] text-[#68665D] font-mono">
                    {results.totalExposures} total exposures · {results.totalConversions} conversions
                  </span>
                </div>
              </div>

              {/* Variant Comparison Specimen Table */}
              <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                      <th className="py-2.5 px-4 font-medium">Variant</th>
                      <th className="py-2.5 px-4 font-medium">Split weight</th>
                      <th className="py-2.5 px-4 font-medium text-right">Visitors (Exposures)</th>
                      <th className="py-2.5 px-4 font-medium text-right">Conversions</th>
                      <th className="py-2.5 px-4 font-medium text-right">Conversion rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E3D8]">
                    {results.variants.map((v) => {
                      const isControl = v.variantKey === "control";
                      return (
                        <tr key={v.variantId} className="hover:bg-[#F7F5EE]/40 transition-colors">
                          <td className="py-3 px-4 font-medium text-[#292923]">
                            <div>{v.name}</div>
                            <span className="text-[10px] font-mono text-[#68665D]">
                              {isControl ? "Control / Baseline" : "Alternative Variant"}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-[#68665D]">{v.trafficWeight}%</td>
                          <td className="py-3 px-4 text-right font-mono text-[#292923]">{v.exposures.toLocaleString()}</td>
                          <td className="py-3 px-4 text-right font-mono text-[#292923]">{v.conversions.toLocaleString()}</td>
                          <td className="py-3 px-4 text-right font-mono font-medium text-[#292923]">
                            {v.conversionRatePercent}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="p-12 text-center border border-[#E7E3D8] bg-[#FFFEFA] text-xs text-[#68665D]">
              Select or create an experiment to see live metrics.
            </div>
          )}
        </div>
      </div>

      {/* Modal: New Experiment */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-[#FFFEFA] border border-[#E7E3D8] max-w-lg w-full p-6 space-y-4 text-xs">
            <div className="border-b border-[#E7E3D8] pb-2">
              <h2 className="text-xs font-semibold text-[#292923]">Create A/B experiment</h2>
              <p className="text-xs text-[#68665D] mt-0.5">
                Deterministic hash bucketing partitions visitors safely without cookie drift.
              </p>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#292923] mb-1">Experiment name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Hero Headline Value Proposition Test"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FFFEFA] border border-[#E7E3D8] text-[#292923]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#292923] mb-1">Hypothesis</label>
                <input
                  type="text"
                  placeholder="e.g. Action-oriented headline increases add-to-cart by 15%"
                  value={hypothesis}
                  onChange={(e) => setHypothesis(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FFFEFA] border border-[#E7E3D8] text-[#292923]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#292923] mb-1">Target page</label>
                <select
                  value={pageType}
                  onChange={(e) => setPageType(e.target.value as any)}
                  className="w-full px-3 py-2 bg-[#FFFEFA] border border-[#E7E3D8] text-[#292923]"
                >
                  <option value="home">Home Page</option>
                  <option value="product">Product Page</option>
                  <option value="cart">Cart Page</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-xs font-medium text-[#292923] mb-1">Control headline</label>
                  <input
                    type="text"
                    value={controlHeadline}
                    onChange={(e) => setControlHeadline(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FFFEFA] border border-[#E7E3D8] text-[#292923]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#292923] mb-1">Variant B headline</label>
                  <input
                    type="text"
                    value={variantHeadline}
                    onChange={(e) => setVariantHeadline(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FFFEFA] border border-[#E7E3D8] text-[#292923]"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[#68665D] mb-1">
                  <span>Traffic allocation</span>
                  <span>{100 - trafficSplit}% Control / {trafficSplit}% Variant B</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="90"
                  value={trafficSplit}
                  onChange={(e) => setTrafficSplit(Number(e.target.value))}
                  className="w-full accent-[#292923]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E7E3D8]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-3 py-1.5 border border-[#E7E3D8] text-[#68665D] hover:bg-[#F7F5EE]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-[#292923] text-[#FFFEFA] hover:bg-[#3D3C35] font-medium"
                >
                  Create experiment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
