"use client";

import React from "react";
import { Check, Circle } from "lucide-react";
import { getPasswordRules } from "@/lib/validation/auth-inputs";

export function PasswordRulesChecklist({ password }: { password: string }) {
  const rules = getPasswordRules(password);

  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-1.5">
      {rules.map((rule) => (
        <div
          key={rule.id}
          className={`flex items-center gap-1.5 text-xs transition-colors ${
            rule.met ? "text-black font-medium" : "text-[#737373]"
          }`}
        >
          {rule.met ? (
            <span className="w-3.5 h-3.5 rounded-full bg-black text-white inline-flex items-center justify-center shrink-0">
              <Check className="w-2.5 h-2.5 stroke-[2.5]" />
            </span>
          ) : (
            <Circle className="w-3.5 h-3.5 text-[#737373] shrink-0 stroke-[1.5]" />
          )}
          <span>{rule.label}</span>
        </div>
      ))}
    </div>
  );
}
