"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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
  ChevronDown,
  Laptop,
  Globe,
  HardDrive,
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
  const router = useRouter();

  const navTabs = [
    {
      label: "General",
      href: "/dashboard/settings",
      icon: <Sliders className="w-4 h-4 shrink-0" strokeWidth={1.5} />,
      exact: true,
    },
    {
      label: "Domains & Live",
      href: "/dashboard/settings/domains",
      icon: <Globe className="w-4 h-4 shrink-0" strokeWidth={1.5} />,
    },
    {
      label: "Connectors & Backups",
      href: "/dashboard/settings/connectors",
      icon: <HardDrive className="w-4 h-4 shrink-0" strokeWidth={1.5} />,
    },
    {
      label: "Checkout",
      href: "/dashboard/settings/checkout",
      icon: <ShoppingCart className="w-4 h-4 shrink-0" strokeWidth={1.5} />,
    },
    {
      label: "Payments",
      href: "/dashboard/settings/payments",
      icon: <Wallet className="w-4 h-4 shrink-0" strokeWidth={1.5} />,
    },
    {
      label: "Customer accounts",
      href: "/dashboard/settings/customer-accounts",
      icon: <UserCheck className="w-4 h-4 shrink-0" strokeWidth={1.5} />,
    },
    {
      label: "Notifications",
      href: "/dashboard/settings/notifications",
      icon: <Bell className="w-4 h-4 shrink-0" strokeWidth={1.5} />,
    },
    {
      label: "Privacy",
      href: "/dashboard/settings/privacy",
      icon: <Lock className="w-4 h-4 shrink-0" strokeWidth={1.5} />,
    },
    {
      label: "Policies",
      href: "/dashboard/settings/policies",
      icon: <FileText className="w-4 h-4 shrink-0" strokeWidth={1.5} />,
    },
    {
      label: "Security",
      href: "/dashboard/settings/security",
      icon: <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={1.5} />,
      exact: true,
    },
    {
      label: "Agent devices",
      href: "/dashboard/settings/devices",
      icon: <Laptop className="w-4 h-4 shrink-0" strokeWidth={1.5} />,
    },
    {
      label: "Plan & billing",
      href: "/dashboard/settings/plan",
      icon: <CreditCard className="w-4 h-4 shrink-0" strokeWidth={1.5} />,
    },
    {
      label: "Users & staff",
      href: "/dashboard/settings/users",
      icon: <Users className="w-4 h-4 shrink-0" strokeWidth={1.5} />,
    },
    {
      label: "Roles & permissions",
      href: "/dashboard/settings/roles",
      icon: <Shield className="w-4 h-4 shrink-0" strokeWidth={1.5} />,
    },
    {
      label: "Activity log",
      href: "/dashboard/settings/security/activity",
      icon: <Clock className="w-4 h-4 shrink-0" strokeWidth={1.5} />,
    },
  ];

  const currentTab = navTabs.find((tab) =>
    tab.exact ? pathname === tab.href : pathname.startsWith(tab.href)
  ) || navTabs[0];

  return (
    <div className="mb-6 space-y-4">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#a59cb0]">
        <div className="flex items-center gap-3">
          {backHref && (
            <Link
              href={backHref}
              className="p-1.5 rounded-lg hover:bg-[#bbb4c4] text-[#1f1c24] hover:text-[#000000] transition-colors"
              title="Go back"
              aria-label="Go back"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            </Link>
          )}
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-[#000000]">
              {title}
            </h1>
            <p className="text-xs text-[#1f1c24] mt-0.5">
              {subtitle}
            </p>
          </div>
        </div>
      </div>

      {/* Mobile Selector Dropdown */}
      <div className="block sm:hidden">
        <label htmlFor="settings-tab-select" className="sr-only">
          Select Settings Section
        </label>
        <div className="relative">
          <select
            id="settings-tab-select"
            value={currentTab.href}
            onChange={(e) => router.push(e.target.value)}
            className="w-full h-9 appearance-none rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3.5 text-xs font-medium text-[#000000] focus:border-[#000000] focus:outline-none pr-9"
          >
            {navTabs.map((tab) => (
              <option key={tab.href} value={tab.href}>
                {tab.label}
              </option>
            ))}
          </select>
          <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#3d3745]">
            <ChevronDown className="w-4 h-4" strokeWidth={1.5} />
          </div>
        </div>
      </div>

      {/* Desktop Navigation Tabs */}
      <div className="hidden sm:flex items-center gap-1 overflow-x-auto pb-1 scrollbar-thin border-b border-[#a59cb0]">
        {navTabs.map((tab) => {
          const isActive = tab.exact
            ? pathname === tab.href
            : pathname.startsWith(tab.href);

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex items-center gap-2 px-3 py-2 text-xs rounded-t-lg whitespace-nowrap transition-colors border-b-2 -mb-[2px] ${
                isActive
                  ? "border-[#000000] text-[#000000] bg-[#bbb4c4] font-semibold"
                  : "border-transparent text-[#1f1c24] font-medium hover:text-[#000000] hover:bg-[#bbb4c4]/60"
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
