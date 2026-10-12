"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sliders,
  CreditCard,
  Users,
  ShieldCheck,
  Clock,
  ArrowLeft,
  ShoppingCart,
  Wallet,
  UserCheck,
  Bell,
  Lock,
  FileText,
  Shield,
  Zap,
} from "lucide-react";

interface SettingsNavHeaderProps {
  title?: string;
  subtitle?: string;
  backHref?: string;
}

export function SettingsNavHeader({
  title = "Settings",
  subtitle = "Configure store details, regional defaults, access control, and plans.",
  backHref,
}: SettingsNavHeaderProps) {
  const pathname = usePathname();

  const navTabs = [
    {
      label: "General",
      href: "/dashboard/settings",
      icon: <Sliders className="w-4 h-4" />,
      exact: true,
    },
    {
      label: "Checkout",
      href: "/dashboard/settings/checkout",
      icon: <ShoppingCart className="w-4 h-4" />,
    },
    {
      label: "Payments",
      href: "/dashboard/settings/payments",
      icon: <Wallet className="w-4 h-4" />,
    },
    {
      label: "Customer Accounts",
      href: "/dashboard/settings/customer-accounts",
      icon: <UserCheck className="w-4 h-4" />,
    },
    {
      label: "Notifications",
      href: "/dashboard/settings/notifications",
      icon: <Bell className="w-4 h-4" />,
    },
    {
      label: "Privacy",
      href: "/dashboard/settings/privacy",
      icon: <Lock className="w-4 h-4" />,
    },
    {
      label: "Policies",
      href: "/dashboard/settings/policies",
      icon: <FileText className="w-4 h-4" />,
    },
    {
      label: "Security",
      href: "/dashboard/settings/security",
      icon: <ShieldCheck className="w-4 h-4" />,
      exact: true,
    },
    {
      label: "Plan & Billing",
      href: "/dashboard/settings/plan",
      icon: <CreditCard className="w-4 h-4" />,
    },
    {
      label: "Users & Staff",
      href: "/dashboard/settings/users",
      icon: <Users className="w-4 h-4" />,
    },
    {
      label: "Roles & Permissions",
      href: "/dashboard/settings/roles",
      icon: <Shield className="w-4 h-4" />,
    },
    {
      label: "Zed Agent & AI",
      href: "/dashboard/settings/zed",
      icon: <Zap className="w-4 h-4 text-neutral-900 dark:text-neutral-100" />,
    },
    {
      label: "Activity Log",
      href: "/dashboard/settings/security/activity",
      icon: <Clock className="w-4 h-4" />,
    },
  ];

  return (
    <div className="mb-6 space-y-4">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-border/70">
        <div className="flex items-center gap-3">
          {backHref && (
            <Link
              href={backHref}
              className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              title="Go back"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
          )}
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
              {title}
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              {subtitle}
            </p>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none border-b border-border">
        {navTabs.map((tab) => {
          const isActive = tab.exact
            ? pathname === tab.href
            : pathname.startsWith(tab.href);

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex items-center gap-2 px-3 py-2 text-xs sm:text-sm font-medium rounded-t-md whitespace-nowrap transition-colors border-b-2 -mb-[2px] ${
                isActive
                  ? "border-neutral-900 dark:border-neutral-100 text-neutral-900 dark:text-neutral-100 dark:text-neutral-700 bg-[#e9e9e0]/60 dark:bg-neutral-800/20 font-semibold"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/60"
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
