"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Workflow,
  FlowAnalytics,
} from "@/lib/apps/flow/service";
import {
  createWorkflowAction,
  updateWorkflowAction,
  testTriggerWorkflowAction,
} from "./actions";

interface FlowViewProps {
  storeId: string;
  initialWorkflows: Workflow[];
  initialAnalytics: FlowAnalytics;
  templates: Array<{
    name: string;
    description: string;
    triggerEvent: string;
    nodes: any[];
    edges: any[];
  }>;
}

export function FlowView({
  storeId,
  initialWorkflows,
  initialAnalytics,
  templates,
}: FlowViewProps) {
  const [workflows, setWorkflows] = useState<Workflow[]>(initialWorkflows);
  const [analytics, setAnalytics] = useState<FlowAnalytics>(initialAnalytics);
  const [activeTab, setActiveTab] = useState<"workflows" | "templates" | "logs" | "create">("workflows");
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // New workflow creation
  const [wfName, setWfName] = useState("");
  const [wfDescription, setWfDescription] = useState("");
  const [wfTrigger, setWfTrigger] = useState("order.paid");

  const handleCreateWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wfName.trim()) {
      alert("Please provide workflow name.");
      return;
    }

    setSaving(true);
    setStatusMessage(null);
    const res = await createWorkflowAction(storeId, {
      name: wfName,
      description: wfDescription.trim() || null,
      triggerEvent: wfTrigger,
    });
    setSaving(false);

    if (res.success && res.workflow) {
      setWorkflows([res.workflow, ...workflows]);
      setWfName("");
      setWfDescription("");
      setStatusMessage("Workflow created successfully.");
      setActiveTab("workflows");
    } else {
      setStatusMessage("Failed to create workflow: " + (res.error || "Unknown error"));
    }
  };

  const handleInstallTemplate = async (tmpl: typeof templates[0]) => {
    setSaving(true);
    setStatusMessage(null);
    const res = await createWorkflowAction(storeId, {
      name: tmpl.name,
      description: tmpl.description,
      triggerEvent: tmpl.triggerEvent,
      nodes: tmpl.nodes,
      edges: tmpl.edges,
    });
    setSaving(false);

    if (res.success && res.workflow) {
      setWorkflows([res.workflow, ...workflows]);
      setStatusMessage(`Template "${tmpl.name}" installed successfully.`);
      setActiveTab("workflows");
    } else {
      setStatusMessage("Failed to install template: " + (res.error || "Unknown error"));
    }
  };

  const handleTestTrigger = async (workflow: Workflow) => {
    setSaving(true);
    setStatusMessage(`Simulating trigger for ${workflow.name}...`);
    const testPayload = {
      order_id: "test-order-999",
      order_total_cents: 15000,
      customer_email: "vip@axes.local",
    };

    const res = await testTriggerWorkflowAction(storeId, workflow.id, testPayload);
    setSaving(false);

    if (res.success) {
      setStatusMessage(
        `Simulation finished: ${res.executedStepsCount} graph steps executed, ${res.actionsDispatched?.length || 0} automated actions dispatched.`
      );
    } else {
      setStatusMessage("Simulation failed: " + (res.error || "Unknown error"));
    }
  };

  const handleToggleStatus = async (wf: Workflow) => {
    const nextStatus = wf.status === "active" ? "paused" : "active";
    setSaving(true);
    const res = await updateWorkflowAction(storeId, wf.id, { status: nextStatus });
    setSaving(false);

    if (res.success && res.workflow) {
      setWorkflows(workflows.map((w) => (w.id === wf.id ? res.workflow! : w)));
      setStatusMessage(`Workflow is now ${nextStatus}.`);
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
            <span className="text-xs text-[#292923] font-medium">Flow</span>
          </div>
          <h1 className="text-xl font-semibold text-[#292923] mt-1 tracking-tight">
            Flow
          </h1>
          <p className="text-xs text-[#68665D] mt-0.5">
            Event-driven customer automation, graph-directed workflows, and cycle-protected execution.
          </p>
        </div>

        <Link
          href="/dashboard/apps/flow"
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
          <span className="text-[#68665D]">Active workflows: </span>
          <span className="font-semibold text-[#292923]">{analytics.activeWorkflowsCount}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Total enrollments: </span>
          <span className="font-semibold text-[#292923]">{analytics.totalEnrollmentsCount}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Completed: </span>
          <span className="font-semibold text-[#292923]">{analytics.completedEnrollmentsCount}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Cycle &amp; loop protection: </span>
          <span className="font-medium text-[#292923]">Enforced (Max 50 steps)</span>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="border-b border-[#E7E3D8] flex items-center gap-6 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab("workflows")}
          className={`pb-2.5 transition-colors ${
            activeTab === "workflows"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Active workflows ({workflows.length})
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
          Pre-built templates ({templates.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("logs")}
          className={`pb-2.5 transition-colors ${
            activeTab === "logs"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Execution history ({analytics.recentStepRuns.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("create")}
          className={`pb-2.5 transition-colors ${
            activeTab === "create"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Workflow builder
        </button>
      </div>

      {/* Tab: Workflows List */}
      {activeTab === "workflows" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#68665D]">
              Event listeners running automated conditional graphs upon store domain events.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("create")}
              className="px-3 py-1.5 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors"
            >
              New flow
            </button>
          </div>

          <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
            {workflows.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#68665D]">
                No workflows active. Choose a template or create your first workflow.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                    <th className="py-2.5 px-4 font-medium">Workflow name</th>
                    <th className="py-2.5 px-4 font-medium">Trigger event</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Simulation</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E3D8]">
                  {workflows.map((wf) => (
                    <tr key={wf.id} className="hover:bg-[#F7F5EE]/40 transition-colors">
                      <td className="py-3 px-4 font-medium text-[#292923]">
                        <div>{wf.name}</div>
                        {wf.description && (
                          <div className="text-[11px] text-[#68665D] mt-0.5">{wf.description}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#68665D]">
                        {wf.trigger_event}
                      </td>
                      <td className="py-3 px-4 capitalize text-[#292923]">
                        {wf.status}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleTestTrigger(wf)}
                          disabled={saving}
                          className="px-2.5 py-1 border border-[#E7E3D8] text-xs text-[#292923] hover:bg-[#F7F5EE] transition-colors"
                        >
                          Simulate event
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(wf)}
                          disabled={saving}
                          className="text-xs text-[#68665D] hover:text-[#292923] underline"
                        >
                          {wf.status === "active" ? "Pause" : "Activate"}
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

      {/* Tab: Templates */}
      {activeTab === "templates" && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                <th className="py-2.5 px-4 font-medium">Template name</th>
                <th className="py-2.5 px-4 font-medium">Trigger event</th>
                <th className="py-2.5 px-4 font-medium">Workflow behavior</th>
                <th className="py-2.5 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E3D8]">
              {templates.map((tmpl) => (
                <tr key={tmpl.name} className="hover:bg-[#F7F5EE]/40 transition-colors">
                  <td className="py-3 px-4 font-medium text-[#292923]">{tmpl.name}</td>
                  <td className="py-3 px-4 font-mono text-[11px] text-[#68665D]">{tmpl.triggerEvent}</td>
                  <td className="py-3 px-4 text-[#68665D]">{tmpl.description}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleInstallTemplate(tmpl)}
                      disabled={saving}
                      className="px-3 py-1 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
                    >
                      Install template
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab: Execution Logs */}
      {activeTab === "logs" && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
          {analytics.recentStepRuns.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#68665D]">
              No workflow steps executed yet.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                  <th className="py-2.5 px-4 font-medium">Timestamp</th>
                  <th className="py-2.5 px-4 font-medium">Node key</th>
                  <th className="py-2.5 px-4 font-medium">Node type</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium">Step output</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E3D8]">
                {analytics.recentStepRuns.map((run) => (
                  <tr key={run.id} className="hover:bg-[#F7F5EE]/40 transition-colors">
                    <td className="py-3 px-4 font-mono text-[11px] text-[#68665D] whitespace-nowrap">
                      {new Date(run.started_at).toLocaleTimeString()}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#292923]">{run.node_key}</td>
                    <td className="py-3 px-4 uppercase text-[11px] text-[#68665D]">{run.node_type}</td>
                    <td className="py-3 px-4 text-[#292923] capitalize">
                      {run.status}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#68665D] max-w-xs truncate">
                      {JSON.stringify(run.output_data)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Tab: Create Workflow */}
      {activeTab === "create" && (
        <form onSubmit={handleCreateWorkflow} className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-4 max-w-xl text-xs">
          <div className="border-b border-[#E7E3D8] pb-2">
            <h2 className="text-xs font-semibold text-[#292923]">New automation workflow</h2>
            <p className="text-xs text-[#68665D] mt-0.5">
              Bind an entry event trigger to start automated journey graphs.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292923] mb-1">Workflow name</label>
            <input
              type="text"
              placeholder="e.g. High Value Customer Tagging"
              value={wfName}
              onChange={(e) => setWfName(e.target.value)}
              className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292923] mb-1">Description (optional)</label>
            <input
              type="text"
              placeholder="e.g. Tags customer and generates single-use discount on high value orders"
              value={wfDescription}
              onChange={(e) => setWfDescription(e.target.value)}
              className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292923] mb-1">Trigger event</label>
            <select
              value={wfTrigger}
              onChange={(e) => setWfTrigger(e.target.value)}
              className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
            >
              <option value="order.paid">order.paid (Order Successfully Paid)</option>
              <option value="customer.created">customer.created (Customer Account Created)</option>
              <option value="review.approved">review.approved (Product Review Approved)</option>
              <option value="cart.abandoned">cart.abandoned (Cart Checkout Abandoned)</option>
              <option value="segment.entered">segment.entered (Customer Joined Segment)</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E7E3D8]">
            <button
              type="button"
              onClick={() => setActiveTab("workflows")}
              className="px-3 py-1.5 border border-[#E7E3D8] text-xs text-[#292923] hover:bg-[#F7F5EE] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
            >
              {saving ? "Creating..." : "Save workflow"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
