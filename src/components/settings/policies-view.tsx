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
  Eye,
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
        return <RotateCcw className="w-5 h-5 text-black" strokeWidth={1.5} />;
      case "privacy":
        return <Lock className="w-5 h-5 text-black" strokeWidth={1.5} />;
      case "terms_of_service":
        return <FileText className="w-5 h-5 text-black" strokeWidth={1.5} />;
      case "shipping":
        return <Truck className="w-5 h-5 text-black" strokeWidth={1.5} />;
      case "contact_information":
        return <Building2 className="w-5 h-5 text-black" strokeWidth={1.5} />;
      case "legal_notice":
        return <Scale className="w-5 h-5 text-black" strokeWidth={1.5} />;
    }
  };

  const getStatusBadge = (policy: StorePolicy) => {
    if (policy.status === "published") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#F5F5F5] text-black border border-[#E5E5E5]">
          <span className="w-1.5 h-1.5 rounded-full bg-black text-white" />
          Published
        </span>
      );
    }
    if (policy.status === "automated") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#F5F5F5] text-black border border-[#E5E5E5]">
          <span className="w-1.5 h-1.5 rounded-full bg-black text-white" />
          Automated
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-white text-[#737373] border border-[#E5E5E5]">
        No policy set
      </span>
    );
  };

  const activeRulesCount = rules.filter((r) => r.is_active).length;

  return (
    <div className="space-y-6 max-w-2xl mx-auto pb-20">
      {/* SECTION 1: DEFAULT RULES */}
      <div className="space-y-2.5">
        <div className="rounded-lg border border-[#E5E5E5] bg-white overflow-hidden">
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
            className="w-full flex items-center justify-between p-4 hover:bg-[#FAFAFA] transition-colors text-left"
          >
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-[#000000]">Default rules</h3>
              <div className="pt-0.5">
                {activeRulesCount > 0 ? (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#F5F5F5] text-black border border-[#E5E5E5] tabular-nums">
                    {activeRulesCount} active rule{activeRulesCount > 1 ? "s" : ""}
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-white text-[#737373] border border-[#E5E5E5]">
                    No rules set
                  </span>
                )}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#737373] shrink-0" strokeWidth={1.5} />
          </button>
        </div>

        {/* Add Rule Button Card */}
        <button
          type="button"
          onClick={() => {
            setSelectedRule(null);
            setIsRuleModalOpen(true);
          }}
          className="w-full flex items-center gap-2.5 p-3.5 rounded-lg border border-[#E5E5E5] bg-white hover:bg-[#FAFAFA] transition-colors text-[#000000] font-medium text-xs"
        >
          <div className="p-1 rounded-md bg-white text-[#000000] border border-[#E5E5E5]">
            <Plus className="w-4 h-4" strokeWidth={1.5} />
          </div>
          <span>Add rule</span>
        </button>
      </div>

      {/* SECTION 2: WRITTEN POLICIES */}
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-4 px-1">
          <div>
            <h2 className="text-sm font-semibold text-[#000000]">Written policies</h2>
            <p className="text-xs text-black mt-0.5">
              By default, policies appear in the footer of your online store and checkout
            </p>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowOverflowMenu(!showOverflowMenu)}
              className="p-1.5 rounded-md text-[#737373] hover:text-[#000000] hover:bg-white transition-colors"
              title="More options"
            >
              <MoreVertical className="w-4 h-4" strokeWidth={1.5} />
            </button>

            {showOverflowMenu && (
              <div className="absolute right-0 top-full mt-1 w-52 rounded-lg border border-[#E5E5E5] bg-white shadow-lg py-1 z-20 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setShowOverflowMenu(false);
                    if (policies.length > 0) setSelectedPolicy(policies[0]);
                  }}
                  className="w-full px-3.5 py-2 text-left hover:bg-white flex items-center gap-2 text-[#000000]"
                >
                  <Eye className="w-3.5 h-3.5 text-black" strokeWidth={1.5} />
                  Inspect policy content
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowOverflowMenu(false);
                    setSelectedRule(null);
                    setIsRuleModalOpen(true);
                  }}
                  className="w-full px-3.5 py-2 text-left hover:bg-white flex items-center gap-2 text-[#000000]"
                >
                  <Plus className="w-3.5 h-3.5 text-black" strokeWidth={1.5} />
                  Configure return rules
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Written Policies List */}
        <div className="rounded-lg border border-[#E5E5E5] bg-white divide-y divide-[#E5E5E5] overflow-hidden">
          {policies.map((policy) => (
            <button
              key={policy.id}
              type="button"
              onClick={() => setSelectedPolicy(policy)}
            className="w-full flex items-center justify-between p-4 hover:bg-[#FAFAFA] transition-colors text-left"
            >
              <div className="flex items-start gap-3.5">
                <div className="p-2 rounded-md bg-white border border-[#E5E5E5] text-[#000000] shrink-0 mt-0.5">
                  {getPolicyIcon(policy.policy_type)}
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-[#000000]">{policy.title}</h3>
                  <div className="flex items-center gap-2 pt-0.5">
                    {policy.is_automated && policy.status === "published" && (
                      <span className="text-[11px] text-black font-medium">Automated</span>
                    )}
                    {getStatusBadge(policy)}
                  </div>
                </div>
              </div>

            <ChevronRight className="w-4 h-4 text-[#737373] shrink-0" strokeWidth={1.5} />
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
