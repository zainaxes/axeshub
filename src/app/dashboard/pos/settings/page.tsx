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
    <div className="min-h-screen bg-[#c8c2cf] text-[#000000]">
      {/* Header */}
      <div className="bg-[#d6d1dc] border-b border-[#a59cb0] px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center gap-3">
          <Link
            href="/dashboard/pos"
            aria-label="Back to Point of Sale"
            className="p-1.5 text-[#1f1c24] hover:text-[#000000] rounded-lg hover:bg-[#bbb4c4] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          </Link>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-[#000000]">Point of Sale settings</h1>
            <p className="text-xs text-[#1f1c24]">Configure retail staff, physical locations, receipts, and cash drawers</p>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        {/* Retail staff card */}
        <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] overflow-hidden">
          <div className="p-5 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-[#bbb4c4] text-[#000000] border border-[#a59cb0] flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" strokeWidth={1.5} />
              </div>
              <div>
                <h2 className="text-sm font-medium text-[#000000]">Retail staff</h2>
                <p className="text-xs text-[#1f1c24] mt-1 max-w-lg leading-relaxed">
                  Only staff with Point of Sale access permissions can log in to your retail registers and process in-person sales.
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/settings"
              className="h-8 inline-flex items-center px-3 border border-[#968da3] bg-[#d6d1dc] text-[#000000] hover:bg-[#bbb4c4] rounded-lg text-xs font-medium shrink-0 transition-colors"
            >
              Manage staff
            </Link>
          </div>
        </div>

        {/* Locations card */}
        <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] overflow-hidden">
          <div className="p-5 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-[#bbb4c4] text-[#000000] border border-[#a59cb0] flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" strokeWidth={1.5} />
              </div>
              <div>
                <h2 className="text-sm font-medium text-[#000000]">Locations</h2>
                <p className="text-xs text-[#1f1c24] mt-1 max-w-lg leading-relaxed">
                  Select which physical store branches use POS to fulfill orders and synchronize on-hand inventory levels in real time.
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/settings"
              className="h-8 inline-flex items-center px-3 border border-[#968da3] bg-[#d6d1dc] text-[#000000] hover:bg-[#bbb4c4] rounded-lg text-xs font-medium shrink-0 transition-colors"
            >
              Manage locations
            </Link>
          </div>
        </div>

        {/* Register & cash drawer controls */}
        <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#a59cb0]">
            <h2 className="text-sm font-medium text-[#000000]">Register & hardware controls</h2>
          </div>
          <div className="divide-y divide-[#a59cb0]">
            <Link
              href="/dashboard/pos/settings/cash-management"
              className="p-5 flex items-center justify-between hover:bg-[#c8c2cf] transition-colors group"
            >
              <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-[#bbb4c4] text-[#000000] border border-[#a59cb0] flex items-center justify-center shrink-0">
                  <Banknote className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <div>
                  <div className="text-sm font-medium text-[#000000] flex items-center gap-2">
                    Cash management
                    {settings?.reason_codes_enabled && (
                      <span className="inline-flex items-center gap-1.5 text-[11px] bg-[#bbb4c4] text-[#1e3f20] border border-[#968da3] px-2 py-0.5 rounded-md font-medium">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#1e3f20]" />
                        Reason codes enabled
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#1f1c24] mt-0.5">
                    Track cash drawer balance, float variance, and require reasons for cash drawer openings.
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#3d3745] group-hover:text-[#000000] transition-colors" strokeWidth={1.5} />
            </Link>

            <div className="p-5 flex items-center justify-between">
              <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-[#bbb4c4] text-[#000000] border border-[#a59cb0] flex items-center justify-center shrink-0">
                  <Receipt className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <div>
                  <div className="text-sm font-medium text-[#000000]">Printed receipts & customer display</div>
                  <p className="text-xs text-[#1f1c24] mt-0.5">
                    Customize store logo, contact info, return policies, and barcode formats on 80mm thermal receipts.
                  </p>
                </div>
              </div>
              <span className="text-xs text-[#1f1c24] font-medium">Automatic</span>
            </div>
          </div>
        </div>

        {/* POS Pro status bar */}
        <div className="bg-[#1e3f20] border border-[#1e3f20] rounded-xl p-5 text-[#e1dde7] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-9 h-9 rounded-lg bg-[#1e3f20] border border-[#3a3630] flex items-center justify-center text-[#e1dde7] shrink-0">
              <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div>
              <div className="text-sm font-medium text-[#e1dde7] flex items-center gap-2.5">
                Axes Hub POS Pro
                <span className="inline-flex items-center gap-1.5 text-[11px] bg-[#1e3f20] text-[#e1dde7] px-2 py-0.5 rounded-md font-medium border border-[#3a3630]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a]" />
                  Active
                </span>
              </div>
              <div className="text-xs text-[#3d3745] mt-1">
                Staff PINs, inventory synchronization, retail sales attribution, and register role permissions enabled.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
