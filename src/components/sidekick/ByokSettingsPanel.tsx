"use client";

import React, { useEffect, useState } from "react";
import { KeyRound, Check, Sparkles, Eye, EyeOff } from "lucide-react";
import {
  SIDEKICK_PROVIDERS,
  type SidekickByokConfig,
  type SidekickProviderId,
} from "@/lib/sidekick/byok";
import { useSidekick } from "./SidekickProvider";

export function ByokSettingsPanel() {
  const { byokConfig, updateByokConfig } = useSidekick();
  const [form, setForm] = useState<SidekickByokConfig>(byokConfig);
  const [showKey, setShowKey] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setForm(byokConfig);
  }, [byokConfig]);

  const providerMeta = SIDEKICK_PROVIDERS[form.provider];

  const handleProviderChange = (provider: SidekickProviderId) => {
    const meta = SIDEKICK_PROVIDERS[provider];
    setForm((prev) => ({
      ...prev,
      provider,
      model: meta.defaultModel,
      baseUrl: provider === "custom" ? prev.baseUrl || "http://localhost:11434/v1" : "",
    }));
    setSaved(false);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateByokConfig({
      ...form,
      model: form.model.trim() || providerMeta.defaultModel,
      apiKey: form.apiKey.trim(),
      baseUrl: form.baseUrl?.trim() || "",
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <form
      onSubmit={handleSave}
      className="border border-[#E5E5E5] bg-white p-6 space-y-6 max-w-2xl"
    >
      <div className="flex items-start justify-between gap-4 border-b border-[#F0F0F0] pb-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 bg-black text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-black">
              Axes Sidekick — Bring Your Own Key (BYOK)
            </h2>
            <p className="text-xs text-[#737373] mt-0.5">
              Keys are stored locally in your browser and sent dynamically via encrypted HTTPS headers per request. Switch providers or models anytime without restarting.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-black mb-1.5">
            AI Provider
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(Object.keys(SIDEKICK_PROVIDERS) as SidekickProviderId[]).map((pid) => {
              const meta = SIDEKICK_PROVIDERS[pid];
              const active = form.provider === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => handleProviderChange(pid)}
                  className={`text-left px-3 py-2.5 border text-xs transition-colors cursor-pointer ${
                    active
                      ? "border-black bg-black text-white font-medium"
                      : "border-[#E5E5E5] bg-white text-black hover:bg-[#FAFAFA]"
                  }`}
                >
                  <div>{meta.label}</div>
                  <div
                    className={`text-[10px] mt-0.5 font-mono ${
                      active ? "text-neutral-300" : "text-[#737373]"
                    }`}
                  >
                    Default: {meta.defaultModel}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-black mb-1.5">
            Model ID
          </label>
          <input
            type="text"
            value={form.model}
            onChange={(e) => {
              setForm((prev) => ({ ...prev, model: e.target.value }));
              setSaved(false);
            }}
            placeholder={providerMeta.defaultModel}
            className="w-full h-9 px-3 border border-[#E5E5E5] text-xs font-mono text-black bg-white focus:outline-none focus:border-black"
          />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {providerMeta.suggestedModels.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setForm((prev) => ({ ...prev, model: m }));
                  setSaved(false);
                }}
                className={`px-2 py-0.5 text-[10px] font-mono border cursor-pointer ${
                  form.model === m
                    ? "border-black bg-black text-white"
                    : "border-[#E5E5E5] bg-[#FAFAFA] text-[#525252] hover:border-black"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {providerMeta.requiresBaseUrl && (
          <div>
            <label className="block text-xs font-medium text-black mb-1.5">
              OpenAI-Compatible Base URL
            </label>
            <input
              type="url"
              value={form.baseUrl || ""}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, baseUrl: e.target.value }));
                setSaved(false);
              }}
              placeholder="http://localhost:11434/v1"
              className="w-full h-9 px-3 border border-[#E5E5E5] text-xs font-mono text-black bg-white focus:outline-none focus:border-black"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-black mb-1.5">
            API Key
          </label>
          <div className="relative">
            <KeyRound className="w-3.5 h-3.5 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type={showKey ? "text" : "password"}
              value={form.apiKey}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, apiKey: e.target.value }));
                setSaved(false);
              }}
              placeholder={providerMeta.keyPlaceholder}
              autoComplete="off"
              className="w-full h-9 pl-8 pr-9 border border-[#E5E5E5] text-xs font-mono text-black bg-white focus:outline-none focus:border-black"
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#737373] hover:text-black cursor-pointer"
              title={showKey ? "Hide API key" : "Show API key"}
            >
              {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
          <p className="text-[11px] text-[#737373] mt-1">
            Leave empty to use the server&apos;s configured fallback key (if set in environment variables).
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-[#F0F0F0]">
        <div className="text-xs text-[#525252]">
          Active:{" "}
          <span className="font-mono font-medium text-black">
            {SIDEKICK_PROVIDERS[byokConfig.provider].label} / {byokConfig.model}
          </span>
        </div>

        <button
          type="submit"
          className="h-9 px-4 bg-black hover:bg-neutral-800 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          {saved ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span>Saved</span>
            </>
          ) : (
            <span>Save AI Settings</span>
          )}
        </button>
      </div>
    </form>
  );
}
