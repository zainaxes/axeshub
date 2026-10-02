"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { exitStoreManagement } from "@/app/dashboard/admin/stores/actions";
import { useRouter } from "next/navigation";

const storeNavItems = [
  {
    label: "Orders",
    href: "/dashboard/orders",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
        <line x1="3" y1="6" x2="21" y2="6" />
        <path d="M16 10a4 4 0 01-8 0" />
      </svg>
    ),
  },
  {
    label: "Products",
    href: "/dashboard/products",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z" />
        <line x1="7" y1="7" x2="7.01" y2="7" />
      </svg>
    ),
  },
  {
    label: "Categories",
    href: "/dashboard/categories",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />
      </svg>
    ),
  },
  {
    label: "Customers",
    href: "/dashboard/customers",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    label: "Theme",
    href: "/dashboard/theme",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="13.5" cy="6.5" r=".5" />
        <circle cx="17.5" cy="10.5" r=".5" />
        <circle cx="8.5" cy="7.5" r=".5" />
        <circle cx="6.5" cy="12.5" r=".5" />
        <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
      </svg>
    ),
  },
  {
    label: "Coupons",
    href: "/dashboard/coupons",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z" />
        <circle cx="7.5" cy="7.5" r="1.5" />
        <path d="M9 15l6-6" />
      </svg>
    ),
  },
  {
    label: "Analytics",
    href: "/dashboard/analytics",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
      </svg>
    ),
  },
  {
    label: "Settings",
    href: "/dashboard/settings",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z" />
      </svg>
    ),
  },
];

interface NavigationProps {
  isSuperAdmin?: boolean;
  isManagingStore?: boolean;
  storeName?: string;
}

export function Sidebar({ isSuperAdmin = false, isManagingStore = false, storeName = "" }: NavigationProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleExit() {
    await exitStoreManagement();
    router.push("/dashboard/admin/stores");
    router.refresh();
  }

  return (
    <aside className="hidden md:flex md:w-60 md:flex-col md:border-r border-border bg-background">
      <div className="flex h-14 items-center justify-between border-b border-border px-4">
        <Link href={isSuperAdmin && !isManagingStore ? "/dashboard/admin/stores" : "/dashboard/products"} className="flex items-center gap-2 text-base font-bold tracking-tight">
          <div className="w-6 h-6 rounded-md overflow-hidden bg-white p-0.5 border border-border shadow-xs flex items-center justify-center">
            <img src="/logo.png" alt="ZedHub" className="w-full h-full object-contain" />
          </div>
          <span>ZedHub</span>
        </Link>
        {isSuperAdmin && (
          <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
            SUPER ADMIN
          </span>
        )}
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {/* SUPER ADMIN MASTER VIEW (When NOT managing a specific store) */}
        {isSuperAdmin && !isManagingStore && (
          <div className="space-y-1">
            <Link
              href="/dashboard/admin/stores"
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium bg-primary text-primary-foreground transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
              All Client Stores
            </Link>
          </div>
        )}

        {/* MANAGING A SPECIFIC CLIENT STORE */}
        {isSuperAdmin && isManagingStore && (
          <div className="space-y-3 pb-3 mb-3 border-b border-border">
            <button
              onClick={handleExit}
              className="w-full flex items-center gap-2 rounded-md border border-input bg-muted/50 px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
            >
              ← Back to All Stores
            </button>
            <div className="px-3">
              <div className="text-[10px] uppercase font-bold text-primary">Active Store</div>
              <div className="text-xs font-medium truncate text-foreground">{storeName}</div>
            </div>
          </div>
        )}

        {/* STORE ITEMS: Shown to regular clients OR super admin actively managing a store */}
        {(!isSuperAdmin || isManagingStore) &&
          storeNavItems.map((item) => {
            const isActive = pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                }`}
              >
                {item.icon}
                {item.label}
              </Link>
            );
          })}
      </nav>
    </aside>
  );
}

export function MobileNav({ isSuperAdmin = false, isManagingStore = false }: NavigationProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleExit() {
    await exitStoreManagement();
    router.push("/dashboard/admin/stores");
    router.refresh();
  }

  if (isSuperAdmin && !isManagingStore) {
    return (
      <nav className="fixed bottom-0 left-0 right-0 z-50 flex md:hidden border-t border-border bg-background">
        <Link
          href="/dashboard/admin/stores"
          className="flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-medium text-primary"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </svg>
          <span>All Stores</span>
        </Link>
      </nav>
    );
  }

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 flex md:hidden border-t border-border bg-background">
      {isSuperAdmin && isManagingStore && (
        <button
          onClick={handleExit}
          className="flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-medium text-primary"
        >
          <span>← Exit</span>
        </button>
      )}

      {storeNavItems.map((item) => {
        const isActive = pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-medium transition-colors ${
              isActive
                ? "text-primary"
                : "text-muted-foreground"
            }`}
          >
            {item.icon}
            <span className="truncate max-w-[60px]">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
