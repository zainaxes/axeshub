import { OrderSoundAlert } from "@/components/order-sound-alert";
import { getCurrentStoreContext } from "@/lib/current-store";
import { Sidebar, MobileNav } from "@/components/navigation";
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
          <div className="w-14 h-14 rounded-2xl bg-white p-2 mx-auto mb-4 border border-slate-700 shadow-md">
            <img src="/logo.png" alt="ZedHub Logo" className="w-full h-full object-contain" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Welcome to ZedHub</h2>
          <p className="text-sm text-slate-400 mb-6 leading-relaxed">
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
    <div className="flex h-screen overflow-hidden">
      <Sidebar
        isSuperAdmin={isSuperAdmin}
        isManagingStore={isManagingStore}
        storeName={storeName}
      />
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* TOP NOTICE BANNER: Shown when Super Admin is inside a client's store */}
        {isSuperAdmin && isManagingStore && (
          <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-xs flex items-center justify-between text-amber-900 dark:text-amber-200">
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
                className="rounded bg-amber-600 hover:bg-amber-700 text-white px-2.5 py-1 text-xs font-semibold transition-colors"
              >
                ← Exit to Master Control
              </button>
            </form>
          </div>
        )}

        {/* Header */}
        <header className="flex h-14 items-center justify-between border-b border-border px-4 md:px-6">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-foreground md:text-base">
              {isSuperAdmin && !isManagingStore
                ? "Master Control Panel"
                : storeName}
            </h2>
            {isSuperAdmin && (
              <span className="hidden sm:inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                Zedwix Super Admin
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <OrderSoundAlert storeSlug={storeSlug} />
            <LogoutButton />
          </div>
        </header>

        {/* Main content */}
        <main className="flex-1 overflow-y-auto pb-20 md:pb-0">
          <div className="mx-auto max-w-5xl px-4 py-6 md:px-6 md:py-8">
            {children}
          </div>
        </main>
      </div>
      <MobileNav
        isSuperAdmin={isSuperAdmin}
        isManagingStore={isManagingStore}
        storeName={storeName}
      />
    </div>
  );
}
