"use client";

import React, { useState } from "react";
import { Truck, Store, Layers, Check } from "lucide-react";

type PreviewTab = "dispatch" | "revenue" | "pos";

const dailyRevenue = [
  { day: "Mon", current: 142000, previous: 118000 },
  { day: "Tue", current: 168000, previous: 134000 },
  { day: "Wed", current: 156000, previous: 149000 },
  { day: "Thu", current: 194000, previous: 152000 },
  { day: "Fri", current: 228000, previous: 171000 },
  { day: "Sat", current: 264000, previous: 198000 },
  { day: "Sun", current: 249000, previous: 205000 },
];

function buildLinePath(values: number[], width: number, height: number, max: number) {
  const padX = 12;
  const padY = 14;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  return values
    .map((val, i) => {
      const x = padX + (i / (values.length - 1)) * innerW;
      const y = padY + innerH - (val / max) * innerH;
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

export function HeroDeskPreview() {
  const [tab, setTab] = useState<PreviewTab>("dispatch");

  const maxRev = 280000;
  const svgW = 540;
  const svgH = 196;
  const currentPath = buildLinePath(
    dailyRevenue.map((d) => d.current),
    svgW,
    svgH,
    maxRev
  );
  const previousPath = buildLinePath(
    dailyRevenue.map((d) => d.previous),
    svgW,
    svgH,
    maxRev
  );
  const areaPath = `${currentPath} L ${svgW - 12} ${svgH - 14} L 12 ${svgH - 14} Z`;

  return (
    <div className="rounded-2xl border border-[#e4e2da] bg-[#fdfcf9] shadow-[0_8px_24px_rgba(26,25,23,0.06)] overflow-hidden">
      {/* Window Header */}
      <div className="px-5 py-3.5 border-b border-[#e4e2da] bg-[#efeee8] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#15803d] shrink-0" />
          <span className="text-[13px] font-medium text-[#1a1917]">Khaadi Pulse</span>
          <span className="text-xs font-mono text-[#68645b] tabular-nums">PKR</span>
        </div>

        <div className="flex items-center gap-1 bg-[#f7f6f2] p-1 rounded-lg border border-[#e4e2da]">
          {(
            [
              { id: "dispatch", label: "Dispatch ledger", icon: Truck },
              { id: "revenue", label: "Revenue", icon: Layers },
              { id: "pos", label: "POS register", icon: Store },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  active
                    ? "bg-[#1a1917] text-[#fdfcf9]"
                    : "text-[#5c5952] hover:text-[#1a1917]"
                }`}
              >
                <Icon className="w-3.5 h-3.5 stroke-[1.5]" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab 1: Dispatch Ledger + Courier Waybill */}
      {tab === "dispatch" && (
        <div className="p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl border border-[#e4e2da] bg-[#f7f6f2]">
              <div className="text-xs text-[#68645b]">Ready to ship</div>
              <div className="text-xl font-medium text-[#1a1917] font-mono tabular-nums mt-1">
                18
              </div>
            </div>
            <div className="p-3.5 rounded-xl border border-[#e4e2da] bg-[#f7f6f2]">
              <div className="text-xs text-[#68645b]">COD verified</div>
              <div className="text-xl font-medium text-[#166534] font-mono tabular-nums mt-1">
                96.4%
              </div>
            </div>
            <div className="p-3.5 rounded-xl border border-[#e4e2da] bg-[#f7f6f2]">
              <div className="text-xs text-[#68645b]">Platform fee</div>
              <div className="text-xl font-medium text-[#1a1917] font-mono tabular-nums mt-1">
                PKR 0
              </div>
            </div>
          </div>

          {/* Physical-feeling AWB / Dispatch Manifest Card */}
          <div className="rounded-xl border border-[#dcd9cf] bg-[#fdfcf9] p-4 space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-[#e4e2da] pb-3">
              <div>
                <div className="text-xs font-mono text-[#68645b] tabular-nums">
                  Order #AX-4812
                </div>
                <div className="text-sm font-medium text-[#1a1917] mt-0.5">
                  Ayesha Siddiqui · Lahore, DHA Phase 6
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#ecfdf3] text-[#166534] border border-[#bbf7d0] text-xs font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-[#15803d]" />
                Trax booked
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <div className="text-[#68645b]">Airway bill</div>
                <div className="font-mono text-[#1a1917] mt-0.5 tabular-nums">
                  TR-9940218
                </div>
              </div>
              <div>
                <div className="text-[#68645b]">Collectible COD</div>
                <div className="font-mono font-medium text-[#1a1917] mt-0.5 tabular-nums">
                  PKR 6,450
                </div>
              </div>
              <div>
                <div className="text-[#68645b]">Inventory lock</div>
                <div className="font-mono text-[#1a1917] mt-0.5 tabular-nums">
                  2 units held
                </div>
              </div>
              <div className="flex items-end justify-start sm:justify-end">
                {/* Crisp hairline barcode mark */}
                <svg
                  width="96"
                  height="28"
                  viewBox="0 0 96 28"
                  aria-hidden="true"
                  className="text-[#1a1917]"
                >
                  {[2, 5, 10, 12, 17, 21, 24, 29, 32, 36, 41, 43, 48, 53, 55, 60, 64, 67, 72, 75, 80, 84, 87, 91].map(
                    (x, idx) => (
                      <rect
                        key={x}
                        x={x}
                        y="2"
                        width={idx % 3 === 0 ? 2.2 : 1.1}
                        height="24"
                        fill="currentColor"
                      />
                    )
                  )}
                </svg>
              </div>
            </div>
          </div>

          {/* Queue rows */}
          <div className="divide-y divide-[#e4e2da] border-t border-[#e4e2da] text-xs">
            {[
              { code: "#AX-4811", city: "Karachi · Clifton", courier: "Leopards", amount: "PKR 4,800", state: "Delivered" },
              { code: "#AX-4810", city: "Islamabad · F-7", courier: "PostEx", amount: "PKR 9,200", state: "In transit" },
            ].map((row) => (
              <div key={row.code} className="py-2.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-[#1a1917] tabular-nums">{row.code}</span>
                  <span className="text-[#5c5952] truncate">{row.city}</span>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="text-[#68645b] hidden sm:inline">{row.courier}</span>
                  <span className="font-mono text-[#1a1917] tabular-nums">{row.amount}</span>
                  <span className="text-[#5c5952]">{row.state}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Bespoke SVG Revenue Trajectory */}
      {tab === "revenue" && (
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-xs text-[#68645b]">Weekly net volume</div>
              <div className="text-2xl font-medium text-[#1a1917] font-mono tabular-nums mt-0.5">
                PKR 1,401,000
              </div>
              <div className="text-xs text-[#166534] mt-1 tabular-nums">
                +24.3% vs previous 7 days
              </div>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#5c5952]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-[#15803d]" />
                This week
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-t border-dashed border-[#68645b]" />
                Last week
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-[#e4e2da] bg-[#f7f6f2] p-3">
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-44 overflow-visible">
              {[0.25, 0.5, 0.75].map((ratio) => {
                const y = 14 + (svgH - 28) * ratio;
                return (
                  <line
                    key={ratio}
                    x1="12"
                    x2={svgW - 12}
                    y1={y}
                    y2={y}
                    stroke="#e4e2da"
                    strokeWidth="1"
                  />
                );
              })}
              <path d={areaPath} fill="rgba(21, 128, 61, 0.08)" />
              <path
                d={previousPath}
                fill="none"
                stroke="#68645b"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              <path
                d={currentPath}
                fill="none"
                stroke="#15803d"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {dailyRevenue.map((d, i) => {
                const x = 12 + (i / (dailyRevenue.length - 1)) * (svgW - 24);
                const y = 14 + (svgH - 28) - (d.current / maxRev) * (svgH - 28);
                return (
                  <g key={d.day}>
                    <circle cx={x} cy={y} r="3" fill="#fdfcf9" stroke="#15803d" strokeWidth="2" />
                    <text
                      x={x}
                      y={svgH + 6}
                      textAnchor="middle"
                      className="fill-[#68645b] text-[10px] font-mono"
                    >
                      {d.day}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      )}

      {/* Tab 3: POS Register Sync */}
      {tab === "pos" && (
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#e4e2da] pb-3">
            <div>
              <div className="text-sm font-medium text-[#1a1917]">Gulberg Flagship · Register 01</div>
              <div className="text-xs text-[#68645b] mt-0.5">
                Opened 09:30 PKT · Cash float synchronized with online stock
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#166534]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#15803d]" />
              Shift open
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl border border-[#e4e2da] bg-[#f7f6f2]">
              <div className="text-xs text-[#68645b]">Drawer cash</div>
              <div className="text-lg font-medium text-[#1a1917] font-mono tabular-nums mt-1">
                PKR 48,500
              </div>
            </div>
            <div className="p-3.5 rounded-xl border border-[#e4e2da] bg-[#f7f6f2]">
              <div className="text-xs text-[#68645b]">In-store receipts</div>
              <div className="text-lg font-medium text-[#1a1917] font-mono tabular-nums mt-1">
                34
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#e4e2da] bg-[#f7f6f2] p-3.5 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-[#1a1917]">
              <Check className="w-4 h-4 text-[#15803d] stroke-[1.5]" />
              <span>Barcode SKU #KP-204 deducted from shared warehouse ledger</span>
            </div>
            <span className="font-mono text-[#68645b] tabular-nums">12 left</span>
          </div>
        </div>
      )}
    </div>
  );
}
