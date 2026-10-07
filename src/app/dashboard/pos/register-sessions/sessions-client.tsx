"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { 
  ArrowLeft, 
  Calendar, 
  MapPin, 
  Plus, 
  Search, 
  DollarSign, 
  CheckCircle2, 
  Clock, 
  AlertCircle,
  X,
  CreditCard,
  Building2
} from "lucide-react";
import type { PosRegisterSession } from "@/lib/types";
import { openRegisterSession, closeRegisterSession } from "../actions";

interface RegisterSessionsClientProps {
  initialSessions: PosRegisterSession[];
}

export function RegisterSessionsClient({ initialSessions }: RegisterSessionsClientProps) {
  const [sessions, setSessions] = useState<PosRegisterSession[]>(initialSessions);
  const [activeTab, setActiveTab] = useState<"all" | "open" | "closed">("all");
  const [dateFilter, setDateFilter] = useState("Today");
  const [locationFilter, setLocationFilter] = useState("All locations");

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
    <div className="min-h-screen bg-[#F6F6F7] text-[#1A1A1A]">
      {/* Header */}
      <div className="bg-white border-b border-[#E1E3E5] px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link 
              href="/dashboard/pos"
              className="p-1.5 text-zinc-500 hover:text-zinc-800 rounded-lg hover:bg-zinc-100 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-xl font-bold text-zinc-900">Register sessions</h1>
              <p className="text-xs text-zinc-500">Track cash drawer activity, floats, and register balancing</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsOpenModalOpen(true)}
              className="px-4 py-2 bg-[#008060] hover:bg-[#004C3F] text-white rounded-lg text-sm font-semibold flex items-center gap-2 shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              Open session
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* Filters bar */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-[#D2D5D8] rounded-lg text-xs font-medium text-zinc-700 shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-zinc-400" />
            <span>Date: {dateFilter}</span>
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-[#D2D5D8] rounded-lg text-xs font-medium text-zinc-700 shadow-2xs">
            <MapPin className="w-3.5 h-3.5 text-zinc-400" />
            <span>{locationFilter}</span>
          </div>
        </div>

        {/* 6 Metric cards row */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white p-4 rounded-xl border border-[#E1E3E5] shadow-2xs">
            <div className="text-xs text-zinc-500 font-medium">Sessions opened</div>
            <div className="text-xl font-bold text-zinc-900 mt-1">{openedCount}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-[#E1E3E5] shadow-2xs">
            <div className="text-xs text-zinc-500 font-medium">Sessions closed</div>
            <div className="text-xl font-bold text-zinc-900 mt-1">{closedCount}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-[#E1E3E5] shadow-2xs">
            <div className="text-xs text-zinc-500 font-medium">Cash at open</div>
            <div className="text-xl font-bold text-zinc-900 mt-1">Rs {totalCashAtOpen.toFixed(2)}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-[#E1E3E5] shadow-2xs">
            <div className="text-xs text-zinc-500 font-medium">Cash activity</div>
            <div className="text-xl font-bold text-zinc-900 mt-1">Rs {totalCashActivity.toFixed(2)}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-[#E1E3E5] shadow-2xs">
            <div className="text-xs text-zinc-500 font-medium">Cash at close</div>
            <div className="text-xl font-bold text-zinc-900 mt-1">Rs {totalCashAtClose.toFixed(2)}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-[#E1E3E5] shadow-2xs">
            <div className="text-xs text-zinc-500 font-medium">Discrepancies</div>
            <div className={`text-xl font-bold mt-1 ${totalDiscrepancy < 0 ? "text-rose-600" : totalDiscrepancy > 0 ? "text-emerald-600" : "text-zinc-900"}`}>
              Rs {totalDiscrepancy.toFixed(2)}
            </div>
          </div>
        </div>

        {/* Sessions Table Card */}
        <div className="bg-white rounded-xl border border-[#E1E3E5] shadow-2xs overflow-hidden">
          {/* Tabs */}
          <div className="border-b border-[#E1E3E5] px-4 flex items-center gap-6">
            <button
              onClick={() => setActiveTab("all")}
              className={`py-3.5 text-xs font-semibold border-b-2 transition-colors ${
                activeTab === "all"
                  ? "border-[#008060] text-[#008060]"
                  : "border-transparent text-zinc-500 hover:text-zinc-800"
              }`}
            >
              All ({sessions.length})
            </button>
            <button
              onClick={() => setActiveTab("open")}
              className={`py-3.5 text-xs font-semibold border-b-2 transition-colors ${
                activeTab === "open"
                  ? "border-[#008060] text-[#008060]"
                  : "border-transparent text-zinc-500 hover:text-zinc-800"
              }`}
            >
              Open ({openedCount})
            </button>
            <button
              onClick={() => setActiveTab("closed")}
              className={`py-3.5 text-xs font-semibold border-b-2 transition-colors ${
                activeTab === "closed"
                  ? "border-[#008060] text-[#008060]"
                  : "border-transparent text-zinc-500 hover:text-zinc-800"
              }`}
            >
              Closed ({closedCount})
            </button>
          </div>

          {filteredSessions.length === 0 ? (
            <div className="p-12 text-center max-w-md mx-auto">
              <div className="w-12 h-12 rounded-full bg-zinc-100 flex items-center justify-center mx-auto mb-4 text-zinc-400">
                <Search className="w-6 h-6" />
              </div>
              <h3 className="text-base font-semibold text-zinc-900 mb-1">No register sessions found</h3>
              <p className="text-xs text-zinc-500 mb-6">
                Try changing the filters or open a new register session to start tracking cash flow at your point of sale.
              </p>
              <button
                onClick={() => setIsOpenModalOpen(true)}
                className="px-4 py-2 bg-[#008060] hover:bg-[#004C3F] text-white rounded-lg text-xs font-semibold transition-colors"
              >
                Open register session
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-zinc-600">
                <thead className="bg-[#FAFBFB] text-zinc-500 font-semibold border-b border-[#E1E3E5]">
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
                <tbody className="divide-y divide-[#E1E3E5]">
                  {filteredSessions.map((s) => (
                    <tr key={s.id} className="hover:bg-zinc-50/60 transition-colors">
                      <td className="py-3.5 px-4 font-medium text-zinc-900">
                        {s.register_name}
                      </td>
                      <td className="py-3.5 px-4">{s.opened_by_name || "Staff"}</td>
                      <td className="py-3.5 px-4 text-zinc-500">
                        {new Date(s.opened_at).toLocaleDateString()} {new Date(s.opened_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono">
                        Rs {Number(s.cash_at_open).toFixed(2)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono">
                        Rs {Number(s.cash_activity).toFixed(2)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono">
                        {s.cash_at_close !== undefined && s.cash_at_close !== null ? `Rs ${Number(s.cash_at_close).toFixed(2)}` : "—"}
                      </td>
                      <td className={`py-3.5 px-4 text-right font-mono font-medium ${
                        Number(s.discrepancy) < 0 ? "text-rose-600" : Number(s.discrepancy) > 0 ? "text-emerald-600" : "text-zinc-500"
                      }`}>
                        {s.discrepancy ? `Rs ${Number(s.discrepancy).toFixed(2)}` : "—"}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium capitalize ${
                          s.status === "open"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-zinc-100 text-zinc-600"
                        }`}>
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
                            className="px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                          >
                            Close session
                          </button>
                        ) : (
                          <span className="text-zinc-400 text-[11px]">Reconciled</span>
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
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-[#E1E3E5] max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-[#E1E3E5]">
              <h3 className="font-semibold text-zinc-900 text-sm">Open Register Session</h3>
              <button 
                onClick={() => setIsOpenModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleOpenSession} className="space-y-4 pt-4">
              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Register name
                </label>
                <input
                  type="text"
                  value={registerName}
                  onChange={(e) => setRegisterName(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D2D5D8] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#008060]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Opening cash float (Rs)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={openingFloat}
                  onChange={(e) => setOpeningFloat(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2 border border-[#D2D5D8] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#008060]"
                  required
                />
                <p className="text-[11px] text-zinc-500 mt-1">Starting cash present in drawer before sales</p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsOpenModalOpen(false)}
                  className="px-3 py-1.5 border border-[#D2D5D8] text-zinc-700 rounded-lg text-xs font-medium hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-1.5 bg-[#008060] hover:bg-[#004C3F] text-white rounded-lg text-xs font-semibold disabled:opacity-50"
                >
                  {isPending ? "Opening..." : "Confirm & Open"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Close Session Modal */}
      {closingSession && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-[#E1E3E5] max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-[#E1E3E5]">
              <h3 className="font-semibold text-zinc-900 text-sm">Close Register: {closingSession.register_name}</h3>
              <button 
                onClick={() => setClosingSession(null)}
                className="text-zinc-400 hover:text-zinc-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCloseSession} className="space-y-4 pt-4">
              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {errorMsg}
                </div>
              )}

              <div className="bg-zinc-50 p-3 rounded-lg border border-[#E1E3E5] space-y-1 text-xs">
                <div className="flex justify-between text-zinc-500">
                  <span>Starting cash float:</span>
                  <span className="font-mono">Rs {Number(closingSession.cash_at_open).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-zinc-500">
                  <span>Cash sales activity:</span>
                  <span className="font-mono">Rs {Number(closingSession.cash_activity).toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-semibold text-zinc-900 pt-1 border-t border-zinc-200">
                  <span>Expected in drawer:</span>
                  <span className="font-mono">
                    Rs {(Number(closingSession.cash_at_open) + Number(closingSession.cash_activity)).toFixed(2)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Actual counted cash (Rs)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={closingCash}
                  onChange={(e) => setClosingCash(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2 border border-[#D2D5D8] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#008060]"
                  required
                  autoFocus
                />
                {closingCash && (
                  <p className="text-[11px] mt-1 font-medium">
                    {parseFloat(closingCash) === (Number(closingSession.cash_at_open) + Number(closingSession.cash_activity)) ? (
                      <span className="text-emerald-600 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Drawer balanced perfectly
                      </span>
                    ) : (
                      <span className="text-amber-600 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" /> Discrepancy: Rs {(parseFloat(closingCash) - (Number(closingSession.cash_at_open) + Number(closingSession.cash_activity))).toFixed(2)}
                      </span>
                    )}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setClosingSession(null)}
                  className="px-3 py-1.5 border border-[#D2D5D8] text-zinc-700 rounded-lg text-xs font-medium hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold disabled:opacity-50"
                >
                  {isPending ? "Closing..." : "Close Register"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
