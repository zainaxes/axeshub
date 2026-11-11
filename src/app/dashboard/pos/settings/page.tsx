import React from "react";
import Link from "next/link";
import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  ChevronRight,
  Users,
  MapPin,
  Receipt,
  Banknote,
  ShieldCheck,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function PosSettingsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  const { data: settingsRow, error: setErr } = await supabase
    .from("pos_settings")
    .select("*")
    .eq("store_id", ctx.storeId)
    .maybeSingle();

  let settings = settingsRow;

  if (setErr || !settingsRow) {
    const { data: storeRow } = await supabase
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();

    const tc = (storeRow?.theme_config as any) || {};
    settings = tc.pos_settings || { reason_codes_enabled: false };
  }

  return (
    <div className="min-h-screen bg-[#f7f6f2] text-[#1a1917]">
      {/* Header */}
      <div className="bg-[#fdfcf9] border-b border-[#e4e2da] px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center gap-3">
          <Link
            href="/dashboard/pos"
            aria-label="Back to Point of Sale"
            className="p-1.5 text-[#5c5952] hover:text-[#1a1917] rounded-lg hover:bg-[#efeee8] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          </Link>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-[#1a1917]">Point of Sale settings</h1>
            <p className="text-xs text-[#5c5952]">Configure retail staff, physical locations, receipts, and cash drawers</p>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        {/* Retail staff card */}
        <div className="bg-[#fdfcf9] rounded-xl border border-[#e4e2da] overflow-hidden">
          <div className="p-5 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-[#efeee8] text-[#1a1917] border border-[#e4e2da] flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" strokeWidth={1.5} />
              </div>
              <div>
                <h2 className="text-sm font-medium text-[#1a1917]">Retail staff</h2>
                <p className="text-xs text-[#5c5952] mt-1 max-w-lg leading-relaxed">
                  Only staff with Point of Sale access permissions can log in to your retail registers and process in-person sales.
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/settings"
              className="h-8 inline-flex items-center px-3 border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] hover:bg-[#efeee8] rounded-lg text-xs font-medium shrink-0 transition-colors"
            >
              Manage staff
            </Link>
          </div>
        </div>

        {/* Locations card */}
        <div className="bg-[#fdfcf9] rounded-xl border border-[#e4e2da] overflow-hidden">
          <div className="p-5 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-[#efeee8] text-[#1a1917] border border-[#e4e2da] flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" strokeWidth={1.5} />
              </div>
              <div>
                <h2 className="text-sm font-medium text-[#1a1917]">Locations</h2>
                <p className="text-xs text-[#5c5952] mt-1 max-w-lg leading-relaxed">
                  Select which physical store branches use POS to fulfill orders and synchronize on-hand inventory levels in real time.
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/settings"
              className="h-8 inline-flex items-center px-3 border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] hover:bg-[#efeee8] rounded-lg text-xs font-medium shrink-0 transition-colors"
            >
              Manage locations
            </Link>
          </div>
        </div>

        {/* Register & cash drawer controls */}
        <div className="bg-[#fdfcf9] rounded-xl border border-[#e4e2da] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#e4e2da]">
            <h2 className="text-sm font-medium text-[#1a1917]">Register & hardware controls</h2>
          </div>
          <div className="divide-y divide-[#e4e2da]">
            <Link
              href="/dashboard/pos/settings/cash-management"
              className="p-5 flex items-center justify-between hover:bg-[#f7f6f2] transition-colors group"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-lg bg-[#efeee8] text-[#1a1917] border border-[#e4e2da] flex items-center justify-center shrink-0">
                  <Banknote className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <div>
                  <div className="text-sm font-medium text-[#1a1917] flex items-center gap-2">
                    Cash management
                    {settings?.reason_codes_enabled && (
                      <span className="inline-flex items-center gap-1.5 text-[11px] bg-[#efeee8] text-[#166534] border border-[#dcd9cf] px-2 py-0.5 rounded-md font-medium">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#15803d]" />
                        Reason codes enabled
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#5c5952] mt-0.5">
                    Track cash drawer balance, float variance, and require reasons for cash drawer openings.
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#68645b] group-hover:text-[#1a1917] transition-colors" strokeWidth={1.5} />
            </Link>

            <div className="p-5 flex items-center justify-between">
              <div className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-lg bg-[#efeee8] text-[#5c5952] border border-[#e4e2da] flex items-center justify-center shrink-0">
                  <Receipt className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <div>
                  <div className="text-sm font-medium text-[#1a1917]">Printed receipts & customer display</div>
                  <p className="text-xs text-[#5c5952] mt-0.5">
                    Customize store logo, contact info, return policies, and barcode formats on 80mm thermal receipts.
                  </p>
                </div>
              </div>
              <span className="text-xs text-[#5c5952] font-medium">Automatic</span>
            </div>
          </div>
        </div>

        {/* POS Pro status bar */}
        <div className="bg-[#161513] border border-[#262421] rounded-xl p-5 text-[#efe9de] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-9 h-9 rounded-lg bg-[#262421] border border-[#3a3630] flex items-center justify-center text-[#efe9de] shrink-0">
              <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div>
              <div className="text-sm font-medium text-[#efe9de] flex items-center gap-2.5">
                Axes Hub POS Pro
                <span className="inline-flex items-center gap-1.5 text-[11px] bg-[#262421] text-[#efe9de] px-2 py-0.5 rounded-md font-medium border border-[#3a3630]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a]" />
                  Active
                </span>
              </div>
              <div className="text-xs text-[#b0a99d] mt-1">
                Staff PINs, inventory synchronization, retail sales attribution, and register role permissions enabled.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
