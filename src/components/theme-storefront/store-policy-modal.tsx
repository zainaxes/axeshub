"use client";

import React, { useState, useEffect } from "react";
import { X, FileText, Loader2 } from "lucide-react";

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
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-neutral-400 text-[11px] pt-3">
        {policies.map((pol) => (
          <button
            key={pol.id}
            type="button"
            onClick={() => setActivePolicy(pol)}
            className="hover:text-white transition-colors underline-offset-4 hover:underline"
          >
            {pol.title}
          </button>
        ))}
      </div>

      {/* Accessible Policy Viewer Modal */}
      {activePolicy && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-neutral-900 border border-neutral-800 text-neutral-200 rounded-2xl w-full max-w-xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-neutral-400" />
                <h3 className="text-sm font-semibold text-white tracking-wide uppercase">
                  {activePolicy.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                className="p-1 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs text-neutral-300 leading-relaxed font-sans whitespace-pre-wrap">
              {activePolicy.content || "No detailed terms specified for this policy."}
            </div>

            <div className="px-6 py-3 border-t border-neutral-800 bg-neutral-950 flex justify-end">
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-neutral-800 text-white hover:bg-neutral-700 transition-colors"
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
