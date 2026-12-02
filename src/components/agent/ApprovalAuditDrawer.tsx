"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  Clock,
  Loader2,
  Play,
  RotateCcw,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import type {
  AgentJobRecord,
} from "@/lib/agent/jobs/queue";
import type {
  AuditLogRecord,
  PendingApprovalRecord,
} from "./client-types";
import { useAgent } from "./AgentProvider";

interface ApprovalAuditDrawerProps {
  open: boolean;
  onClose: () => void;
  initialTab?: "approvals" | "audit" | "jobs";
}

export function ApprovalAuditDrawer({
  open,
  onClose,
  initialTab = "approvals",
}: ApprovalAuditDrawerProps) {
  const { approveAction, rejectAction, undoAction, roleMode } = useAgent();

  const [tab, setTab] = useState<"approvals" | "audit" | "jobs">(initialTab);
  const [loading, setLoading] = useState(false);
  const [pendingApprovals, setPendingApprovals] = useState<PendingApprovalRecord[]>([]);
  const [audits, setAudits] = useState<AuditLogRecord[]>([]);
  const [jobs, setJobs] = useState<AgentJobRecord[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [typedInputs, setTypedInputs] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [jobTitle, setJobTitle] = useState("");
  const [jobPrompt, setJobPrompt] = useState("");
  const [jobCron, setJobCron] = useState("@daily");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [auditRes, jobsRes] = await Promise.all([
        fetch("/api/agent/audit?limit=40", { cache: "no-store" }),
        fetch("/api/agent/jobs", { cache: "no-store" }),
      ]);
      if (auditRes.ok) {
        const aj = (await auditRes.json()) as {
          audits?: AuditLogRecord[];
          pendingApprovals?: PendingApprovalRecord[];
        };
        setAudits(aj.audits || []);
        setPendingApprovals(aj.pendingApprovals || []);
      }
      if (jobsRes.ok) {
        const jj = (await jobsRes.json()) as { jobs?: AgentJobRecord[] };
        setJobs(jj.jobs || []);
      }
    } catch {
      setErrorMsg("Failed loading governance telemetry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(t);
  }, [open, loadAll]);

  if (!open) return null;

  const handleQueueJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobTitle.trim() || !jobPrompt.trim()) return;
    setBusyId("new-job");
    setErrorMsg(null);
    try {
      const res = await fetch("/api/agent/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: jobTitle.trim(),
          prompt: jobPrompt.trim(),
          scheduleCron: jobCron || null,
          globalFounderScope: roleMode === "FOUNDER_OWNER",
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || "Failed queuing job.");
      setJobTitle("");
      setJobPrompt("");
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Job queue error.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex justify-end" onClick={onClose}>
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white border-l border-[#E5E5E5] h-full flex flex-col text-[#171717]"
      >
        <div className="px-4 py-3 border-b border-[#E5E5E5] bg-[#FAFAFA] flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="text-xs font-semibold text-[#000000]">
              Governance Queue, Audit & Jobs
            </h2>
            <p className="text-[11px] text-[#737373]">
              Deterministic HITL approvals, rollback snapshots & scheduled runs
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close governance drawer"
            className="p-1 rounded hover:bg-white text-[#737373] hover:text-black cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>

        {/* Sub-Navigation */}
        <div className="px-4 py-2 border-b border-[#E5E5E5] flex items-center gap-1 bg-white shrink-0">
          {[
            { id: "approvals" as const, label: `Approvals (${pendingApprovals.length})` },
            { id: "audit" as const, label: `Audit Trail (${audits.length})` },
            { id: "jobs" as const, label: `Background Jobs (${jobs.length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`h-7 px-2.5 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                tab === item.id
                  ? "bg-[#000000] text-white"
                  : "text-[#525252] hover:bg-[#FAFAFA] hover:text-black"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div className="mx-4 mt-3 px-3 py-2 rounded border border-[#FCA5A5] bg-[#FEF2F2] text-xs text-[#B91C1C]">
            {errorMsg}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-[#737373]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading governance records...</span>
            </div>
          ) : tab === "approvals" ? (
            pendingApprovals.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#737373]">
                No pending Tier 2 or Tier 3 actions waiting for approval.
              </div>
            ) : (
              pendingApprovals.map((app) => {
                const isTier3 = app.risk_tier === 3 || Boolean(app.confirmation_token);
                const expected = app.confirmation_token || "CONFIRM";
                const typed = typedInputs[app.id] || "";
                const canApprove = !isTier3 || typed.trim() === expected;

                return (
                  <div
                    key={app.id}
                    className="rounded-md border border-[#E5E5E5] bg-white p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#000000] flex items-center gap-1.5">
                          <ShieldAlert
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isTier3 ? "text-[#EF4444]" : "text-[#D97706]"
                            }`}
                          />
                          <span className="truncate">{app.title}</span>
                        </div>
                        <div className="text-[11px] font-mono text-[#737373] mt-0.5">
                          Tier {app.risk_tier} · {app.tool_name} · {app.affected_count} affected
                        </div>
                      </div>
                    </div>

                    {app.description && (
                      <p className="text-xs text-[#525252]">{app.description}</p>
                    )}

                    {isTier3 && (
                      <input
                        type="text"
                        value={typed}
                        onChange={(e) =>
                          setTypedInputs((prev) => ({ ...prev, [app.id]: e.target.value }))
                        }
                        placeholder={`Type "${expected}" to unlock`}
                        className="w-full h-8 px-2.5 rounded border border-[#E5E5E5] focus:border-[#000000] outline-none text-xs font-mono"
                      />
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busyId === app.id}
                        onClick={async () => {
                          setBusyId(app.id);
                          try {
                            await rejectAction({ runId: app.run_id, approvalId: app.id });
                            await loadAll();
                          } catch (err) {
                            setErrorMsg(
                              err instanceof Error ? err.message : "Reject failed."
                            );
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="h-7 px-2.5 rounded border border-[#E5E5E5] text-[11px] font-medium text-[#525252] hover:bg-[#FAFAFA] cursor-pointer"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={!canApprove || busyId === app.id}
                        onClick={async () => {
                          setBusyId(app.id);
                          try {
                            await approveAction({
                              runId: app.run_id,
                              approvalId: app.id,
                              typedConfirmation: isTier3 ? typed.trim() : undefined,
                            });
                            await loadAll();
                          } catch (err) {
                            setErrorMsg(
                              err instanceof Error ? err.message : "Approve failed."
                            );
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="h-7 px-2.5 rounded bg-[#000000] hover:bg-[#262626] disabled:opacity-40 text-white text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>Approve & Run</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )
          ) : tab === "audit" ? (
            audits.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#737373]">
                No recorded tool mutations yet.
              </div>
            ) : (
              audits.map((log) => (
                <div
                  key={log.id}
                  className="rounded-md border border-[#E5E5E5] bg-white p-3 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#171717] truncate">
                      {log.tool_name}
                    </div>
                    <p className="text-xs text-[#525252] mt-0.5 break-words">
                      {log.action_summary}
                    </p>
                    <div className="text-[10px] font-mono text-[#737373] mt-1 tabular-nums">
                      Tier {log.risk_tier} · {log.role_mode} ·{" "}
                      {new Date(log.created_at).toLocaleString()}
                    </div>
                  </div>

                  {log.rollback_status === "AVAILABLE" ? (
                    <button
                      type="button"
                      disabled={busyId === log.id}
                      onClick={async () => {
                        setBusyId(log.id);
                        try {
                          await undoAction(log.id);
                          await loadAll();
                        } catch (err) {
                          setErrorMsg(
                            err instanceof Error ? err.message : "Rollback failed."
                          );
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="h-7 px-2 rounded border border-[#E5E5E5] bg-[#FAFAFA] hover:bg-[#F5F5F5] text-[11px] font-medium flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3 stroke-[1.5]" />
                      <span>Undo</span>
                    </button>
                  ) : (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#FAFAFA] border border-[#E5E5E5] text-[#737373] shrink-0">
                      {log.rollback_status}
                    </span>
                  )}
                </div>
              ))
            )
          ) : (
            <div className="space-y-4">
              <form
                onSubmit={handleQueueJob}
                className="rounded-md border border-[#E5E5E5] bg-[#FAFAFA] p-3 space-y-2.5"
              >
                <div className="text-xs font-semibold text-[#000000]">
                  Schedule Background Job
                </div>
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="Job title (e.g. Morning COD Risk Audit)"
                  className="w-full h-8 px-2.5 rounded border border-[#E5E5E5] bg-white text-xs outline-none focus:border-black"
                />
                <textarea
                  rows={2}
                  value={jobPrompt}
                  onChange={(e) => setJobPrompt(e.target.value)}
                  placeholder="Autonomous instruction or /playbook trigger..."
                  className="w-full p-2.5 rounded border border-[#E5E5E5] bg-white text-xs outline-none focus:border-black resize-none"
                />
                <div className="flex items-center justify-between gap-2">
                  <select
                    value={jobCron}
                    onChange={(e) => setJobCron(e.target.value)}
                    className="h-8 px-2 rounded border border-[#E5E5E5] bg-white text-xs font-mono outline-none"
                  >
                    <option value="">One-time (run next cron)</option>
                    <option value="@hourly">Every hour (@hourly)</option>
                    <option value="@daily">Every day (@daily)</option>
                    <option value="@weekly">Every week (@weekly)</option>
                  </select>
                  <button
                    type="submit"
                    disabled={!jobTitle.trim() || !jobPrompt.trim() || busyId === "new-job"}
                    className="h-8 px-3 rounded bg-[#000000] hover:bg-[#262626] disabled:opacity-40 text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <Play className="w-3 h-3" />
                    <span>Queue Job</span>
                  </button>
                </div>
              </form>

              {jobs.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#737373]">
                  No background jobs scheduled yet.
                </div>
              ) : (
                jobs.map((job) => (
                  <div
                    key={job.id}
                    className="rounded-md border border-[#E5E5E5] bg-white p-3 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#171717] flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#737373] shrink-0" />
                        <span className="truncate">{job.title}</span>
                      </div>
                      <p className="text-[11px] text-[#525252] mt-0.5 line-clamp-2">
                        {job.prompt}
                      </p>
                      <div className="text-[10px] font-mono text-[#737373] mt-1 tabular-nums">
                        {job.status} · {job.schedule_cron || "once"} · next:{" "}
                        {new Date(job.next_run_at).toLocaleString()}
                      </div>
                    </div>
                    {job.status === "PENDING" && (
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch(`/api/agent/jobs?id=${encodeURIComponent(job.id)}`, {
                            method: "DELETE",
                          });
                          await loadAll();
                        }}
                        aria-label="Cancel job"
                        className="p-1.5 rounded hover:bg-[#FEF2F2] text-[#737373] hover:text-[#EF4444] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
