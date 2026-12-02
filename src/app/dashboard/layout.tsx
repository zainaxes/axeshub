import { getCurrentStoreContext } from "@/lib/current-store";
import { DashboardTopBar, Sidebar, MobileNav } from "@/components/navigation";
import { LogoutButton } from "@/components/logout-button";
import { MobileUpdateBanner } from "@/components/mobile/MobileUpdateBanner";
import { AgentProvider } from "@/components/agent/AgentProvider";
import { AgentCommandLauncher } from "@/components/agent/AgentCommandLauncher";
import { AgentSidePanel } from "@/components/agent/AgentSidePanel";
import { DashboardMainShell } from "@/components/agent/DashboardMainShell";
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
      <div className="min-h-screen flex items-center justify-center bg-white p-6 text-black">
        <div className="max-w-md w-full border border-[#E5E5E5] bg-white p-8 text-center">
          <div className="w-10 h-10 bg-black p-2 mx-auto mb-4 border border-black flex items-center justify-center overflow-hidden">
            <img
              src="/axes-hub-logo.png"
              alt="Axes Hub"
              width={40}
              height={40}
              className="w-full h-full object-contain"
            />
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-black mb-1">
            Connect a store to continue
          </h1>
          <p className="text-xs text-[#737373] mb-3">Axes Hub merchant workspace</p>
          <p className="text-sm text-[#737373] mb-6 leading-relaxed">
            Your account is signed in, and no active store is linked yet. Create a store to enter the dashboard.
          </p>
          <div className="flex flex-col gap-2.5">
            <Link
              href="/create-store"
              className="w-full h-9 inline-flex items-center justify-center bg-black hover:bg-neutral-800 text-white font-medium text-xs tracking-tight transition-colors"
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
    <AgentProvider
      storeId={storeId}
      storeName={storeName}
      storeSlug={storeSlug}
      userEmail={ctx.userEmail}
      isSuperAdmin={isSuperAdmin}
      isManagingStore={isManagingStore}
    >
      <div className="flex h-screen flex-col overflow-hidden bg-white text-black">
      <DashboardTopBar
        storeId={storeId}
        storeName={storeName}
        storeSlug={storeSlug}
        userEmail={ctx.userEmail}
        isSuperAdmin={isSuperAdmin}
        isManagingStore={isManagingStore}
      />

      {isSuperAdmin && isManagingStore && (
        <div className="bg-[#FAFAFA] border-b border-[#E5E5E5] px-6 py-2 text-xs flex items-center justify-between text-black shrink-0">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="w-3.5 h-3.5 text-black stroke-[1.5] shrink-0" />
            <span>
              Super admin session: managing <strong className="font-semibold text-black">{storeName}</strong>{" "}
              <span className="font-mono text-[#737373]">({storeSlug})</span>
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
              className="inline-flex items-center gap-1.5 bg-black hover:bg-neutral-800 text-white px-3 py-1 text-xs font-medium transition-colors cursor-pointer"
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
          userEmail={ctx.userEmail}
        />

        <DashboardMainShell banner={<MobileUpdateBanner />}>
          {children}
        </DashboardMainShell>
      </div>

      <MobileNav
        isSuperAdmin={isSuperAdmin}
        isManagingStore={isManagingStore}
        storeSlug={storeSlug}
        storeName={storeName}
        userEmail={ctx.userEmail}
      />

      <AgentCommandLauncher />
      <AgentSidePanel />
      </div>
    </AgentProvider>
  );
}
