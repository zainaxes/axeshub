"use client";

import React, { useState } from "react";
import { 
  Zap, 
  ShieldCheck, 
  Key, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  Cpu, 
  Cloud, 
  Mic, 
  Check, 
  ExternalLink 
} from "lucide-react";
import { saveZedStoreConfig, testProviderApiKey, type ZedStoreConfig } from "@/app/dashboard/settings/zed/actions";

interface ZedSettingsFormProps {
  initialConfig: ZedStoreConfig;
}

export function ZedSettingsForm({ initialConfig }: ZedSettingsFormProps) {
  const [mode, setMode] = useState<"mode_a_local" | "mode_b_byok">(
    initialConfig.mode === "mode_b_byok" ? "mode_b_byok" : "mode_a_local"
  );
  const [providerId, setProviderId] = useState<"local" | "gemini" | "openai" | "anthropic">(
    initialConfig.providerId || "local"
  );
  const [apiKey, setApiKey] = useState("");
  const [modelId, setModelId] = useState(
    initialConfig.modelId === "gemini-2.5-flash"
      ? "gemini-3.8-flash"
      : (initialConfig.modelId || "gemini-3.8-flash")
  );
  const [requireHighRisk, setRequireHighRisk] = useState(initialConfig.requireHighRiskConfirmation);
  const [voiceEnabled, setVoiceEnabled] = useState(initialConfig.voiceEnabled);

  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [testResult, setTestResult] = useState<{ success: boolean; latencyMs?: number; message: string } | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setStatusMessage(null);

    try {
      const res = await saveZedStoreConfig({
        mode,
        providerId: mode === "mode_a_local" ? "local" : providerId,
        apiKey: apiKey || undefined,
        modelId,
        requireHighRiskConfirmation: requireHighRisk,
        voiceEnabled,
      });

      if (res.success) {
        setStatusMessage({ type: "success", text: res.message });
        setApiKey("");
      } else {
        setStatusMessage({ type: "error", text: res.message });
      }
    } catch (err: any) {
      setStatusMessage({ type: "error", text: err.message || "Failed to save configuration." });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTestKey = async () => {
    if (!apiKey) return;
    setIsTesting(true);
    setTestResult(null);

    try {
      const res = await testProviderApiKey(providerId, apiKey);
      setTestResult(res);
    } catch (err: any) {
      setTestResult({ success: false, message: err.message || "Connection test failed." });
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      {/* Operating Mode Selector */}
      <div className="bg-white border border-[#E1E3E5] rounded-xl p-5 shadow-2xs space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900">Zed Operating Mode</h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Choose whether Zed operates with the built-in deterministic engine or your custom AI provider.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          {/* Mode A: Local Deterministic */}
          <div
            onClick={() => {
              setMode("mode_a_local");
              setProviderId("local");
            }}
            className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
              mode === "mode_a_local"
                ? "border-neutral-900 dark:border-neutral-100 bg-[#e9e9e0]/40"
                : "border-zinc-200 hover:border-zinc-300 bg-white"
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#e9e9e0] text-neutral-900 dark:text-neutral-100 flex items-center justify-center">
                  <Cpu className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-zinc-900">Mode A — Deterministic</h4>
                  <span className="text-[10px] bg-[#e9e9e0] text-[#111111] dark:text-neutral-200 font-semibold px-1.5 py-0.2 rounded font-mono">
                    Zero AI Key Required
                  </span>
                </div>
              </div>
              {mode === "mode_a_local" && (
                <div className="w-5 h-5 rounded-full bg-neutral-900 dark:bg-neutral-100 text-white flex items-center justify-center">
                  <Check className="w-3 h-3" />
                </div>
              )}
            </div>
            <p className="text-xs text-zinc-600 mt-3 leading-relaxed">
              100% offline-ready deterministic slot filler. Directly runs stock updates, order fulfillment, refunds, and analytics with zero token fees or latency.
            </p>
          </div>

          {/* Mode B: BYOK */}
          <div
            onClick={() => {
              setMode("mode_b_byok");
              if (providerId === "local") setProviderId("gemini");
            }}
            className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
              mode === "mode_b_byok"
                ? "border-neutral-900 dark:border-neutral-100 bg-[#e9e9e0]/40"
                : "border-zinc-200 hover:border-zinc-300 bg-white"
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-zinc-100 text-zinc-700 flex items-center justify-center">
                  <Cloud className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-zinc-900">Mode B — Bring Your Own Key (BYOK)</h4>
                  <span className="text-[10px] bg-zinc-100 text-zinc-700 font-semibold px-1.5 py-0.2 rounded font-mono">
                    Google Gemini / OpenAI
                  </span>
                </div>
              </div>
              {mode === "mode_b_byok" && (
                <div className="w-5 h-5 rounded-full bg-neutral-900 dark:bg-neutral-100 text-white flex items-center justify-center">
                  <Check className="w-3 h-3" />
                </div>
              )}
            </div>
            <p className="text-xs text-zinc-600 mt-3 leading-relaxed">
              Connect your own AI API key for conversational language understanding. Automatically falls back to Mode A if provider goes offline.
            </p>
          </div>
        </div>
      </div>

      {/* BYOK Configuration Form */}
      {mode === "mode_b_byok" && (
        <div className="bg-white border border-[#E1E3E5] rounded-xl p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900">Provider Credentials</h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Your key is stored securely and never displayed in client logs.
              </p>
            </div>
            <span className="text-xs text-zinc-500 font-mono">
              Status: {initialConfig.hasKeyConfigured ? "● Key Configured" : "⚪ No Key Saved"}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">AI Provider</label>
              <select
                value={providerId}
                onChange={(e) => setProviderId(e.target.value as any)}
                className="w-full px-3 py-2 border border-zinc-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900"
              >
                <option value="gemini">Google Gemini (Recommended)</option>
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic Claude</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Model ID</label>
              <input
                type="text"
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
                placeholder="e.g. gemini-3.8-flash"
                className="w-full px-3 py-2 border border-zinc-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-neutral-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              AI Provider Key {initialConfig.maskedKey && <span className="text-zinc-700 font-mono">({initialConfig.maskedKey})</span>}
            </label>
            <div className="flex gap-2">
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={initialConfig.hasKeyConfigured ? "Enter new key to replace existing" : "AIzaSy..."}
                className="flex-1 px-3 py-2 border border-zinc-300 rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-neutral-900"
              />
              <button
                type="button"
                onClick={handleTestKey}
                disabled={!apiKey || isTesting}
                className="px-3 py-2 bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 rounded-lg text-xs font-medium text-zinc-700 disabled:opacity-50 transition-colors flex items-center gap-1.5"
              >
                {isTesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Key className="w-3.5 h-3.5" />}
                Test Connection
              </button>
            </div>

            {testResult && (
              <div
                className={`mt-2 p-2.5 rounded-lg text-xs flex items-center gap-2 ${
                  testResult.success
                    ? "bg-[#e9e9e0] text-[#111111] dark:text-neutral-200 border border-[#d6d6cb]"
                    : "bg-red-50 text-red-800 border border-red-200"
                }`}
              >
                {testResult.success ? (
                  <CheckCircle2 className="w-4 h-4 text-neutral-900 dark:text-neutral-100 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                )}
                <span>{testResult.message}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Safety & Execution Governance */}
      <div className="bg-white border border-[#E1E3E5] rounded-xl p-5 shadow-2xs space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900">Safety & Voice Controls</h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Enforce confirmation gates on destructive mutations and manage voice recognition.
          </p>
        </div>

        <div className="space-y-3 pt-1">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={requireHighRisk}
              onChange={(e) => setRequireHighRisk(e.target.checked)}
              className="mt-0.5 rounded border-zinc-300 text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
            />
            <div>
              <span className="text-xs font-medium text-zinc-900">
                Require confirmation for high-risk operations
              </span>
              <p className="text-[11px] text-zinc-500">
                Mandates an interactive confirmation prompt for financial refunds, order cancellations, and bulk catalog edits.
              </p>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={voiceEnabled}
              onChange={(e) => setVoiceEnabled(e.target.checked)}
              className="mt-0.5 rounded border-zinc-300 text-neutral-900 dark:text-neutral-100 focus:ring-neutral-400"
            />
            <div>
              <span className="text-xs font-medium text-zinc-900">
                Enable Web Speech browser voice recognition
              </span>
              <p className="text-[11px] text-zinc-500">
                Allows microphone input in the Zed drawer using client-side speech recognition.
              </p>
            </div>
          </label>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`p-3 rounded-lg text-xs flex items-center gap-2 ${
            statusMessage.type === "success"
              ? "bg-[#e9e9e0] text-[#111111] dark:text-neutral-200 border border-[#d6d6cb]"
              : "bg-red-50 text-red-800 border border-red-200"
          }`}
        >
          {statusMessage.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-neutral-900 dark:text-neutral-100 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Save Button */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="submit"
          disabled={isSaving}
          className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-neutral-200 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors flex items-center gap-1.5"
        >
          {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
          Save Settings
        </button>
      </div>
    </form>
  );
}
