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
  Sparkles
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
    <div className="min-h-screen bg-[#F6F6F7] text-[#1A1A1A]">
      {/* Header */}
      <div className="bg-white border-b border-[#E1E3E5] px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center gap-3">
          <Link 
            href="/dashboard/pos"
            className="p-1.5 text-zinc-500 hover:text-zinc-800 rounded-lg hover:bg-zinc-100 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-zinc-900">Point of Sale settings</h1>
            <p className="text-xs text-zinc-500">Configure retail staff, physical locations, receipts, and cash drawers</p>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        {/* Retail staff card */}
        <div className="bg-white rounded-xl border border-[#E1E3E5] shadow-2xs overflow-hidden">
          <div className="p-5 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-[#e9e9e0] text-[#111111] border border-[#d6d6cb] flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">Retail staff</h3>
                <p className="text-xs text-zinc-500 mt-1 max-w-lg leading-relaxed">
                  Only staff with Point of Sale access permissions can log in to your retail registers and process in-person sales.
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/settings"
              className="px-3 py-1.5 border border-[#D2D5D8] text-zinc-700 hover:bg-zinc-50 rounded-lg text-xs font-semibold shrink-0"
            >
              Manage staff
            </Link>
          </div>
        </div>

        {/* Locations card */}
        <div className="bg-white rounded-xl border border-[#E1E3E5] shadow-2xs overflow-hidden">
          <div className="p-5 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-[#e9e9e0] text-[#111111] border border-[#d6d6cb] flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">Locations</h3>
                <p className="text-xs text-zinc-500 mt-1 max-w-lg leading-relaxed">
                  Select which physical store branches use POS to fulfill orders and synchronize on-hand inventory levels in real time.
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/settings"
              className="px-3 py-1.5 border border-[#D2D5D8] text-zinc-700 hover:bg-zinc-50 rounded-lg text-xs font-semibold shrink-0"
            >
              Manage locations
            </Link>
          </div>
        </div>

        {/* Register & Cash Drawer Controls */}
        <div className="bg-white rounded-xl border border-[#E1E3E5] shadow-2xs overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E1E3E5]">
            <h2 className="text-sm font-semibold text-zinc-900">Register & Hardware Controls</h2>
          </div>
          <div className="divide-y divide-[#E1E3E5]">
            <Link
              href="/dashboard/pos/settings/cash-management"
              className="p-5 flex items-center justify-between hover:bg-zinc-50/80 transition-colors group"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-lg bg-[#e9e9e0] text-[#111111] border border-[#d6d6cb] flex items-center justify-center shrink-0">
                  <Banknote className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-zinc-900 group-hover:text-black transition-colors flex items-center gap-2">
                    Cash management
                    {settings?.reason_codes_enabled && (
                      <span className="text-[10px] bg-[#e9e9e0] text-[#111111] border border-[#d6d6cb] px-2 py-0.5 rounded-full font-medium">
                        Reason codes enabled
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Track cash drawer balance, float variance, and require reasons for cash drawer openings.
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-700 group-hover:text-zinc-600 transition-colors" />
            </Link>

            <div className="p-5 flex items-center justify-between">
              <div className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-lg bg-zinc-100 text-zinc-600 flex items-center justify-center shrink-0">
                  <Receipt className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-zinc-900">Printed receipts & customer display</div>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Customize store logo, contact info, return policies, and barcode formats on 80mm thermal receipts.
                  </p>
                </div>
              </div>
              <span className="text-xs text-zinc-700 font-medium">Automatic</span>
            </div>
          </div>
        </div>

        {/* POS Pro Subscription banner */}
        <div className="bg-gradient-to-r from-zinc-900 to-zinc-800 rounded-xl p-5 text-white flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center text-amber-300">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold flex items-center gap-2">
                ZEDOT POS Pro Enabled
                <span className="text-[10px] bg-white/10 text-white px-2 py-0.5 rounded-full font-medium border border-white/20">
                  Active
                </span>
              </div>
              <div className="text-xs text-zinc-700 mt-0.5">
                Unlimited staff PINs, smart inventory counts, retail sales attribution, and custom permissions included.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
