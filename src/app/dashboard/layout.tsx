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
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="max-w-md w-full rounded-xl border border-border bg-card p-6 text-center shadow-sm">
          <div className="text-4xl mb-3">🏬</div>
          <h2 className="text-lg font-semibold text-foreground mb-2">No Store Assigned</h2>
          <p className="text-sm text-muted-foreground mb-6">
            Your account is authenticated, but no active store is linked to this profile. Please contact the administrator.
          </p>
          <div className="flex justify-center">
            <LogoutButton />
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
              <span>⚠️ SUPER ADMIN MODE:</span>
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
          <LogoutButton />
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
