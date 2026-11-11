"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { RoleScope, StoreRole } from "@/lib/settings/types";
import {
  Plus,
  Search,
  Users,
  ChevronRight,
  Building,
  Smartphone,
  Store,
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
        return <Smartphone className="w-4 h-4 text-[#5c5952]" strokeWidth={1.5} />;
      case "store":
        return <Store className="w-4 h-4 text-[#5c5952]" strokeWidth={1.5} />;
      case "organization":
        return <Building className="w-4 h-4 text-[#5c5952]" strokeWidth={1.5} />;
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
          <h2 className="text-base font-semibold text-[#1a1917]">Roles and scopes</h2>
          <p className="text-xs text-[#5c5952]">
            Configure permission sets for physical register staff, online merchandisers, and organization admins.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/settings/roles/new"
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#1a1917] hover:bg-[#2c2a27] text-[#fdfcf9] transition-colors"
          >
            <Plus className="w-4 h-4" strokeWidth={1.5} />
            <span>Add role</span>
          </Link>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 rounded-lg border border-[#e4e2da] bg-[#fdfcf9]">
        {/* Scope Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0">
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
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                scopeFilter === tab.id
                  ? "bg-[#1a1917] text-[#fdfcf9]"
                  : "text-[#5c5952] hover:text-[#1a1917] hover:bg-[#efeee8]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search & Sort Controls */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 md:w-56">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#68645b]" strokeWidth={1.5} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search roles..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] focus:outline-none focus:border-[#1a1917]"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="text-xs px-2.5 py-1.5 rounded-md border border-[#dcd9cf] bg-[#fdfcf9] text-[#1a1917] focus:outline-none focus:border-[#1a1917]"
          >
            <option value="name">Sort: Name (A-Z)</option>
            <option value="staff">Sort: Staff count</option>
          </select>
        </div>
      </div>

      {/* Roles List */}
      <div className="rounded-lg border border-[#e4e2da] bg-[#fdfcf9] divide-y divide-[#e4e2da] overflow-hidden">
        {filteredRoles.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#5c5952]">
            No roles match the selected filter.
          </div>
        ) : (
          filteredRoles.map((role) => (
            <Link
              key={role.id}
              href={`/dashboard/settings/roles/${role.id}`}
              className="p-4 flex items-center justify-between gap-4 hover:bg-[#f7f6f2] transition-colors"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-md bg-[#efeee8] border border-[#e4e2da] flex items-center justify-center shrink-0 mt-0.5">
                  {getScopeIcon(role.scope)}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-semibold text-[#1a1917]">
                      {role.name}
                    </h3>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#efeee8] border border-[#dcd9cf] text-[#5c5952]">
                      {getScopeLabel(role.scope)}
                    </span>
                    {role.is_system && (
                      <span className="text-[11px] text-[#68645b]">
                        System
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#5c5952] mt-0.5 line-clamp-1">
                    {role.description || "Custom permission set"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="flex items-center gap-1.5 text-xs text-[#5c5952] tabular-nums">
                  <Users className="w-3.5 h-3.5 text-[#68645b]" strokeWidth={1.5} />
                  <span>{role.staff_count || 0}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-[#68645b]" strokeWidth={1.5} />
              </div>
            </Link>
          ))
        )}
      </div>

      {/* Role Routing Footer Link */}
      <div className="p-4 rounded-lg border border-[#e4e2da] bg-[#efeee8]/60 flex items-center justify-between gap-4">
        <div className="text-xs text-[#5c5952]">
          Assign POS, Store, or Organization scopes before inviting team members.
        </div>
        <Link
          href="/dashboard/settings/users"
          className="text-xs font-medium text-[#1a1917] hover:underline flex items-center gap-1 shrink-0"
        >
          <span>Manage user assignments</span>
          <ChevronRight className="w-3.5 h-3.5 text-[#68645b]" strokeWidth={1.5} />
        </Link>
      </div>
    </div>
  );
}
