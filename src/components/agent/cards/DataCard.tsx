"use client";

import React, { useMemo, useState } from "react";
import { ArrowDownUp, Download, Maximize2, Search } from "lucide-react";
import type { CanvasArtifact } from "../client-types";

export interface DataCardColumn {
  key: string;
  label: string;
}

export interface DataCardKpi {
  label: string;
  value: string | number;
}

interface DataCardProps {
  title: string;
  kpis?: DataCardKpi[];
  columns?: DataCardColumn[];
  rows?: Array<Record<string, unknown>>;
  onExpandCanvas?: (artifact: CanvasArtifact) => void;
  compact?: boolean;
}

export function DataCard({
  title,
  kpis = [],
  columns = [],
  rows = [],
  onExpandCanvas,
  compact = false,
}: DataCardProps) {
  const [filter, setFilter] = useState("");
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(true);

  const inferredColumns = useMemo<DataCardColumn[]>(() => {
    if (columns.length > 0) return columns;
    if (rows.length === 0) return [];
    return Object.keys(rows[0])
      .filter((k) => k !== "id")
      .slice(0, 5)
      .map((k) => ({ key: k, label: k.replace(/_/g, " ") }));
  }, [columns, rows]);

  const filteredRows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const list = q
      ? rows.filter((row) =>
          inferredColumns.some((c) =>
            String(row[c.key] ?? "")
              .toLowerCase()
              .includes(q)
          )
        )
      : rows;

    if (!sortCol) return list;
    return [...list].sort((a, b) => {
      const va = a[sortCol];
      const vb = b[sortCol];
      if (typeof va === "number" && typeof vb === "number") {
        return (va - vb) * (sortAsc ? 1 : -1);
      }
      return String(va ?? "").localeCompare(String(vb ?? "")) * (sortAsc ? 1 : -1);
    });
  }, [rows, filter, inferredColumns, sortCol, sortAsc]);

  const toggleSort = (key: string) => {
    if (sortCol === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortCol(key);
      setSortAsc(true);
    }
  };

  const handleExportCsv = () => {
    if (inferredColumns.length === 0) return;
    const escapeCell = (val: unknown) => {
      const s = String(val ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = inferredColumns.map((c) => escapeCell(c.label)).join(",");
    const body = filteredRows
      .map((r) => inferredColumns.map((c) => escapeCell(r[c.key])).join(","))
      .join("\n");
    const blob = new Blob([`${header}\n${body}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^\w]+/g, "-") || "export"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const displayLimit = compact ? 6 : 50;
  const visibleRows = filteredRows.slice(0, displayLimit);

  return (
    <div className="mt-2 rounded-md border border-[#E5E5E5] bg-white text-[#171717] overflow-hidden">
      <div className="px-3 py-2 bg-[#FAFAFA] border-b border-[#E5E5E5] flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#171717] truncate">{title}</span>
        <div className="flex items-center gap-1.5">
          {rows.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="h-6 px-2 rounded border border-[#E5E5E5] bg-white hover:bg-[#F5F5F5] text-[11px] font-medium text-[#525252] flex items-center gap-1 cursor-pointer"
              title="Export CSV"
            >
              <Download className="w-3 h-3 stroke-[1.5]" />
              <span>CSV</span>
            </button>
          )}
          {onExpandCanvas && (
            <button
              type="button"
              onClick={() =>
                onExpandCanvas({
                  id: `canvas-${title}`,
                  kind: "data_table",
                  title,
                  payload: { kpis, columns: inferredColumns, rows },
                })
              }
              className="h-6 px-2 rounded border border-[#E5E5E5] bg-white hover:bg-[#F5F5F5] text-[11px] font-medium text-[#525252] flex items-center gap-1 cursor-pointer"
              title="Open in Live Canvas"
            >
              <Maximize2 className="w-3 h-3 stroke-[1.5]" />
              <span className="hidden sm:inline">Canvas</span>
            </button>
          )}
        </div>
      </div>

      {kpis.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-[#E5E5E5] border-b border-[#E5E5E5] bg-white">
          {kpis.slice(0, 4).map((k) => (
            <div key={k.label} className="px-3 py-2">
              <div className="text-[10px] font-medium uppercase tracking-wider text-[#737373] truncate">
                {k.label}
              </div>
              <div className="text-sm font-semibold text-[#000000] tabular-nums mt-0.5">
                {typeof k.value === "number" ? k.value.toLocaleString() : String(k.value)}
              </div>
            </div>
          ))}
        </div>
      )}

      {rows.length > 4 && (
        <div className="px-3 py-1.5 border-b border-[#E5E5E5] flex items-center gap-2 bg-white">
          <Search className="w-3.5 h-3.5 text-[#737373] shrink-0 stroke-[1.5]" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter rows..."
            className="w-full bg-transparent text-xs outline-none placeholder:text-[#A3A3A3]"
          />
          <span className="text-[10px] font-mono text-[#737373] tabular-nums shrink-0">
            {filteredRows.length}/{rows.length}
          </span>
        </div>
      )}

      {inferredColumns.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA]">
                {inferredColumns.map((col) => (
                  <th
                    key={col.key}
                    onClick={() => toggleSort(col.key)}
                    className="px-3 py-1.5 font-medium text-[11px] text-[#525252] cursor-pointer hover:text-[#000000] select-none whitespace-nowrap"
                  >
                    <span className="inline-flex items-center gap-1">
                      {col.label}
                      <ArrowDownUp className="w-2.5 h-2.5 text-[#A3A3A3]" />
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0F0]">
              {visibleRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={inferredColumns.length}
                    className="px-3 py-4 text-center text-xs text-[#737373]"
                  >
                    No matching records.
                  </td>
                </tr>
              ) : (
                visibleRows.map((row, idx) => (
                  <tr key={String(row.id || idx)} className="hover:bg-[#FAFAFA]">
                    {inferredColumns.map((col) => {
                      const val = row[col.key];
                      const isNumeric = typeof val === "number";
                      return (
                        <td
                          key={col.key}
                          className={`px-3 py-1.5 text-xs text-[#171717] max-w-[200px] truncate ${
                            isNumeric ? "font-mono tabular-nums" : ""
                          }`}
                        >
                          {isNumeric ? val.toLocaleString() : String(val ?? "—")}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {filteredRows.length > displayLimit && (
        <div className="px-3 py-1.5 bg-[#FAFAFA] border-t border-[#E5E5E5] text-[11px] text-[#737373] font-mono">
          Showing {visibleRows.length} of {filteredRows.length} rows
        </div>
      )}
    </div>
  );
}
