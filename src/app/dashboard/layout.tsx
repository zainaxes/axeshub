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
      <div className="min-h-screen flex items-center justify-center bg-[#f7f6f2] p-6 text-[#1a1917]">
        <div className="max-w-md w-full rounded-2xl border border-[#e4e2da] bg-[#fdfcf9] p-8 text-center shadow-[0_1px_2px_rgba(26,25,23,0.04)]">
          <div className="w-12 h-12 rounded-xl bg-[#161513] p-2 mx-auto mb-4 border border-[#e4e2da] flex items-center justify-center">
            <img
              src="/axes-hub-logo.png"
              alt="Axes Hub"
              className="w-full h-full object-contain rounded-lg"
            />
          </div>
          <h1 className="text-xl font-medium tracking-[-0.01em] text-[#1a1917] mb-1">
            Connect a store to continue
          </h1>
          <p className="text-xs text-[#68645b] mb-3">Axes Hub merchant workspace</p>
          <p className="text-sm text-[#5c5952] mb-6 leading-relaxed">
            Your account is signed in, and no active store is linked yet. Create a store to enter the dashboard.
          </p>
          <div className="flex flex-col gap-3">
            <Link
              href="/create-store"
              className="w-full h-10 inline-flex items-center justify-center rounded-lg bg-[#1a1917] hover:bg-[#2e2c28] text-[#fdfcf9] font-medium text-sm transition-colors"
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
    <div className="flex h-screen flex-col overflow-hidden bg-[#c8c2cf] text-[#101214]">
      <DashboardTopBar
        storeId={storeId}
        storeName={storeName}
        storeSlug={storeSlug}
        isSuperAdmin={isSuperAdmin}
        isManagingStore={isManagingStore}
      />

      {isSuperAdmin && isManagingStore && (
        <div className="bg-[#f3f3f3] border-b border-black/15 px-6 py-2 text-xs flex items-center justify-between text-[#101214] shrink-0">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 text-[#101214] stroke-[1.5] shrink-0" />
            <span>
              Super admin session: managing <strong className="font-medium text-[#000000]">{storeName}</strong>{" "}
              <span className="font-mono text-[#65626a]">({storeSlug})</span>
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
              className="inline-flex items-center gap-1.5 rounded-md bg-[#101214] hover:bg-[#000000] text-[#ffffff] px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer"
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
          storeName={storeName}
          storeSlug={storeSlug}
        />

        <main className="flex-1 overflow-y-auto p-3 sm:p-4 bg-[#c8c2cf] pb-20 md:pb-4">
          <div className="min-h-full max-w-[1440px] mx-auto rounded-2xl bg-[#ffffff] border border-black/12 p-5 sm:p-6 lg:p-8">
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
