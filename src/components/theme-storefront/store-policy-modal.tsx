"use client";

import React, { useState, useEffect } from "react";
import { X, FileText } from "lucide-react";

interface StorePolicyModalProps {
  storeSlug: string;
}

interface PolicyItem {
  id: string;
  policy_type: string;
  title: string;
  content: string;
}

export function StorePolicyModal({ storeSlug }: StorePolicyModalProps) {
  const [policies, setPolicies] = useState<PolicyItem[]>([]);
  const [activePolicy, setActivePolicy] = useState<PolicyItem | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let ignore = false;
    async function loadPolicies() {
      try {
        const res = await fetch(`/api/public/${storeSlug}/policies`);
        if (res.ok) {
          const data = await res.json();
          if (!ignore && data.policies) {
            setPolicies(data.policies);
          }
        }
      } catch (e) {
        console.error("Failed loading storefront policies", e);
      }
    }
    loadPolicies();
    return () => {
      ignore = true;
    };
  }, [storeSlug]);

  if (policies.length === 0) return null;

  return (
    <>
      {/* Footer Policy Links List */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-current/70 text-[11px] pt-3">
        {policies.map((pol) => (
          <button
            key={pol.id}
            type="button"
            onClick={() => setActivePolicy(pol)}
            className="hover:text-current transition-colors underline-offset-4 hover:underline"
          >
            {pol.title}
          </button>
        ))}
      </div>

      {/* Accessible Policy Viewer Modal */}
      {activePolicy && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#161513]/60">
          <div className="bg-[#fdfcf9] border border-[#dcd9cf] text-[#1a1917] rounded-lg w-full max-w-xl max-h-[85vh] flex flex-col shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#e4e2da]">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#5c5952]" strokeWidth={1.5} />
                <h3 className="text-sm font-semibold text-[#1a1917]">
                  {activePolicy.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                aria-label="Close policy modal"
                className="p-1.5 rounded-md text-[#68645b] hover:text-[#1a1917] hover:bg-[#efeee8] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs text-[#5c5952] leading-relaxed font-sans whitespace-pre-wrap">
              {activePolicy.content || "No detailed terms specified for this policy."}
            </div>

            <div className="px-6 py-3 border-t border-[#e4e2da] bg-[#efeee8]/60 flex justify-end">
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                className="px-4 py-1.5 text-xs font-medium rounded-md bg-[#1a1917] text-[#fdfcf9] hover:bg-[#2c2a27] transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
