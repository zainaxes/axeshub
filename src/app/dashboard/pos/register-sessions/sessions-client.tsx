"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { 
  ArrowLeft, 
  Calendar, 
  MapPin, 
  Plus, 
  Search, 
  CheckCircle2, 
  AlertCircle,
  X
} from "lucide-react";
import type { PosRegisterSession } from "@/lib/types";
import { openRegisterSession, closeRegisterSession } from "../actions";

interface RegisterSessionsClientProps {
  initialSessions: PosRegisterSession[];
}

function formatPkr(amount: number) {
  return `PKR ${amount.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

export function RegisterSessionsClient({ initialSessions }: RegisterSessionsClientProps) {
  const [sessions, setSessions] = useState<PosRegisterSession[]>(initialSessions);
  const [activeTab, setActiveTab] = useState<"all" | "open" | "closed">("all");
  const [dateFilter] = useState("Today");
  const [locationFilter] = useState("All locations");

  // Modal states
  const [isOpenModalOpen, setIsOpenModalOpen] = useState(false);
  const [registerName, setRegisterName] = useState("Main Register");
  const [openingFloat, setOpeningFloat] = useState("1000");

  const [closingSession, setClosingSession] = useState<PosRegisterSession | null>(null);
  const [closingCash, setClosingCash] = useState("");

  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Derived metrics
  const openedCount = sessions.filter(s => s.status === "open").length;
  const closedCount = sessions.filter(s => s.status === "closed").length;
  const totalCashAtOpen = sessions.reduce((acc, s) => acc + (Number(s.cash_at_open) || 0), 0);
  const totalCashActivity = sessions.reduce((acc, s) => acc + (Number(s.cash_activity) || 0), 0);
  const totalCashAtClose = sessions.reduce((acc, s) => acc + (Number(s.cash_at_close) || 0), 0);
  const totalDiscrepancy = sessions.reduce((acc, s) => acc + (Number(s.discrepancy) || 0), 0);

  // Filtered sessions
  const filteredSessions = sessions.filter(s => {
    if (activeTab === "open") return s.status === "open";
    if (activeTab === "closed") return s.status === "closed";
    return true;
  });

  const handleOpenSession = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const res = await openRegisterSession(registerName, parseFloat(openingFloat) || 0);
      if (res.success && res.session) {
        setSessions([res.session, ...sessions]);
        setIsOpenModalOpen(false);
      } else {
        setErrorMsg(res.error || "Failed to open register session");
      }
    });
  };

  const handleCloseSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!closingSession) return;
    setErrorMsg(null);
    startTransition(async () => {
      const cashVal = parseFloat(closingCash) || 0;
      const res = await closeRegisterSession(closingSession.id, cashVal);
      if (res.success) {
        const expected = Number(closingSession.cash_at_open) + Number(closingSession.cash_activity);
        const discrepancy = cashVal - expected;
        setSessions(sessions.map(s => s.id === closingSession.id ? {
          ...s,
          status: "closed",
          cash_at_close: cashVal,
          discrepancy,
          closed_at: new Date().toISOString()
        } : s));
        setClosingSession(null);
        setClosingCash("");
      } else {
        setErrorMsg(res.error || "Failed to close session");
      }
    });
  };

  return (
    <div className="min-h-screen bg-[#c8c2cf] text-[#000000]">
      {/* Header */}
      <div className="bg-[#d6d1dc] border-b border-[#a59cb0] px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/pos"
              aria-label="Back to Point of Sale"
              className="p-1.5 text-[#1f1c24] hover:text-[#000000] rounded-lg hover:bg-[#bbb4c4] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            </Link>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-[#000000]">Register sessions</h1>
              <p className="text-xs text-[#1f1c24]">Track cash drawer activity, floats, and register balancing</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsOpenModalOpen(true)}
              className="h-9 px-4 bg-[#1e3f20] hover:bg-[#142c16] text-[#e1dde7] rounded-lg text-xs font-medium flex items-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4" strokeWidth={1.5} />
              Open session
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* Filters bar */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex h-8 items-center gap-2 px-3 bg-[#d6d1dc] border border-[#968da3] rounded-lg text-xs font-medium text-[#000000]">
            <Calendar className="w-3.5 h-3.5 text-[#1f1c24]" strokeWidth={1.5} />
            <span>Date: {dateFilter}</span>
          </div>

          <div className="inline-flex h-8 items-center gap-2 px-3 bg-[#d6d1dc] border border-[#968da3] rounded-lg text-xs font-medium text-[#000000]">
            <MapPin className="w-3.5 h-3.5 text-[#1f1c24]" strokeWidth={1.5} />
            <span>{locationFilter}</span>
          </div>
        </div>

        {/* 6 Metric cards row */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-[#d6d1dc] p-4 rounded-xl border border-[#a59cb0]">
            <div className="text-xs text-[#1f1c24] font-medium">Sessions opened</div>
            <div className="text-lg font-semibold font-mono text-[#000000] mt-1 tabular-nums">{openedCount}</div>
          </div>
          <div className="bg-[#d6d1dc] p-4 rounded-xl border border-[#a59cb0]">
            <div className="text-xs text-[#1f1c24] font-medium">Sessions closed</div>
            <div className="text-lg font-semibold font-mono text-[#000000] mt-1 tabular-nums">{closedCount}</div>
          </div>
          <div className="bg-[#d6d1dc] p-4 rounded-xl border border-[#a59cb0]">
            <div className="text-xs text-[#1f1c24] font-medium">Cash at open</div>
            <div className="text-lg font-semibold font-mono text-[#000000] mt-1 tabular-nums">{formatPkr(totalCashAtOpen)}</div>
          </div>
          <div className="bg-[#d6d1dc] p-4 rounded-xl border border-[#a59cb0]">
            <div className="text-xs text-[#1f1c24] font-medium">Cash activity</div>
            <div className="text-lg font-semibold font-mono text-[#000000] mt-1 tabular-nums">{formatPkr(totalCashActivity)}</div>
          </div>
          <div className="bg-[#d6d1dc] p-4 rounded-xl border border-[#a59cb0]">
            <div className="text-xs text-[#1f1c24] font-medium">Cash at close</div>
            <div className="text-lg font-semibold font-mono text-[#000000] mt-1 tabular-nums">{formatPkr(totalCashAtClose)}</div>
          </div>
          <div className="bg-[#d6d1dc] p-4 rounded-xl border border-[#a59cb0]">
            <div className="text-xs text-[#1f1c24] font-medium">Discrepancies</div>
            <div
              className={`text-lg font-semibold font-mono mt-1 tabular-nums ${
                totalDiscrepancy < 0 ? "text-[#7f1d1d]" : "text-[#000000]"
              }`}
            >
              {formatPkr(totalDiscrepancy)}
            </div>
          </div>
        </div>

        {/* Sessions Table Card */}
        <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] overflow-hidden">
          {/* Tabs */}
          <div className="border-b border-[#a59cb0] px-5 flex items-center gap-6">
            <button
              onClick={() => setActiveTab("all")}
              className={`py-3 text-xs font-medium border-b-2 transition-colors tabular-nums ${
                activeTab === "all"
                  ? "border-[#000000] text-[#000000]"
                  : "border-transparent text-[#1f1c24] hover:text-[#000000]"
              }`}
            >
              All ({sessions.length})
            </button>
            <button
              onClick={() => setActiveTab("open")}
              className={`py-3 text-xs font-medium border-b-2 transition-colors tabular-nums ${
                activeTab === "open"
                  ? "border-[#000000] text-[#000000]"
                  : "border-transparent text-[#1f1c24] hover:text-[#000000]"
              }`}
            >
              Open ({openedCount})
            </button>
            <button
              onClick={() => setActiveTab("closed")}
              className={`py-3 text-xs font-medium border-b-2 transition-colors tabular-nums ${
                activeTab === "closed"
                  ? "border-[#000000] text-[#000000]"
                  : "border-transparent text-[#1f1c24] hover:text-[#000000]"
              }`}
            >
              Closed ({closedCount})
            </button>
          </div>

          {filteredSessions.length === 0 ? (
            <div className="p-12 text-center max-w-md mx-auto">
              <div className="w-11 h-11 rounded-lg bg-[#bbb4c4] border border-[#a59cb0] flex items-center justify-center mx-auto mb-3 text-[#1f1c24]">
                <Search className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <h2 className="text-sm font-semibold text-[#000000] mb-1">No register sessions found</h2>
              <p className="text-xs text-[#1f1c24] mb-5 leading-relaxed">
                Adjust filters or open a new register session to track cash drawer activity at your point of sale.
              </p>
              <button
                onClick={() => setIsOpenModalOpen(true)}
                className="h-9 px-4 bg-[#1e3f20] hover:bg-[#142c16] text-[#e1dde7] rounded-lg text-xs font-medium transition-colors"
              >
                Open register session
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-[#1f1c24]">
                <thead className="bg-[#c8c2cf] text-[#1f1c24] font-medium border-b border-[#a59cb0]">
                  <tr>
                    <th className="py-3 px-4">Register</th>
                    <th className="py-3 px-4">Opened by</th>
                    <th className="py-3 px-4">Opened at</th>
                    <th className="py-3 px-4 text-right">Cash at open</th>
                    <th className="py-3 px-4 text-right">Activity</th>
                    <th className="py-3 px-4 text-right">Cash at close</th>
                    <th className="py-3 px-4 text-right">Discrepancy</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#a59cb0]">
                  {filteredSessions.map((s) => (
                    <tr key={s.id} className="hover:bg-[#c8c2cf]/70 transition-colors">
                      <td className="py-3.5 px-4 font-medium text-[#000000]">
                        {s.register_name}
                      </td>
                      <td className="py-3.5 px-4 text-[#000000]">{s.opened_by_name || "Staff"}</td>
                      <td className="py-3.5 px-4 text-[#1f1c24] tabular-nums" suppressHydrationWarning>
                        {new Date(s.opened_at).toLocaleDateString()} {new Date(s.opened_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-[#000000] tabular-nums">
                        {formatPkr(Number(s.cash_at_open))}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-[#000000] tabular-nums">
                        {formatPkr(Number(s.cash_activity))}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-[#000000] tabular-nums">
                        {s.cash_at_close !== undefined && s.cash_at_close !== null ? formatPkr(Number(s.cash_at_close)) : "—"}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono font-medium tabular-nums ${
                          Number(s.discrepancy) < 0 ? "text-[#7f1d1d]" : "text-[#000000]"
                        }`}
                      >
                        {s.discrepancy ? formatPkr(Number(s.discrepancy)) : "—"}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium capitalize border ${
                            s.status === "open"
                              ? "bg-[#c1d3c1] text-[#1e3f20] border-[#87a987]"
                              : "bg-[#bbb4c4] text-[#1f1c24] border-[#a59cb0]"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              s.status === "open" ? "bg-[#1e3f20]" : "bg-[#3d3745]"
                            }`}
                          />
                          {s.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {s.status === "open" ? (
                          <button
                            onClick={() => {
                              setClosingSession(s);
                              setClosingCash(String(Number(s.cash_at_open) + Number(s.cash_activity)));
                            }}
                            className="px-2.5 py-1 text-xs font-medium text-[#7f1d1d] hover:bg-[#dfc5cc] rounded-md transition-colors"
                          >
                            Close session
                          </button>
                        ) : (
                          <span className="text-[#3d3745] text-[11px]">Reconciled</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Open Session Modal */}
      {isOpenModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#000000]/50 flex items-center justify-center p-4">
          <div className="bg-[#d6d1dc] rounded-xl shadow-xl border border-[#a59cb0] max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#a59cb0]">
              <h3 className="font-semibold text-[#000000] text-sm">Open register session</h3>
              <button
                type="button"
                onClick={() => setIsOpenModalOpen(false)}
                aria-label="Close modal"
                className="text-[#1f1c24] hover:text-[#000000] p-1 rounded-md hover:bg-[#bbb4c4] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleOpenSession} className="space-y-4 pt-4">
              {errorMsg && (
                <div className="p-3 bg-[#dfc5cc] border border-[#b98390] rounded-lg text-xs text-[#7f1d1d] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1.5">
                  Register name
                </label>
                <input
                  type="text"
                  value={registerName}
                  onChange={(e) => setRegisterName(e.target.value)}
                  className="w-full h-9 px-3 bg-[#d6d1dc] border border-[#968da3] rounded-lg text-xs text-[#000000] focus:outline-none focus:ring-2 focus:ring-[#000000]/20 focus:border-[#000000]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1.5">
                  Opening cash float (PKR)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={openingFloat}
                  onChange={(e) => setOpeningFloat(e.target.value)}
                  placeholder="0.00"
                  className="w-full h-9 px-3 bg-[#d6d1dc] border border-[#968da3] rounded-lg text-xs text-[#000000] font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#000000]/20 focus:border-[#000000]"
                  required
                />
                <p className="text-[11px] text-[#3d3745] mt-1">Starting cash present in drawer before sales</p>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#a59cb0]">
                <button
                  type="button"
                  onClick={() => setIsOpenModalOpen(false)}
                  className="h-8 px-3 border border-[#968da3] bg-[#d6d1dc] text-[#000000] rounded-lg text-xs font-medium hover:bg-[#bbb4c4] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="h-8 px-4 bg-[#1e3f20] hover:bg-[#142c16] text-[#e1dde7] rounded-lg text-xs font-medium disabled:opacity-50 transition-colors"
                >
                  {isPending ? "Opening..." : "Confirm & open"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Close Session Modal */}
      {closingSession && (
        <div className="fixed inset-0 z-50 bg-[#000000]/50 flex items-center justify-center p-4">
          <div className="bg-[#d6d1dc] rounded-xl shadow-xl border border-[#a59cb0] max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#a59cb0]">
              <h3 className="font-semibold text-[#000000] text-sm">Close register: {closingSession.register_name}</h3>
              <button
                type="button"
                onClick={() => setClosingSession(null)}
                aria-label="Close modal"
                className="text-[#1f1c24] hover:text-[#000000] p-1 rounded-md hover:bg-[#bbb4c4] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleCloseSession} className="space-y-4 pt-4">
              {errorMsg && (
                <div className="p-3 bg-[#dfc5cc] border border-[#b98390] rounded-lg text-xs text-[#7f1d1d] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  {errorMsg}
                </div>
              )}

              <div className="bg-[#c8c2cf] p-3.5 rounded-lg border border-[#a59cb0] space-y-1.5 text-xs">
                <div className="flex justify-between text-[#1f1c24]">
                  <span>Starting cash float</span>
                  <span className="font-mono tabular-nums text-[#000000]">{formatPkr(Number(closingSession.cash_at_open))}</span>
                </div>
                <div className="flex justify-between text-[#1f1c24]">
                  <span>Cash sales activity</span>
                  <span className="font-mono tabular-nums text-[#000000]">{formatPkr(Number(closingSession.cash_activity))}</span>
                </div>
                <div className="flex justify-between font-medium text-[#000000] pt-1.5 border-t border-[#a59cb0]">
                  <span>Expected in drawer</span>
                  <span className="font-mono tabular-nums">
                    {formatPkr(Number(closingSession.cash_at_open) + Number(closingSession.cash_activity))}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1.5">
                  Actual counted cash (PKR)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={closingCash}
                  onChange={(e) => setClosingCash(e.target.value)}
                  placeholder="0.00"
                  className="w-full h-9 px-3 bg-[#d6d1dc] border border-[#968da3] rounded-lg text-xs text-[#000000] font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#000000]/20 focus:border-[#000000]"
                  required
                  autoFocus
                />
                {closingCash && (
                  <p className="text-[11px] mt-1.5 font-medium tabular-nums">
                    {parseFloat(closingCash) === Number(closingSession.cash_at_open) + Number(closingSession.cash_activity) ? (
                      <span className="text-[#1e3f20] flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} /> Drawer balanced
                      </span>
                    ) : (
                      <span className="text-[#b45309] flex items-center gap-1.5 font-mono">
                        <AlertCircle className="w-3.5 h-3.5" strokeWidth={1.5} /> Discrepancy:{" "}
                        {formatPkr(parseFloat(closingCash) - (Number(closingSession.cash_at_open) + Number(closingSession.cash_activity)))}
                      </span>
                    )}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#a59cb0]">
                <button
                  type="button"
                  onClick={() => setClosingSession(null)}
                  className="h-8 px-3 border border-[#968da3] bg-[#d6d1dc] text-[#000000] rounded-lg text-xs font-medium hover:bg-[#bbb4c4] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="h-8 px-4 bg-[#1e3f20] hover:bg-[#142c16] text-[#e1dde7] rounded-lg text-xs font-medium disabled:opacity-50 transition-colors"
                >
                  {isPending ? "Closing..." : "Close register"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
