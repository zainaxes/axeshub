"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  inviteStaffUser,
  removeStaffUser,
  generateCollaboratorCode,
  revokeCollaboratorCode,
} from "@/app/dashboard/settings/actions";
import { canAddStaffAccount, getPlanEntitlements } from "@/lib/settings/entitlements";
import {
  PlanTier,
  RoleScope,
  StoreRole,
  StoreStaffMember,
  UserType,
} from "@/lib/settings/types";
import {
  Users,
  UserPlus,
  ShieldAlert,
  ShieldCheck,
  KeyRound,
  Trash2,
  Copy,
  Check,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Lock,
  Smartphone,
  Shield,
  HelpCircle,
  ArrowRight,
} from "lucide-react";

interface UsersManagerProps {
  staffList: StoreStaffMember[];
  rolesList: StoreRole[];
  planTier: PlanTier;
  collaboratorCode: string | null;
  collaboratorAccessEnabled: boolean;
}

export function UsersManager({
  staffList,
  rolesList,
  planTier,
  collaboratorCode: initialCollaboratorCode,
  collaboratorAccessEnabled: initialCollaboratorEnabled,
}: UsersManagerProps) {
  const [staff, setStaff] = useState<StoreStaffMember[]>(staffList);
  const [collaboratorCode, setCollaboratorCode] = useState<string | null>(initialCollaboratorCode);
  const [copiedCode, setCopiedCode] = useState(false);

  // Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [userType, setUserType] = useState<UserType>("admin");
  const [selectedRoleId, setSelectedRoleId] = useState<string>("");
  const [secureSigninRequired, setSecureSigninRequired] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Entitlement Calculations
  const plan = getPlanEntitlements(planTier);
  const adminUsersCount = staff.filter((s) => s.user_type === "admin").length;
  const staffLimitCheck = canAddStaffAccount(adminUsersCount, planTier);

  // Filter roles based on selected user type
  const availableRoles = rolesList.filter((r) => {
    if (userType === "pos") return r.scope === "point_of_sale";
    return true; // Admin supports all roles
  });

  // Set initial role when opening modal or switching user type
  const handleUserTypeChange = (type: UserType) => {
    setUserType(type);
    const valid = rolesList.filter((r) =>
      type === "pos" ? r.scope === "point_of_sale" : true
    );
    if (valid.length > 0) {
      setSelectedRoleId(valid[0].id);
    }
  };

  async function handleAddUser(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    const result = await inviteStaffUser({
      email,
      userType,
      roleId: selectedRoleId || (availableRoles[0]?.id ?? ""),
      secureSigninRequired,
    });

    if (result.success) {
      setSuccess(`Staff invitation sent to ${email}.`);
      setIsAddModalOpen(false);
      setEmail("");
      // Optimistic refresh
      window.location.reload();
    } else {
      setError(result.error ?? "Failed to add staff member.");
    }

    setLoading(false);
  }

  async function handleRemoveStaff(staffId: string, staffEmail: string) {
    if (!confirm(`Are you sure you want to remove ${staffEmail}?`)) return;
    setError(null);
    const result = await removeStaffUser(staffId);
    if (result.success) {
      setStaff((prev) => prev.filter((s) => s.id !== staffId));
      setSuccess(`Removed ${staffEmail}.`);
      setTimeout(() => setSuccess(null), 3000);
    } else {
      setError(result.error ?? "Failed to remove staff member.");
    }
  }

  async function handleGenerateCode() {
    setLoading(true);
    const result = await generateCollaboratorCode();
    if (result.success && result.data) {
      setCollaboratorCode(result.data.code);
      setSuccess("New collaborator code generated.");
      setTimeout(() => setSuccess(null), 3000);
    }
    setLoading(false);
  }

  async function handleRevokeCode() {
    setLoading(true);
    const result = await revokeCollaboratorCode();
    if (result.success) {
      setCollaboratorCode(null);
      setSuccess("Collaborator code revoked.");
      setTimeout(() => setSuccess(null), 3000);
    }
    setLoading(false);
  }

  function handleCopyCode() {
    if (!collaboratorCode) return;
    navigator.clipboard.writeText(collaboratorCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  }

  return (
    <div className="space-y-8 max-w-5xl pb-16">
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

      {/* TASK C1: USERS HEADER & LIMIT ENFORCEMENT */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#e9e9e0] text-neutral-900 dark:text-neutral-100 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-semibold text-foreground">Staff accounts</h2>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-muted border border-border text-foreground">
                  {adminUsersCount} of {plan.staffAccountsLimit >= 999 ? "∞" : plan.staffAccountsLimit} used
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Staff members have individual accounts with specific permissions across admin and POS registers.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                handleUserTypeChange("admin");
                setIsAddModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-neutral-200 dark:text-neutral-900 transition-colors shadow-xs"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add staff user</span>
            </button>
          </div>
        </div>

        {/* Limit Warning Banner (Visible when limit reached) */}
        {!staffLimitCheck.allowed && (
          <div className="p-3 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>
                <strong>User limit reached.</strong> Your current {plan.name} plan allows up to {plan.staffAccountsLimit} admin account. Point of Sale only users do not count toward this limit.
              </span>
            </div>
            <Link
              href="/dashboard/settings/plan"
              className="text-xs font-semibold text-amber-900 dark:text-amber-200 hover:underline shrink-0 flex items-center gap-1"
            >
              Upgrade plan <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        )}

        {/* Staff Table */}
        <div className="pt-2">
          {staff.length === 0 ? (
            <div className="text-center py-8 text-xs text-muted-foreground border border-dashed border-border rounded-lg">
              No additional staff members added. Store owner has full root administrative access.
            </div>
          ) : (
            <div className="divide-y divide-border/60 border border-border rounded-lg overflow-hidden">
              {staff.map((member) => (
                <div
                  key={member.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card hover:bg-muted/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center font-bold text-xs text-muted-foreground uppercase">
                      {member.email.slice(0, 2)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-foreground">{member.email}</span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded uppercase ${
                            member.status === "active"
                              ? "bg-[#e9e9e0] dark:bg-neutral-800/40 text-neutral-900 dark:text-neutral-100 border border-[#d6d6cb]"
                              : "bg-amber-50 dark:bg-amber-950/40 text-amber-600 border border-amber-500/20"
                          }`}
                        >
                          {member.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                        <span className="capitalize">{member.user_type} User</span>
                        <span>•</span>
                        <span>Role: <strong>{member.role_name || "Custom Role"}</strong></span>
                        {member.secure_signin_required && (
                          <>
                            <span>•</span>
                            <span className="flex items-center gap-1 text-neutral-900 dark:text-neutral-100 text-[11px]">
                              <ShieldCheck className="w-3 h-3" /> 2FA Mandated
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => handleRemoveStaff(member.id, member.email)}
                      className="p-1.5 rounded-md hover:bg-red-50 dark:hover:bg-red-950/50 text-muted-foreground hover:text-red-600 transition-colors"
                      title="Remove staff member"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* TASK C6: COLLABORATOR ACCESS SECTION */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-4">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#e9e9e0] text-neutral-900 dark:text-neutral-100 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground">Collaborators</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Give Designers, Agencies, or Freelancers temporary access to your store. Collaborators do not count toward your plan's staff limits.
              </p>
            </div>
          </div>
        </div>

        <div className="p-4 rounded-lg border border-border/80 bg-muted/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold text-foreground block">
              Collaborator request code
            </span>
            <p className="text-xs text-muted-foreground mt-0.5">
              Partners must enter this 4-digit code to request collaborator access to your admin.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {collaboratorCode ? (
              <div className="flex items-center gap-1.5">
                <span className="px-3 py-1.5 font-mono text-sm font-bold bg-background border border-border rounded-lg shadow-2xs">
                  {collaboratorCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="p-2 rounded-lg border border-border hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                  title="Copy access code"
                >
                  {copiedCode ? <Check className="w-4 h-4 text-neutral-900 dark:text-neutral-100" /> : <Copy className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGenerateCode}
                  className="p-2 rounded-lg border border-border hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                  title="Generate new code"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleRevokeCode}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-red-200 dark:border-red-900 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50"
                  title="Revoke code"
                >
                  Revoke
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={loading}
                onClick={handleGenerateCode}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-neutral-200 dark:text-neutral-900 transition-colors"
              >
                Generate collaborator code
              </button>
            )}
          </div>
        </div>
      </div>

      {/* TASK C1: ADD USER MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-xl p-6 max-w-lg w-full shadow-lg space-y-5">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <h3 className="text-base font-bold text-foreground">Add new staff user</h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddUser} className="space-y-4">
              {/* User Type Selection */}
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">
                  User Type
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label
                    className={`p-3 rounded-lg border cursor-pointer flex flex-col justify-between transition-colors ${
                      userType === "admin"
                        ? "border-neutral-900 dark:border-neutral-100 bg-[#e9e9e0]/60 dark:bg-neutral-800/20 text-[#111111] dark:text-neutral-200 dark:text-neutral-300 font-medium"
                        : "border-border bg-background hover:bg-muted/40"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold">Admin user</span>
                      <input
                        type="radio"
                        name="user_type"
                        checked={userType === "admin"}
                        onChange={() => handleUserTypeChange("admin")}
                        className="text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
                      />
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      Full access to admin, themes, orders, and all roles.
                    </span>
                  </label>

                  <label
                    className={`p-3 rounded-lg border cursor-pointer flex flex-col justify-between transition-colors ${
                      userType === "pos"
                        ? "border-neutral-900 dark:border-neutral-100 bg-[#e9e9e0]/60 dark:bg-neutral-800/20 text-[#111111] dark:text-neutral-200 dark:text-neutral-300 font-medium"
                        : "border-border bg-background hover:bg-muted/40"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold">Point of Sale user</span>
                      <input
                        type="radio"
                        name="user_type"
                        checked={userType === "pos"}
                        onChange={() => handleUserTypeChange("pos")}
                        className="text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
                      />
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      Restricted to POS floor registers &amp; Point of Sale roles.
                    </span>
                  </label>
                </div>
              </div>

              {/* Email Input */}
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  Email address <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="colleague@yourstore.com"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-neutral-400"
                />
              </div>

              {/* Role Assignment */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-foreground">
                    Role assignment
                  </label>
                  <Link
                    href="/dashboard/settings/roles"
                    className="text-[11px] text-neutral-900 dark:text-neutral-100 hover:underline"
                  >
                    Manage roles
                  </Link>
                </div>
                <select
                  value={selectedRoleId}
                  onChange={(e) => setSelectedRoleId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background"
                >
                  {availableRoles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.name} ({role.scope.replace(/_/g, " ")})
                    </option>
                  ))}
                </select>
              </div>

              {/* Secure Sign-in Method Toggle (Task 11) */}
              <div className="p-3 rounded-lg border border-border/80 bg-muted/20">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={secureSigninRequired}
                    onChange={(e) => setSecureSigninRequired(e.target.checked)}
                    className="mt-0.5 rounded text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
                  />
                  <div>
                    <span className="text-xs font-semibold text-foreground block">
                      Require secure sign-in method
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      User will be mandated to configure a passkey or two-step authentication (2FA) before gaining access.
                    </span>
                  </div>
                </label>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-border hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || (userType === "admin" && !staffLimitCheck.allowed)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-neutral-200 dark:text-neutral-900 transition-colors disabled:opacity-50 shadow-xs"
                >
                  {loading ? "Inviting..." : "Send invitation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
