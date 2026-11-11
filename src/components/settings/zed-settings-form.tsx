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
    initialConfig.modelId === "gemini-3.8-flash"
      ? "gemini-2.5-flash"
      : (initialConfig.modelId || "gemini-2.5-flash")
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
      <div className="bg-[#fdfcf9] border border-[#e4e2da] rounded-lg p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#1a1917]">Zed operating mode</h3>
          <p className="text-xs text-[#5c5952] mt-0.5">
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
            className={`p-4 rounded-lg border cursor-pointer transition-colors ${
              mode === "mode_a_local"
                ? "border-[#1a1917] bg-[#efeee8]"
                : "border-[#dcd9cf] hover:border-[#5c5952] bg-[#fdfcf9]"
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-md bg-[#efeee8] border border-[#e4e2da] text-[#1a1917] flex items-center justify-center">
                  <Cpu className="w-4 h-4 text-[#5c5952]" strokeWidth={1.5} />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-[#1a1917]">Mode A — Deterministic</h4>
                  <span className="text-[10px] bg-[#f7f6f2] border border-[#e4e2da] text-[#5c5952] font-medium px-1.5 py-0.5 rounded font-mono inline-block mt-0.5">
                    Zero AI key required
                  </span>
                </div>
              </div>
              {mode === "mode_a_local" && (
                <div className="w-5 h-5 rounded-full bg-[#1a1917] text-[#fdfcf9] flex items-center justify-center">
                  <Check className="w-3 h-3" strokeWidth={1.5} />
                </div>
              )}
            </div>
            <p className="text-xs text-[#5c5952] mt-3 leading-relaxed">
              100% offline-ready deterministic slot filler. Directly runs stock updates, order fulfillment, refunds, and analytics with zero token fees or latency.
            </p>
          </div>

          {/* Mode B: BYOK */}
          <div
            onClick={() => {
              setMode("mode_b_byok");
              if (providerId === "local") setProviderId("gemini");
            }}
            className={`p-4 rounded-lg border cursor-pointer transition-colors ${
              mode === "mode_b_byok"
                ? "border-[#1a1917] bg-[#efeee8]"
                : "border-[#dcd9cf] hover:border-[#5c5952] bg-[#fdfcf9]"
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-md bg-[#efeee8] border border-[#e4e2da] text-[#5c5952] flex items-center justify-center">
                  <Cloud className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-[#1a1917]">Mode B — Bring Your Own Key (BYOK)</h4>
                  <span className="text-[10px] bg-[#f7f6f2] border border-[#e4e2da] text-[#5c5952] font-medium px-1.5 py-0.5 rounded font-mono inline-block mt-0.5">
                    Google Gemini / OpenAI
                  </span>
                </div>
              </div>
              {mode === "mode_b_byok" && (
                <div className="w-5 h-5 rounded-full bg-[#1a1917] text-[#fdfcf9] flex items-center justify-center">
                  <Check className="w-3 h-3" strokeWidth={1.5} />
                </div>
              )}
            </div>
            <p className="text-xs text-[#5c5952] mt-3 leading-relaxed">
              Connect your own AI API key for conversational language understanding. Automatically falls back to Mode A if provider goes offline.
            </p>
          </div>
        </div>
      </div>

      {/* BYOK Configuration Form */}
      {mode === "mode_b_byok" && (
        <div className="bg-[#fdfcf9] border border-[#e4e2da] rounded-lg p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#1a1917]">Provider credentials</h3>
              <p className="text-xs text-[#5c5952] mt-0.5">
                Your key is stored securely and never displayed in client logs.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-[#5c5952] font-mono">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  initialConfig.hasKeyConfigured ? "bg-[#15803d]" : "bg-[#68645b]"
                }`}
              />
              {initialConfig.hasKeyConfigured ? "Key configured" : "No key saved"}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-medium text-[#1a1917] mb-1">AI provider</label>
              <select
                value={providerId}
                onChange={(e) => setProviderId(e.target.value as any)}
                className="w-full px-3 py-2 border border-[#dcd9cf] rounded-md text-xs bg-[#fdfcf9] text-[#1a1917] focus:outline-none focus:border-[#1a1917]"
              >
                <option value="gemini">Google Gemini (Recommended)</option>
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic Claude</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1a1917] mb-1">Model ID</label>
              <input
                type="text"
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
                placeholder="e.g. gemini-2.5-flash"
                className="w-full px-3 py-2 border border-[#dcd9cf] rounded-md text-xs font-mono bg-[#fdfcf9] text-[#1a1917] focus:outline-none focus:border-[#1a1917]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1a1917] mb-1">
              AI provider key {initialConfig.maskedKey && <span className="text-[#5c5952] font-mono">({initialConfig.maskedKey})</span>}
            </label>
            <div className="flex gap-2">
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={initialConfig.hasKeyConfigured ? "Enter new key to replace existing" : "AIzaSy..."}
                className="flex-1 px-3 py-2 border border-[#dcd9cf] rounded-md text-xs font-mono bg-[#fdfcf9] text-[#1a1917] focus:outline-none focus:border-[#1a1917]"
              />
              <button
                type="button"
                onClick={handleTestKey}
                disabled={!apiKey || isTesting}
                className="px-3 py-2 bg-[#efeee8] hover:bg-[#e8e6de] border border-[#dcd9cf] rounded-md text-xs font-medium text-[#1a1917] disabled:opacity-50 transition-colors flex items-center gap-1.5"
              >
                {isTesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} /> : <Key className="w-3.5 h-3.5 text-[#5c5952]" strokeWidth={1.5} />}
                Test connection
              </button>
            </div>

            {testResult && (
              <div
                className={`mt-2 p-2.5 rounded-md text-xs flex items-center gap-2 border ${
                  testResult.success
                    ? "bg-[#f0f7f2] text-[#166534] border-[#cfe5d5]"
                    : "bg-[#fef2f2] text-[#991b1b] border-[#fecaca]"
                }`}
              >
                {testResult.success ? (
                  <CheckCircle2 className="w-4 h-4 text-[#15803d] shrink-0" strokeWidth={1.5} />
                ) : (
                  <AlertCircle className="w-4 h-4 text-[#991b1b] shrink-0" strokeWidth={1.5} />
                )}
                <span>{testResult.message}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Safety & Execution Governance */}
      <div className="bg-[#fdfcf9] border border-[#e4e2da] rounded-lg p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#1a1917]">Safety and voice controls</h3>
          <p className="text-xs text-[#5c5952] mt-0.5">
            Enforce confirmation gates on destructive mutations and manage voice recognition.
          </p>
        </div>

        <div className="space-y-3 pt-1">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={requireHighRisk}
              onChange={(e) => setRequireHighRisk(e.target.checked)}
              className="mt-0.5 rounded border-[#dcd9cf] accent-[#1a1917]"
            />
            <div>
              <span className="text-xs font-medium text-[#1a1917]">
                Require confirmation for high-risk operations
              </span>
              <p className="text-[11px] text-[#5c5952]">
                Mandates an interactive confirmation prompt for financial refunds, order cancellations, and bulk catalog edits.
              </p>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={voiceEnabled}
              onChange={(e) => setVoiceEnabled(e.target.checked)}
              className="mt-0.5 rounded border-[#dcd9cf] accent-[#1a1917]"
            />
            <div>
              <span className="text-xs font-medium text-[#1a1917]">
                Enable Web Speech browser voice recognition
              </span>
              <p className="text-[11px] text-[#5c5952]">
                Allows microphone input in the Zed drawer using client-side speech recognition.
              </p>
            </div>
          </label>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`p-3 rounded-md text-xs flex items-center gap-2 border ${
            statusMessage.type === "success"
              ? "bg-[#f0f7f2] text-[#166534] border-[#cfe5d5]"
              : "bg-[#fef2f2] text-[#991b1b] border-[#fecaca]"
          }`}
        >
          {statusMessage.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-[#15803d] shrink-0" strokeWidth={1.5} />
          ) : (
            <AlertCircle className="w-4 h-4 text-[#991b1b] shrink-0" strokeWidth={1.5} />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Save Button */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="submit"
          disabled={isSaving}
          className="px-4 py-2 bg-[#1a1917] hover:bg-[#2c2a27] disabled:opacity-50 text-[#fdfcf9] rounded-md text-xs font-medium transition-colors flex items-center gap-1.5"
        >
          {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} /> : <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} />}
          Save settings
        </button>
      </div>
    </form>
  );
}
