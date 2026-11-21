"use client";

import React, { useState } from "react";
import Link from "next/link";
import { confirmDialog } from "@/components/ui/feedback";
import {
  inviteStaffUser,
  removeStaffUser,
  generateCollaboratorCode,
  revokeCollaboratorCode,
} from "@/app/dashboard/settings/actions";
import { canAddStaffAccount, getPlanEntitlements } from "@/lib/settings/entitlements";
import {
  PlanTier,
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
  ChevronRight,
  X,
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
      setSuccess(result.warning || `Staff invitation sent to ${email}.`);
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
    const ok = await confirmDialog({
      title: "Remove staff member",
      message: `Are you sure you want to remove ${staffEmail}?`,
      confirmLabel: "Remove",
      destructive: true,
    });
    if (!ok) return;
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
        <div className="flex items-center gap-2 p-3 text-sm text-[#7f1d1d] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg">
          <AlertCircle className="w-4 h-4 shrink-0 text-[#7f1d1d]" strokeWidth={1.5} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 p-3 text-sm text-black bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-black" strokeWidth={1.5} />
          <span>{success}</span>
        </div>
      )}

      {/* USERS HEADER & LIMIT ENFORCEMENT */}
      <div className="rounded-lg border border-[#E5E5E5] bg-white p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-md bg-white border border-[#E5E5E5] text-black flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-base font-semibold text-[#000000]">Staff accounts</h2>
                <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-white border border-[#E5E5E5] text-[#000000] tabular-nums">
                  {adminUsersCount} of {plan.staffAccountsLimit >= 999 ? "unlimited" : plan.staffAccountsLimit} used
                </span>
              </div>
              <p className="text-xs text-black mt-0.5">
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
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-black text-white hover:bg-neutral-800 text-white transition-colors"
            >
              <UserPlus className="w-4 h-4" strokeWidth={1.5} />
              <span>Add staff user</span>
            </button>
          </div>
        </div>

        {/* Limit Warning Banner */}
        {!staffLimitCheck.allowed && (
          <div className="p-3 rounded-md border border-[#E5E5E5] bg-[#F5F5F5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-black">
              <ShieldAlert className="w-4 h-4 shrink-0 text-black" strokeWidth={1.5} />
              <span>
                <strong className="font-semibold">User limit reached.</strong> Your current {plan.name} plan allows up to {plan.staffAccountsLimit} admin account. Point of Sale only users do not count toward this limit.
              </span>
            </div>
            <Link
              href="/dashboard/settings/plan"
              className="text-xs font-medium text-[#000000] hover:underline shrink-0 flex items-center gap-1"
            >
              <span>Upgrade plan</span>
              <ChevronRight className="w-3.5 h-3.5 text-black" strokeWidth={1.5} />
            </Link>
          </div>
        )}

        {/* Staff Table */}
        <div className="pt-2">
          {staff.length === 0 ? (
            <div className="text-center py-8 text-xs text-black border border-dashed border-[#E5E5E5] rounded-lg bg-[#FAFAFA]/60">
              No additional staff members added. Store owner has full root administrative access.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E5E5] border border-[#E5E5E5] rounded-lg overflow-hidden">
              {staff.map((member) => (
                <div
                  key={member.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white hover:bg-[#FAFAFA] transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-white border border-[#E5E5E5] flex items-center justify-center font-semibold text-xs text-[#000000]">
                      {member.email.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-[#000000]">{member.email}</span>
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full capitalize ${
                            member.status === "active"
                              ? "bg-[#F5F5F5] text-black border border-[#E5E5E5]"
                              : "bg-[#F5F5F5] text-black border border-[#E5E5E5]"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              member.status === "active" ? "bg-black text-white" : "bg-[#E5E5E5]"
                            }`}
                          />
                          {member.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-black mt-0.5 flex-wrap">
                        <span className="capitalize">{member.user_type} user</span>
                        <span>•</span>
                        <span>
                          Role: <strong className="font-medium text-[#000000]">{member.role_name || "Custom role"}</strong>
                        </span>
                        {member.secure_signin_required && (
                          <>
                            <span>•</span>
                            <span className="flex items-center gap-1 text-black text-[11px] font-medium">
                              <ShieldCheck className="w-3.5 h-3.5 text-black" strokeWidth={1.5} />
                              2FA mandated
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
                      className="p-1.5 rounded-md hover:bg-[#F5F5F5] text-[#737373] hover:text-[#7f1d1d] transition-colors"
                      title="Remove staff member"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* COLLABORATOR ACCESS SECTION */}
      <div className="rounded-lg border border-[#E5E5E5] bg-white p-6 space-y-4">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-md bg-white border border-[#E5E5E5] text-black flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#000000]">Collaborators</h2>
              <p className="text-xs text-black mt-0.5">
                Give designers, agencies, or freelancers temporary access to your store. Collaborators do not count toward your plan&apos;s staff limits.
              </p>
            </div>
          </div>
        </div>

        <div className="p-4 rounded-md border border-[#E5E5E5] bg-[#FAFAFA] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold text-[#000000] block">
              Collaborator request code
            </span>
              <p className="text-xs text-black mt-0.5">
              Partners must enter this 4-digit code to request collaborator access to your admin.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {collaboratorCode ? (
              <div className="flex items-center gap-1.5">
                <span className="px-3 py-1.5 font-mono tabular-nums text-sm font-semibold bg-white border border-[#E5E5E5] text-[#000000] rounded-md">
                  {collaboratorCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="p-2 rounded-md border border-[#E5E5E5] bg-white hover:bg-white text-black hover:text-[#000000] transition-colors"
                  title="Copy access code"
                >
                  {copiedCode ? (
                    <Check className="w-4 h-4 text-black" strokeWidth={1.5} />
                  ) : (
                    <Copy className="w-4 h-4" strokeWidth={1.5} />
                  )}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGenerateCode}
                  className="p-2 rounded-md border border-[#E5E5E5] bg-white hover:bg-white text-black hover:text-[#000000] transition-colors"
                  title="Generate new code"
                >
                  <RefreshCw className="w-4 h-4" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleRevokeCode}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#E5E5E5] bg-white text-[#7f1d1d] hover:bg-[#F5F5F5] transition-colors"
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
                className="px-3.5 py-1.5 text-xs font-medium rounded-md bg-black text-white hover:bg-neutral-800 text-white transition-colors"
              >
                Generate collaborator code
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ADD USER MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#000000]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E5E5] rounded-lg p-6 max-w-lg w-full shadow-xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E5]">
              <h3 className="text-base font-semibold text-[#000000]">Add new staff user</h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                aria-label="Close modal"
                className="p-1 rounded-md text-[#737373] hover:text-[#000000] hover:bg-white transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleAddUser} className="space-y-4">
              {/* User Type Selection */}
              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1.5">
                  User type
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label
                    className={`p-3 rounded-md border cursor-pointer flex flex-col justify-between transition-colors ${
                      userType === "admin"
                        ? "border-[#000000] bg-white text-[#000000]"
                        : "border-[#E5E5E5] bg-white hover:bg-[#FAFAFA] text-[#000000]"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold">Admin user</span>
                      <input
                        type="radio"
                        name="user_type"
                        checked={userType === "admin"}
                        onChange={() => handleUserTypeChange("admin")}
                        className="accent-black"
                      />
                    </div>
                    <span className="text-[11px] text-black">
                      Full access to admin, themes, orders, and all roles.
                    </span>
                  </label>

                  <label
                    className={`p-3 rounded-md border cursor-pointer flex flex-col justify-between transition-colors ${
                      userType === "pos"
                        ? "border-[#000000] bg-white text-[#000000]"
                        : "border-[#E5E5E5] bg-white hover:bg-[#FAFAFA] text-[#000000]"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold">Point of Sale user</span>
                      <input
                        type="radio"
                        name="user_type"
                        checked={userType === "pos"}
                        onChange={() => handleUserTypeChange("pos")}
                        className="accent-black"
                      />
                    </div>
                    <span className="text-[11px] text-black">
                      Restricted to POS floor registers and Point of Sale roles.
                    </span>
                  </label>
                </div>
              </div>

              {/* Email Input */}
              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1">
                  Email address <span className="text-[#7f1d1d]">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="colleague@yourstore.com"
                  className="w-full px-3 py-2 text-sm rounded-md border border-[#E5E5E5] bg-white text-[#000000] focus:outline-none focus:border-black"
                />
              </div>

              {/* Role Assignment */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-[#000000]">
                    Role assignment
                  </label>
                  <Link
                    href="/dashboard/settings/roles"
                    className="text-[11px] text-[#000000] underline hover:text-black"
                  >
                    Manage roles
                  </Link>
                </div>
                <select
                  value={selectedRoleId}
                  onChange={(e) => setSelectedRoleId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-md border border-[#E5E5E5] bg-white text-[#000000] focus:outline-none focus:border-black"
                >
                  {availableRoles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.name} ({role.scope.replace(/_/g, " ")})
                    </option>
                  ))}
                </select>
              </div>

              {/* Secure Sign-in Method Toggle */}
              <div className="p-3 rounded-md border border-[#E5E5E5] bg-[#FAFAFA]">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={secureSigninRequired}
                    onChange={(e) => setSecureSigninRequired(e.target.checked)}
                    className="mt-0.5 rounded border-[#E5E5E5] accent-black"
                  />
                  <div>
            <span className="text-xs font-semibold text-[#000000] block">
                      Require secure sign-in method
                    </span>
                    <span className="text-[11px] text-black">
                      User will be mandated to configure a passkey or two-step authentication (2FA) before gaining access.
                    </span>
                  </div>
                </label>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E5E5E5]">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-3.5 py-2 text-xs font-medium rounded-md border border-[#E5E5E5] bg-white text-[#000000] hover:bg-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || (userType === "admin" && !staffLimitCheck.allowed)}
                  className="px-4 py-2 text-xs font-medium rounded-md bg-black text-white hover:bg-neutral-800 text-white transition-colors disabled:opacity-50"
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
