"use client";

import React, { useState } from "react";
import {
  RotateCcw,
  Lock,
  FileText,
  Truck,
  Building2,
  Scale,
  Plus,
  ChevronRight,
  MoreVertical,
  Sliders,
  CheckCircle2,
  AlertCircle,
  Eye,
  Sparkles,
} from "lucide-react";
import {
  StorePolicy,
  StorePolicyRule,
  PolicyType,
} from "@/lib/settings/privacy-policy-types";
import { PolicyEditorModal } from "./policy-editor-modal";
import { PolicyRuleModal } from "./policy-rule-modal";

interface PoliciesViewProps {
  initialPolicies: StorePolicy[];
  initialRules: StorePolicyRule[];
}

export function PoliciesView({ initialPolicies, initialRules }: PoliciesViewProps) {
  const [policies, setPolicies] = useState<StorePolicy[]>(initialPolicies);
  const [rules, setRules] = useState<StorePolicyRule[]>(initialRules);

  const [selectedPolicy, setSelectedPolicy] = useState<StorePolicy | null>(null);
  const [selectedRule, setSelectedRule] = useState<StorePolicyRule | null>(null);
  const [isRuleModalOpen, setIsRuleModalOpen] = useState(false);
  const [showOverflowMenu, setShowOverflowMenu] = useState(false);

  const getPolicyIcon = (type: PolicyType) => {
    switch (type) {
      case "return_refund":
        return <RotateCcw className="w-5 h-5 text-muted-foreground" />;
      case "privacy":
        return <Lock className="w-5 h-5 text-muted-foreground" />;
      case "terms_of_service":
        return <FileText className="w-5 h-5 text-muted-foreground" />;
      case "shipping":
        return <Truck className="w-5 h-5 text-muted-foreground" />;
      case "contact_information":
        return <Building2 className="w-5 h-5 text-muted-foreground" />;
      case "legal_notice":
        return <Scale className="w-5 h-5 text-muted-foreground" />;
    }
  };

  const getStatusBadge = (policy: StorePolicy) => {
    if (policy.status === "published") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#e9e9e0] text-neutral-900 dark:text-neutral-100 dark:text-neutral-700 border border-[#d6d6cb]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#e9e9e0]0" />
          Published
        </span>
      );
    }
    if (policy.status === "automated") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
          Automated
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-[11px] font-medium bg-muted text-muted-foreground border border-border">
        No policy set
      </span>
    );
  };

  const activeRulesCount = rules.filter((r) => r.is_active).length;

  return (
    <div className="space-y-6 max-w-2xl mx-auto pb-20">
      {/* SECTION 1: DEFAULT RULES (Task 66) */}
      <div className="space-y-2.5">
        <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={() => {
              if (rules.length > 0) {
                setSelectedRule(rules[0]);
              } else {
                setSelectedRule(null);
              }
              setIsRuleModalOpen(true);
            }}
            className="w-full flex items-center justify-between p-4 hover:bg-muted/40 transition-colors group text-left"
          >
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-foreground">Default rules</h3>
              <div className="pt-0.5">
                {activeRulesCount > 0 ? (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-[11px] font-medium bg-muted text-foreground border border-border">
                    {activeRulesCount} active rule{activeRulesCount > 1 ? "s" : ""}
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-medium bg-muted text-muted-foreground border border-border">
                    No rules set
                  </span>
                )}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform shrink-0" />
          </button>
        </div>

        {/* Add Rule Button Card */}
        <button
          type="button"
          onClick={() => {
            setSelectedRule(null);
            setIsRuleModalOpen(true);
          }}
          className="w-full flex items-center gap-2 p-3.5 rounded-2xl border border-border bg-card hover:bg-muted/40 transition-colors text-foreground font-semibold text-xs shadow-sm"
        >
          <div className="p-1 rounded-lg bg-[#e9e9e0] text-neutral-900 dark:text-neutral-100 dark:text-neutral-700">
            <Plus className="w-4 h-4" />
          </div>
          <span>Add rule</span>
        </button>
      </div>

      {/* SECTION 2: WRITTEN POLICIES (Tasks 67, 68) */}
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-4 px-1">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Written policies</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              By default, policies appear in the footer of your online store and checkout
            </p>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowOverflowMenu(!showOverflowMenu)}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              title="More options"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {showOverflowMenu && (
              <div className="absolute right-0 top-full mt-1 w-52 rounded-xl border border-border bg-card shadow-lg py-1.5 z-20 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setShowOverflowMenu(false);
                    // Open first policy in editor
                    if (policies.length > 0) setSelectedPolicy(policies[0]);
                  }}
                  className="w-full px-3.5 py-2 text-left hover:bg-muted flex items-center gap-2 text-foreground"
                >
                  <Eye className="w-3.5 h-3.5 text-muted-foreground" />
                  Inspect Policy Content
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowOverflowMenu(false);
                    setSelectedRule(null);
                    setIsRuleModalOpen(true);
                  }}
                  className="w-full px-3.5 py-2 text-left hover:bg-muted flex items-center gap-2 text-foreground"
                >
                  <Plus className="w-3.5 h-3.5 text-muted-foreground" />
                  Configure Return Rules
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Written Policies List */}
        <div className="rounded-2xl border border-border bg-card shadow-sm divide-y divide-border/60 overflow-hidden">
          {policies.map((policy) => (
            <button
              key={policy.id}
              type="button"
              onClick={() => setSelectedPolicy(policy)}
              className="w-full flex items-center justify-between p-4 hover:bg-muted/40 transition-colors group text-left"
            >
              <div className="flex items-start gap-3.5">
                <div className="p-2 rounded-xl bg-muted/60 text-foreground shrink-0 mt-0.5 group-hover:bg-muted transition-colors">
                  {getPolicyIcon(policy.policy_type)}
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-foreground">{policy.title}</h3>
                  <div className="flex items-center gap-2 pt-0.5">
                    {policy.is_automated && policy.status === "published" && (
                      <span className="text-[11px] text-muted-foreground font-medium">Automated</span>
                    )}
                    {getStatusBadge(policy)}
                  </div>
                </div>
              </div>

              <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform shrink-0" />
            </button>
          ))}
        </div>
      </div>

      {/* POLICY EDITOR MODAL */}
      {selectedPolicy && (
        <PolicyEditorModal
          policy={selectedPolicy}
          isOpen={true}
          onClose={() => setSelectedPolicy(null)}
          onSaved={(updated) => {
            setPolicies((prev) =>
              prev.map((p) => (p.policy_type === updated.policy_type ? updated : p))
            );
          }}
        />
      )}

      {/* POLICY RULE MODAL */}
      <PolicyRuleModal
        rule={selectedRule}
        isOpen={isRuleModalOpen}
        onClose={() => {
          setIsRuleModalOpen(false);
          setSelectedRule(null);
        }}
        onSaved={() => {
          // Re-fetch or reload rules
          window.location.reload();
        }}
      />
    </div>
  );
}
