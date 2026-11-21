"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CustomerSegment,
  CohortAnalytics,
  ConditionField,
  ConditionOperator,
  SegmentRuleTree,
} from "@/lib/apps/cohort/service";
import {
  createSegmentAction,
  updateSegmentAction,
  recomputeSegmentAction,
} from "./actions";

interface CohortViewProps {
  storeId: string;
  initialAnalytics: CohortAnalytics;
  templates: Array<{
    name: string;
    description: string;
    rfm_category: string;
    rules: SegmentRuleTree;
  }>;
}

export function CohortView({
  storeId,
  initialAnalytics,
  templates,
}: CohortViewProps) {
  const [analytics, setAnalytics] = useState<CohortAnalytics>(initialAnalytics);
  const [segments, setSegments] = useState<CustomerSegment[]>(initialAnalytics.segments);
  const [activeTab, setActiveTab] = useState<"segments" | "templates" | "builder">("segments");
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Builder state
  const [builderName, setBuilderName] = useState("");
  const [builderDescription, setBuilderDescription] = useState("");
  const [conjunction, setConjunction] = useState<"AND" | "OR">("AND");
  const [conditions, setConditions] = useState<
    Array<{ field: ConditionField; operator: ConditionOperator; value: any }>
  >([
    { field: "order_count", operator: "greater_than_or_equal", value: 2 },
    { field: "total_spend_cents", operator: "greater_than_or_equal", value: 10000 },
  ]);

  const handleCreateCustomSegment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!builderName.trim()) {
      alert("Please provide a segment name.");
      return;
    }

    setSaving(true);
    setStatusMessage(null);
    const res = await createSegmentAction(storeId, {
      name: builderName,
      description: builderDescription.trim() || null,
      rules: {
        conjunction,
        conditions,
      },
    });
    setSaving(false);

    if (res.success && res.segment) {
      setSegments([res.segment, ...segments]);
      setBuilderName("");
      setBuilderDescription("");
      setStatusMessage("Segment created successfully.");
      setActiveTab("segments");
    } else {
      setStatusMessage("Failed to create segment: " + (res.error || "Unknown error"));
    }
  };

  const handleInstallTemplate = async (tmpl: typeof templates[0]) => {
    setSaving(true);
    setStatusMessage(null);
    const res = await createSegmentAction(storeId, {
      name: tmpl.name,
      description: tmpl.description,
      rfmCategory: tmpl.rfm_category as any,
      rules: tmpl.rules,
    });
    setSaving(false);

    if (res.success && res.segment) {
      setSegments([res.segment, ...segments]);
      setStatusMessage(`Template "${tmpl.name}" added to segments.`);
      setActiveTab("segments");
    } else {
      setStatusMessage("Failed to add template: " + (res.error || "Unknown error"));
    }
  };

  const handleRecompute = async (segmentId: string) => {
    setSaving(true);
    setStatusMessage("Recomputing segment memberships...");
    const res = await recomputeSegmentAction(storeId, segmentId);
    setSaving(false);

    if (res.success) {
      setSegments(
        segments.map((s) =>
          s.id === segmentId
            ? { ...s, member_count: res.memberCount, last_computed_at: new Date().toISOString() }
            : s
        )
      );
      setStatusMessage(`Recomputed: ${res.memberCount} qualifying customers (Snapshot v${res.snapshotVersion}).`);
    } else {
      setStatusMessage("Failed to recompute: " + (res.error || "Unknown error"));
    }
  };

  const handleToggleStatus = async (segment: CustomerSegment) => {
    const nextStatus = segment.status === "active" ? "paused" : "active";
    setSaving(true);
    const res = await updateSegmentAction(storeId, segment.id, { status: nextStatus });
    setSaving(false);

    if (res.success && res.segment) {
      setSegments(segments.map((s) => (s.id === segment.id ? res.segment! : s)));
      setStatusMessage(`Segment status changed to ${nextStatus}.`);
    } else {
      setStatusMessage("Failed to update status: " + (res.error || "Unknown error"));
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
            <span className="text-xs text-[#292923] font-medium">Cohort</span>
          </div>
          <h1 className="text-xl font-semibold text-[#292923] mt-1 tracking-tight">
            Cohort
          </h1>
          <p className="text-xs text-[#68665D] mt-0.5">
            Customer segmentation, behavioral RFM lifecycle groups, and rule snapshots.
          </p>
        </div>

        <Link
          href="/dashboard/apps/cohort"
          className="text-xs text-[#68665D] hover:text-[#292923] transition-colors self-start"
        >
          App details
        </Link>
      </div>

      {statusMessage && (
        <div className="py-2 px-3 text-xs border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]">
          {statusMessage}
        </div>
      )}

      {/* Horizontal Metric Ledger */}
      <div className="py-2.5 px-4 bg-[#FFFEFA] border border-[#E7E3D8] flex flex-wrap items-center gap-6 text-xs">
        <div>
          <span className="text-[#68665D]">Active segments: </span>
          <span className="font-semibold text-[#292923]">
            {segments.filter((s) => s.status === "active").length}
          </span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Segmented members: </span>
          <span className="font-semibold text-[#292923]">
            {analytics.totalSegmentedMembers.toLocaleString()}
          </span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">RFM models tracked: </span>
          <span className="font-semibold text-[#292923]">
            {Object.keys(analytics.rfmBreakdown).length}
          </span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Snapshot strategy: </span>
          <span className="font-medium text-[#292923]">Deterministic versioning</span>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="border-b border-[#E7E3D8] flex items-center gap-6 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab("segments")}
          className={`pb-2.5 transition-colors ${
            activeTab === "segments"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Customer segments ({segments.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("templates")}
          className={`pb-2.5 transition-colors ${
            activeTab === "templates"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          RFM templates ({templates.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("builder")}
          className={`pb-2.5 transition-colors ${
            activeTab === "builder"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Rule builder
        </button>
      </div>

      {/* Tab: Segments List */}
      {activeTab === "segments" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#68665D]">
              Query-backed audience rules evaluated against customer purchase and spend history.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("builder")}
              className="px-3 py-1.5 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors"
            >
              New segment
            </button>
          </div>

          <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
            {segments.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#68665D]">
                No customer segments created yet. Select an RFM template or use the rule builder.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                    <th className="py-2.5 px-4 font-medium">Segment</th>
                    <th className="py-2.5 px-4 font-medium">RFM category</th>
                    <th className="py-2.5 px-4 font-medium">Conditions</th>
                    <th className="py-2.5 px-4 font-medium text-right">Members</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E3D8]">
                  {segments.map((seg) => (
                    <tr key={seg.id} className="hover:bg-[#F7F5EE]/40 transition-colors">
                      <td className="py-3 px-4 font-medium text-[#292923]">
                        <div>{seg.name}</div>
                        {seg.description && (
                          <div className="text-[11px] text-[#68665D] mt-0.5">{seg.description}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#68665D] font-mono text-[11px] capitalize">
                        {seg.rfm_category ? seg.rfm_category.replace(/_/g, " ") : "Custom"}
                      </td>
                      <td className="py-3 px-4 text-[#68665D] font-mono text-[11px]">
                        {seg.rules.conjunction} ({seg.rules.conditions?.length || 0} rules)
                      </td>
                      <td className="py-3 px-4 text-right font-medium text-[#292923]">
                        {seg.member_count.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 capitalize text-[#292923]">
                        {seg.status}
                      </td>
                      <td className="py-3 px-4 text-right space-x-3">
                        <button
                          type="button"
                          onClick={() => handleRecompute(seg.id)}
                          disabled={saving}
                          className="text-xs text-[#68665D] hover:text-[#292923] underline"
                        >
                          Recompute
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(seg)}
                          disabled={saving}
                          className="text-xs text-[#68665D] hover:text-[#292923] underline"
                        >
                          {seg.status === "active" ? "Pause" : "Activate"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Tab: RFM Templates */}
      {activeTab === "templates" && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                <th className="py-2.5 px-4 font-medium">Template</th>
                <th className="py-2.5 px-4 font-medium">RFM category</th>
                <th className="py-2.5 px-4 font-medium">Behavioral definition</th>
                <th className="py-2.5 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E3D8]">
              {templates.map((tmpl) => (
                <tr key={tmpl.name} className="hover:bg-[#F7F5EE]/40 transition-colors">
                  <td className="py-3 px-4 font-medium text-[#292923]">{tmpl.name}</td>
                  <td className="py-3 px-4 text-[#68665D] font-mono text-[11px] capitalize">
                    {tmpl.rfm_category.replace(/_/g, " ")}
                  </td>
                  <td className="py-3 px-4 text-[#68665D]">{tmpl.description}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleInstallTemplate(tmpl)}
                      disabled={saving}
                      className="px-3 py-1 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
                    >
                      Use template
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab: Custom Rule Builder */}
      {activeTab === "builder" && (
        <form onSubmit={handleCreateCustomSegment} className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-4 max-w-2xl text-xs">
          <div className="border-b border-[#E7E3D8] pb-2">
            <h2 className="text-xs font-semibold text-[#292923]">Custom segment definition</h2>
            <p className="text-xs text-[#68665D] mt-0.5">
              Build custom boolean rule trees based on spend thresholds, order frequency, and recency.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292923] mb-1">Segment name</label>
            <input
              type="text"
              placeholder="e.g. VIP Repeat Buyers"
              value={builderName}
              onChange={(e) => setBuilderName(e.target.value)}
              className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292923] mb-1">Description (optional)</label>
            <input
              type="text"
              placeholder="e.g. Customers with multiple orders and high lifetime spend"
              value={builderDescription}
              onChange={(e) => setBuilderDescription(e.target.value)}
              className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292923] mb-1">Match logic</label>
            <select
              value={conjunction}
              onChange={(e) => setConjunction(e.target.value as any)}
              className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
            >
              <option value="AND">AND (Must match all conditions)</option>
              <option value="OR">OR (Matches any condition)</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#292923]">Rule conditions</label>
            {conditions.map((cond, idx) => (
              <div key={idx} className="flex gap-2 items-center">
                <select
                  value={cond.field}
                  onChange={(e) => {
                    const updated = [...conditions];
                    updated[idx].field = e.target.value as any;
                    setConditions(updated);
                  }}
                  className="px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923] flex-1 text-xs"
                >
                  <option value="order_count">Order count</option>
                  <option value="total_spend_cents">Total spend (cents)</option>
                  <option value="last_order_days_ago">Days since last order</option>
                  <option value="avg_order_value_cents">Avg order value (cents)</option>
                </select>
                <select
                  value={cond.operator}
                  onChange={(e) => {
                    const updated = [...conditions];
                    updated[idx].operator = e.target.value as any;
                    setConditions(updated);
                  }}
                  className="px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923] flex-1 text-xs"
                >
                  <option value="greater_than_or_equal">&gt;=</option>
                  <option value="less_than_or_equal">&lt;=</option>
                  <option value="equals">=</option>
                  <option value="greater_than">&gt;</option>
                  <option value="less_than">&lt;</option>
                </select>
                <input
                  type="number"
                  value={cond.value}
                  onChange={(e) => {
                    const updated = [...conditions];
                    updated[idx].value = parseInt(e.target.value, 10) || 0;
                    setConditions(updated);
                  }}
                  className="w-24 px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923] text-xs font-mono"
                />
                {conditions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setConditions(conditions.filter((_, i) => i !== idx))}
                    className="text-xs text-[#68665D] hover:text-red-700 px-2"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setConditions([
                  ...conditions,
                  { field: "total_spend_cents", operator: "greater_than_or_equal", value: 5000 },
                ])
              }
              className="text-xs text-[#68665D] hover:text-[#292923] underline pt-1 block"
            >
              + Add condition
            </button>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E7E3D8]">
            <button
              type="button"
              onClick={() => setActiveTab("segments")}
              className="px-3 py-1.5 border border-[#E7E3D8] text-xs text-[#292923] hover:bg-[#F7F5EE] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
            >
              {saving ? "Creating..." : "Save custom segment"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
