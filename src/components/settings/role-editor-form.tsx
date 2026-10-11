"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  createStoreRole,
  updateStoreRole,
  deleteStoreRole,
} from "@/app/dashboard/settings/actions";
import { PERMISSION_GROUPS } from "@/lib/settings/permissions-catalog";
import { RoleScope, StoreRole } from "@/lib/settings/types";
import {
  ShieldCheck,
  Search,
  Check,
  ChevronDown,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Lock,
  Smartphone,
  Store,
  Building,
  SlidersHorizontal,
} from "lucide-react";

interface RoleEditorFormProps {
  initialRole?: StoreRole;
}

export function RoleEditorForm({ initialRole }: RoleEditorFormProps) {
  const router = useRouter();
  const isEditing = Boolean(initialRole?.id);

  // Form Fields
  const [name, setName] = useState(initialRole?.name || "");
  const [description, setDescription] = useState(initialRole?.description || "");
  const [scope, setScope] = useState<RoleScope>(initialRole?.scope || "point_of_sale");
  const [grantManagerApproval, setGrantManagerApproval] = useState(
    initialRole?.grant_manager_approval || false
  );

  // Permission selection state: Map of key -> { selected: boolean, requiresManagerApproval: boolean }
  const [selectedPermissions, setSelectedPermissions] = useState<
    Record<string, { selected: boolean; requiresManagerApproval: boolean }>
  >(() => {
    const initialMap: Record<string, { selected: boolean; requiresManagerApproval: boolean }> = {};
    if (initialRole?.permissions) {
      initialRole.permissions.forEach((p) => {
        initialMap[p.permission_key] = {
          selected: true,
          requiresManagerApproval: Boolean(p.requires_manager_approval),
        };
      });
    }
    return initialMap;
  });

  // UI accordion state: which groups are expanded
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => {
    const initialExp: Record<string, boolean> = {};
    PERMISSION_GROUPS.forEach((g) => {
      initialExp[g.id] = true; // expanded by default
    });
    return initialExp;
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Filter groups & permissions based on search
  const filteredGroups = useMemo(() => {
    if (!searchQuery.trim()) return PERMISSION_GROUPS;
    const q = searchQuery.toLowerCase();
    return PERMISSION_GROUPS.map((group) => {
      const matching = group.permissions.filter(
        (p) =>
          p.label.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      );
      return {
        ...group,
        permissions: matching,
      };
    }).filter((group) => group.permissions.length > 0);
  }, [searchQuery]);

  // Group selection helpers
  const togglePermission = (key: string) => {
    setSelectedPermissions((prev) => {
      const current = prev[key]?.selected;
      return {
        ...prev,
        [key]: {
          selected: !current,
          requiresManagerApproval: prev[key]?.requiresManagerApproval || false,
        },
      };
    });
  };

  const toggleApproval = (key: string) => {
    setSelectedPermissions((prev) => ({
      ...prev,
      [key]: {
        selected: true, // ensure it's selected
        requiresManagerApproval: !prev[key]?.requiresManagerApproval,
      },
    }));
  };

  const toggleGroupSelectAll = (groupId: string) => {
    const group = PERMISSION_GROUPS.find((g) => g.id === groupId);
    if (!group) return;

    const allSelected = group.permissions.every(
      (p) => selectedPermissions[p.key]?.selected
    );

    setSelectedPermissions((prev) => {
      const next = { ...prev };
      group.permissions.forEach((p) => {
        next[p.key] = {
          selected: !allSelected,
          requiresManagerApproval: prev[p.key]?.requiresManagerApproval || false,
        };
      });
      return next;
    });
  };

  const handleSelectAll = () => {
    setSelectedPermissions((prev) => {
      const next = { ...prev };
      PERMISSION_GROUPS.forEach((group) => {
        group.permissions.forEach((p) => {
          next[p.key] = {
            selected: true,
            requiresManagerApproval: prev[p.key]?.requiresManagerApproval || false,
          };
        });
      });
      return next;
    });
  };

  const handleDeselectAll = () => {
    setSelectedPermissions({});
  };

  const handleExpandAll = () => {
    const next: Record<string, boolean> = {};
    PERMISSION_GROUPS.forEach((g) => {
      next[g.id] = true;
    });
    setExpandedGroups(next);
  };

  const handleCollapseAll = () => {
    setExpandedGroups({});
  };

  // Submit Handler
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    const permissionsPayload = Object.entries(selectedPermissions)
      .filter(([_, val]) => val.selected)
      .map(([key, val]) => ({
        permissionKey: key,
        requiresManagerApproval: Boolean(val.requiresManagerApproval),
      }));

    if (isEditing && initialRole) {
      const result = await updateStoreRole(initialRole.id, {
        name,
        description,
        scope,
        grantManagerApproval,
        permissions: permissionsPayload,
      });

      if (result.success) {
        setSuccess("Role updated successfully.");
        setTimeout(() => router.push("/dashboard/settings/roles"), 1000);
      } else {
        setError(result.error ?? "Failed to update role.");
      }
    } else {
      const result = await createStoreRole({
        name,
        description,
        scope,
        grantManagerApproval,
        permissions: permissionsPayload,
      });

      if (result.success) {
        setSuccess("Role created successfully.");
        setTimeout(() => router.push("/dashboard/settings/roles"), 1000);
      } else {
        setError(result.error ?? "Failed to create role.");
      }
    }

    setSaving(false);
  }

  async function handleDelete() {
    if (!initialRole) return;
    if (!confirm(`Are you sure you want to permanently delete role "${initialRole.name}"?`)) return;

    setDeleting(true);
    const result = await deleteStoreRole(initialRole.id);
    if (result.success) {
      router.push("/dashboard/settings/roles");
    } else {
      setError(result.error ?? "Failed to delete role.");
      setDeleting(false);
    }
  }

  // Count total selected
  const totalSelected = Object.values(selectedPermissions).filter((v) => v.selected).length;

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl pb-16">
      {/* Notifications */}
      {error && (
        <div className="flex items-center gap-2 p-3 text-sm text-red-700 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 p-3 text-sm text-[#111111] dark:text-neutral-200 bg-[#e9e9e0] dark:bg-neutral-800/40 border border-[#d6d6cb] dark:border-neutral-700 rounded-lg">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* TASK C3: ROLE METADATA CARD */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-semibold text-foreground">Role details</h2>
          <p className="text-xs text-muted-foreground">
            Define role name, descriptive summary, target platform scope, and manager approval rights.
          </p>
        </div>

        <div className="space-y-4 pt-1">
          {/* Role Name */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-foreground">
                Role name <span className="text-red-500">*</span>
              </label>
              <span className="text-[11px] text-muted-foreground">{name.length} / 50</span>
            </div>
            <input
              type="text"
              required
              maxLength={50}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Senior Merchandiser"
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-neutral-400"
            />
          </div>

          {/* Role Description */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-foreground">
                Description
              </label>
              <span className="text-[11px] text-muted-foreground">{description.length} / 250</span>
            </div>
            <textarea
              rows={2}
              maxLength={250}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summarize the staff responsibilities and operational boundaries..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-neutral-400"
            />
          </div>

          {/* Scope Selector */}
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Scope
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  id: "point_of_sale" as RoleScope,
                  label: "Point of Sale",
                  icon: <Smartphone className="w-4 h-4 text-blue-600" />,
                  desc: "Restricted to physical store registers & floor devices.",
                },
                {
                  id: "store" as RoleScope,
                  label: "Store",
                  icon: <Store className="w-4 h-4 text-neutral-900 dark:text-neutral-100" />,
                  desc: "Online store products, discounts, and orders.",
                },
                {
                  id: "organization" as RoleScope,
                  label: "Organization",
                  icon: <Building className="w-4 h-4 text-purple-600" />,
                  desc: "Across all locations, apps, and administrative channels.",
                },
              ].map((item) => (
                <label
                  key={item.id}
                  className={`p-3 rounded-lg border cursor-pointer flex flex-col justify-between transition-colors ${
                    scope === item.id
                      ? "border-neutral-900 dark:border-neutral-100 bg-[#e9e9e0]/60 dark:bg-neutral-800/20 text-[#111111] dark:text-neutral-200 dark:text-neutral-300 font-medium"
                      : "border-border bg-background hover:bg-muted/40"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1.5">
                      {item.icon}
                      <span className="text-xs font-semibold">{item.label}</span>
                    </div>
                    <input
                      type="radio"
                      name="role_scope"
                      checked={scope === item.id}
                      onChange={() => setScope(item.id)}
                      className="text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
                    />
                  </div>
                  <span className="text-[11px] text-muted-foreground">{item.desc}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Grant Manager Approval Toggle (Task 16) */}
          <div className="p-3.5 rounded-lg border border-border bg-muted/20 flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-semibold text-foreground block">
                Grant manager approval
              </span>
              <p className="text-xs text-muted-foreground mt-0.5">
                Allows staff with this role to override and approve actions that require manager approval, such as unverified returns, cash kicks, or policy overrides.
              </p>
            </div>
            <input
              type="checkbox"
              checked={grantManagerApproval}
              onChange={(e) => setGrantManagerApproval(e.target.checked)}
              className="mt-1 rounded text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400 w-4 h-4 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* TASK C4 / Tasks 15-20: PERMISSION SELECTION ENGINE */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/70">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-foreground">Permissions</h2>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#e9e9e0] dark:bg-neutral-800/40 text-neutral-900 dark:text-neutral-100 dark:text-neutral-300 border border-[#d6d6cb]">
                {totalSelected} selected
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Select granular parent groups and child functions. Toggle manager approval per action.
            </p>
          </div>

          {/* Top Quick Actions */}
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={handleSelectAll}
              className="px-2.5 py-1 rounded border border-border hover:bg-muted text-foreground"
            >
              Select all
            </button>
            <button
              type="button"
              onClick={handleDeselectAll}
              className="px-2.5 py-1 rounded border border-border hover:bg-muted text-muted-foreground"
            >
              Deselect all
            </button>
            <span className="text-muted-foreground">|</span>
            <button
              type="button"
              onClick={handleExpandAll}
              className="text-muted-foreground hover:text-foreground"
            >
              Expand all
            </button>
            <button
              type="button"
              onClick={handleCollapseAll}
              className="text-muted-foreground hover:text-foreground"
            >
              Collapse all
            </button>
          </div>
        </div>

        {/* Search Permissions */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search permissions by keyword..."
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-border bg-background focus:outline-none focus:ring-1 focus:ring-neutral-400"
          />
        </div>

        {/* Accordion Groups */}
        <div className="space-y-3 pt-2">
          {filteredGroups.map((group) => {
            const isExpanded = expandedGroups[group.id] ?? true;
            const selectedInGroup = group.permissions.filter(
              (p) => selectedPermissions[p.key]?.selected
            ).length;
            const allInGroupSelected = selectedInGroup === group.permissions.length;

            return (
              <div
                key={group.id}
                className="rounded-lg border border-border/80 bg-background overflow-hidden"
              >
                {/* Group Header */}
                <div className="p-3 bg-muted/30 flex items-center justify-between gap-3 select-none">
                  <div
                    className="flex items-center gap-2.5 flex-1 cursor-pointer"
                    onClick={() =>
                      setExpandedGroups((prev) => ({
                        ...prev,
                        [group.id]: !isExpanded,
                      }))
                    }
                  >
                    <button type="button" className="text-muted-foreground">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </button>
                    <span className="text-xs font-bold text-foreground">
                      {group.name}
                    </span>
                    <span className="text-[11px] font-semibold text-muted-foreground font-mono">
                      {selectedInGroup}/{group.permissions.length} visible selected
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleGroupSelectAll(group.id)}
                    className="text-[11px] font-medium text-neutral-900 dark:text-neutral-100 hover:underline"
                  >
                    {allInGroupSelected ? "Deselect group" : "Select all"}
                  </button>
                </div>

                {/* Group Child Permissions */}
                {isExpanded && (
                  <div className="p-3 divide-y divide-border/60 space-y-2">
                    {group.permissions.map((perm) => {
                      const isSelected = selectedPermissions[perm.key]?.selected ?? false;
                      const requiresApproval =
                        selectedPermissions[perm.key]?.requiresManagerApproval ?? false;

                      return (
                        <div
                          key={perm.key}
                          className="pt-2 first:pt-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <label className="flex items-start gap-2.5 cursor-pointer flex-1">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => togglePermission(perm.key)}
                              className="mt-0.5 rounded text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400 w-4 h-4"
                            />
                            <div>
                              <span className="text-xs font-semibold text-foreground block">
                                {perm.label}
                              </span>
                              <span className="text-[11px] text-muted-foreground">
                                {perm.description}
                              </span>
                            </div>
                          </label>

                          {/* Per-permission Manager Approval Switch (Task 16) */}
                          {perm.requiresManagerApprovalSupported && (
                            <label className="flex items-center gap-2 text-[11px] text-muted-foreground self-end sm:self-center cursor-pointer shrink-0">
                              <span>Manager approval required</span>
                              <input
                                type="checkbox"
                                checked={requiresApproval}
                                onChange={() => toggleApproval(perm.key)}
                                className="rounded text-amber-600 focus:ring-amber-500 w-3.5 h-3.5"
                              />
                            </label>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Form Action Buttons */}
      <div className="flex items-center justify-between gap-4 pt-4 border-t border-border">
        {isEditing && !initialRole?.is_system ? (
          <button
            type="button"
            disabled={deleting}
            onClick={handleDelete}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            <span>{deleting ? "Deleting..." : "Delete role"}</span>
          </button>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/dashboard/settings/roles")}
            className="px-3.5 py-2 text-xs font-medium rounded-lg border border-border hover:bg-muted"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-xs font-semibold rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-neutral-200 dark:text-neutral-900 transition-colors disabled:opacity-50 shadow-xs"
          >
            {saving
              ? "Saving role..."
              : isEditing
              ? "Save role changes"
              : "Create role"}
          </button>
        </div>
      </div>
    </form>
  );
}
