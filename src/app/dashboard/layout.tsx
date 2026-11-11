import { getCurrentStoreContext } from "@/lib/current-store";
import { DashboardTopBar, Sidebar, MobileNav } from "@/components/navigation";
import { LogoutButton } from "@/components/logout-button";
import { AxesAgentFloatingWidget } from "@/components/axes-agent/AxesAgentFloatingWidget";
import Link from "next/link";
import { exitStoreManagement } from "./admin/stores/actions";
import { AlertTriangle, ArrowLeft } from "lucide-react";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getCurrentStoreContext();
  if (!ctx) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#c8c2cf] p-6 text-[#000000]">
        <div className="max-w-md w-full rounded-2xl border border-black/15 bg-[#d6d1dc] p-8 text-center shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
          <div className="w-12 h-12 rounded-xl bg-[#1e3f20] p-2 mx-auto mb-4 border border-black/15 flex items-center justify-center">
            <img
              src="/axes-hub-logo.png"
              alt="Axes Hub"
              className="w-full h-full object-contain rounded-lg"
            />
          </div>
          <h1 className="text-xl font-medium tracking-[-0.01em] text-[#000000] mb-1">
            Connect a store to continue
          </h1>
          <p className="text-xs text-[#3d3745] mb-3">Axes Hub merchant workspace</p>
          <p className="text-sm text-[#1f1c24] mb-6 leading-relaxed">
            Your account is signed in, and no active store is linked yet. Create a store to enter the dashboard.
          </p>
          <div className="flex flex-col gap-3">
            <Link
              href="/create-store"
              className="w-full h-10 inline-flex items-center justify-center rounded-lg bg-[#1e3f20] hover:bg-[#142c16] text-[#e1dde7] font-medium text-sm transition-colors"
            >
              Create your store
            </Link>
            <div className="flex justify-center pt-1">
              <LogoutButton />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isSuperAdmin = ctx.isSuperAdmin;
  const isManagingStore = ctx.isManagingStore;
  const storeId = ctx.storeId;
  const storeName = ctx.storeName;
  const storeSlug = ctx.storeSlug;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#c8c2cf] text-[#000000]">
      <DashboardTopBar
        storeId={storeId}
        storeName={storeName}
        storeSlug={storeSlug}
        isSuperAdmin={isSuperAdmin}
        isManagingStore={isManagingStore}
      />

      {isSuperAdmin && isManagingStore && (
        <div className="bg-[#bbb4c4] border-b border-black/15 px-6 py-2 text-xs flex items-center justify-between text-[#000000] shrink-0">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 text-[#000000] stroke-[1.5] shrink-0" />
            <span>
              Super admin session: managing <strong className="font-medium text-[#000000]">{storeName}</strong>{" "}
              <span className="font-mono text-[#3d3745]">({storeSlug})</span>
            </span>
          </div>
          <form
            action={async () => {
              "use server";
              await exitStoreManagement();
            }}
          >
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1e3f20] hover:bg-[#142c16] text-[#e1dde7] px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 stroke-[1.5]" />
              <span>Exit to master control</span>
            </button>
          </form>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          isSuperAdmin={isSuperAdmin}
          isManagingStore={isManagingStore}
          storeId={storeId}
          storeName={storeName}
          storeSlug={storeSlug}
        />

        <main className="flex-1 overflow-y-auto p-3 sm:p-4 bg-[#c8c2cf] pb-20 md:pb-4">
          <div className="min-h-full max-w-[1440px] mx-auto rounded-2xl bg-[#d6d1dc] border border-black/12 p-5 sm:p-6 lg:p-8">
            {children}
          </div>
        </main>
      </div>

      <MobileNav
        isSuperAdmin={isSuperAdmin}
        isManagingStore={isManagingStore}
        storeSlug={storeSlug}
      />

      {(!isSuperAdmin || isManagingStore) && (
        <AxesAgentFloatingWidget
          storeName={storeName}
          storeSlug={storeSlug}
          userName={ctx.userEmail}
        />
      )}
    </div>
  );
}
