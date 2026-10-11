"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { RoleScope, StoreRole } from "@/lib/settings/types";
import {
  ShieldCheck,
  Plus,
  Search,
  Filter,
  ArrowUpDown,
  Users,
  ChevronRight,
  ExternalLink,
  Lock,
  Building,
  Smartphone,
  Store,
  Layers,
} from "lucide-react";

interface RolesListViewProps {
  roles: StoreRole[];
}

export function RolesListView({ roles }: RolesListViewProps) {
  const [scopeFilter, setScopeFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "staff">("name");

  // Filtering & Sorting
  const filteredRoles = useMemo(() => {
    return roles
      .filter((role) => {
        if (scopeFilter !== "all" && role.scope !== scopeFilter) {
          return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            role.name.toLowerCase().includes(q) ||
            role.description.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "staff") {
          return (b.staff_count || 0) - (a.staff_count || 0);
        }
        return a.name.localeCompare(b.name);
      });
  }, [roles, scopeFilter, searchQuery, sortBy]);

  const getScopeIcon = (scope: RoleScope) => {
    switch (scope) {
      case "point_of_sale":
        return <Smartphone className="w-3.5 h-3.5 text-blue-600" />;
      case "store":
        return <Store className="w-3.5 h-3.5 text-neutral-900 dark:text-neutral-100" />;
      case "organization":
        return <Building className="w-3.5 h-3.5 text-purple-600" />;
    }
  };

  const getScopeLabel = (scope: RoleScope) => {
    switch (scope) {
      case "point_of_sale":
        return "Point of Sale";
      case "store":
        return "Store";
      case "organization":
        return "Organization";
    }
  };

  return (
    <div className="space-y-6 max-w-5xl pb-16">
      {/* Header and Add Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-foreground">Roles &amp; Scopes</h2>
          <p className="text-xs text-muted-foreground">
            Configure permission sets for physical register staff, online merchandisers, and organization admins.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/settings/roles/new"
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-neutral-200 dark:text-neutral-900 transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Add role</span>
          </Link>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 rounded-xl border border-border bg-card">
        {/* Scope Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          {[
            { id: "all", label: "All" },
            { id: "point_of_sale", label: "Point of Sale" },
            { id: "store", label: "Store" },
            { id: "organization", label: "Organization" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScopeFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                scopeFilter === tab.id
                  ? "bg-neutral-900 dark:bg-neutral-100 text-white font-semibold"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search & Sort Controls */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 md:w-56">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search roles..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-border bg-background focus:outline-none focus:ring-1 focus:ring-neutral-400"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-background"
          >
            <option value="name">Sort: Name (A-Z)</option>
            <option value="staff">Sort: Staff count</option>
          </select>
        </div>
      </div>

      {/* Roles List */}
      <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-2xs">
        {filteredRoles.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground">
            No roles match the selected filter.
          </div>
        ) : (
          filteredRoles.map((role) => (
            <Link
              key={role.id}
              href={`/dashboard/settings/roles/${role.id}`}
              className="p-4 flex items-center justify-between gap-4 hover:bg-muted/40 transition-colors group"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0 mt-0.5">
                  {getScopeIcon(role.scope)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-foreground group-hover:text-neutral-900 dark:text-neutral-100 dark:group-hover:text-neutral-300 transition-colors">
                      {role.name}
                    </h3>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-muted border border-border text-muted-foreground">
                      {getScopeLabel(role.scope)}
                    </span>
                    {role.is_system && (
                      <span className="text-[10px] text-muted-foreground">
                        (System)
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                    {role.description || "Custom permission set"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Users className="w-3.5 h-3.5" />
                  <span>{role.staff_count || 0}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
              </div>
            </Link>
          ))
        )}
      </div>

      {/* Role Learning Footer Link */}
      <div className="p-4 rounded-xl border border-border/80 bg-muted/20 flex items-center justify-between">
        <div className="text-xs text-muted-foreground">
          Need guidance on assigning POS vs Store permissions?
        </div>
        <a
          href="https://help.shopify.com/manual/your-account/staff-permissions"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-medium text-neutral-900 dark:text-neutral-100 hover:underline flex items-center gap-1"
        >
          <span>Learn more about roles and scopes</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    </div>
  );
}
