"use client";

import React, { useState, useMemo } from "react";
import { UserActivityLogItem } from "@/lib/settings/types";
import {
  Clock,
  Search,
} from "lucide-react";

interface ActivityLogsViewProps {
  logs: UserActivityLogItem[];
  timeZone: string;
}

export function ActivityLogsView({ logs, timeZone }: ActivityLogsViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [scopeFilter, setScopeFilter] = useState("all");

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (scopeFilter !== "all" && log.scope.toLowerCase() !== scopeFilter.toLowerCase()) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          log.description.toLowerCase().includes(q) ||
          log.actor_name.toLowerCase().includes(q) ||
          log.event_type.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [logs, scopeFilter, searchQuery]);

  const formatTimestamp = (iso: string) => {
    try {
      const d = new Date(iso);
      return {
        date: d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
        time: d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true }),
      };
    } catch {
      return { date: iso, time: "" };
    }
  };

  return (
    <div className="space-y-6 max-w-5xl pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[#1a1917]">User activity logs</h2>
          <p className="text-xs text-[#5c5952]">
            Auditable history of staff modifications, role creation, and security settings. Recorded in {timeZone}.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-mono px-2.5 py-1 rounded-md border border-[#e4e2da] bg-[#efeee8] text-[#5c5952]">
            Timezone: {timeZone}
          </span>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg border border-[#e4e2da] bg-[#fdfcf9]">
        <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
          {[
            { id: "all", label: "All scopes" },
            { id: "store", label: "Store" },
            { id: "organization", label: "Organization" },
            { id: "point_of_sale", label: "Point of Sale" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScopeFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                scopeFilter === tab.id
                  ? "bg-[#1a1917] text-[#fdfcf9]"
                  : "text-[#5c5952] hover:text-[#1a1917] hover:bg-[#efeee8]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#68645b]" strokeWidth={1.5} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search activity records..."
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] focus:outline-none focus:border-[#1a1917]"
          />
        </div>
      </div>

      {/* Activity Logs Timeline */}
      <div className="rounded-lg border border-[#e4e2da] bg-[#fdfcf9] divide-y divide-[#e4e2da] overflow-hidden">
        {filteredLogs.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#5c5952]">
            No activity log entries found.
          </div>
        ) : (
          filteredLogs.map((log) => {
            const { date, time } = formatTimestamp(log.created_at);

            return (
              <div
                key={log.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#f7f6f2] transition-colors"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-[#efeee8] border border-[#dcd9cf] text-[#5c5952] flex items-center justify-center shrink-0 mt-0.5">
                    <Clock className="w-4 h-4" strokeWidth={1.5} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-[#1a1917]">
                        {log.description}
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#efeee8] border border-[#dcd9cf] text-[#5c5952] capitalize">
                        {log.scope.replace(/_/g, " ")}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[#5c5952] mt-0.5 flex-wrap">
                      <span>By <strong className="font-medium text-[#1a1917]">{log.actor_name}</strong></span>
                      {log.actor_email && <span>({log.actor_email})</span>}
                      <span>•</span>
                      <span className="font-mono text-[11px]">{log.event_type}</span>
                    </div>
                  </div>
                </div>

                <div className="text-right self-end sm:self-center shrink-0 font-mono tabular-nums">
                  <div className="text-xs font-medium text-[#1a1917]">{date}</div>
                  <div className="text-[11px] text-[#68645b]">{time} ({timeZone})</div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
