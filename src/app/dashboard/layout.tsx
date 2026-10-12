import { getCurrentStoreContext } from "@/lib/current-store";
import { DashboardTopBar, Sidebar, MobileNav } from "@/components/navigation";
import { LogoutButton } from "@/components/logout-button";
import Link from "next/link";
import { exitStoreManagement } from "./admin/stores/actions";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getCurrentStoreContext();
  if (!ctx) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4 text-slate-100">
        <div className="max-w-md w-full rounded-2xl border border-slate-800 bg-slate-900/80 p-8 text-center shadow-2xl backdrop-blur-xl">
          <div className="w-16 h-16 rounded-2xl bg-black p-1.5 mx-auto mb-4 border border-slate-700 shadow-md">
            <img src="/zedot-logo.png" alt="ZEDOT Logo" className="w-full h-full object-contain rounded-xl" />
          </div>
          <h2 className="text-xl font-bold text-white mb-1">Welcome to ZEDOT</h2>
          <p className="text-xs font-semibold text-emerald-400 uppercase tracking-widest mb-2">Commerce, Built In.</p>
          <p className="text-sm text-slate-700 mb-6 leading-relaxed">
            Your account is authenticated, but you haven't created or connected a store yet. Launch your live store in 30 seconds:
          </p>
          <div className="flex flex-col gap-3">
            <Link
              href="/create-store"
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-bold text-sm transition-all shadow-lg shadow-emerald-500/20"
            >
              🚀 Launch Your Store Now (30 Sec)
            </Link>
            <div className="flex justify-center pt-2">
              <LogoutButton />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isSuperAdmin = ctx.isSuperAdmin;
  const isManagingStore = ctx.isManagingStore;
  const storeName = ctx.storeName;
  const storeSlug = ctx.storeSlug;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#f1f1eb]">
      {/* Full-Width Top Bar (Dark Forest Green near black #091A17 with Search Bar & View Store) */}
      <DashboardTopBar
        storeName={storeName}
        storeSlug={storeSlug}
        isSuperAdmin={isSuperAdmin}
        isManagingStore={isManagingStore}
      />

      {/* Super Admin Notice Banner if actively managing a client's store */}
      {isSuperAdmin && isManagingStore && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-1.5 text-xs flex items-center justify-between text-amber-900 shrink-0">
          <div className="flex items-center gap-2 font-medium">
            <span className="flex items-center gap-1.5 font-bold">
              <svg className="w-3.5 h-3.5 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              SUPER ADMIN MODE:
            </span>
            <span>Managing <strong>{storeName}</strong> (slug: <code>{storeSlug}</code>)</span>
          </div>
          <form action={async () => {
            "use server";
            await exitStoreManagement();
          }}>
            <button
              type="submit"
              className="rounded bg-amber-600 hover:bg-amber-700 text-white px-2.5 py-1 text-xs font-semibold transition-colors shadow-2xs"
            >
              ← Exit to Master Control
            </button>
          </form>
        </div>
      )}

      {/* Main Workspace: Sidebar (#e9e9e0) + Rounded Content Canvas */}
      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          isSuperAdmin={isSuperAdmin}
          isManagingStore={isManagingStore}
          storeName={storeName}
          storeSlug={storeSlug}
        />

        {/* Content Area with Shopify-style rounded white surface */}
        <main className="flex-1 overflow-y-auto p-2 sm:p-3 md:p-4 bg-[#f1f1eb]">
          <div className="min-h-full rounded-2xl bg-white border border-[#e2e2d9] shadow-xs p-4 sm:p-6 md:p-8">
            {children}
          </div>
        </main>
      </div>

      <MobileNav
        isSuperAdmin={isSuperAdmin}
        isManagingStore={isManagingStore}
        storeSlug={storeSlug}
      />
    </div>
  );
}
