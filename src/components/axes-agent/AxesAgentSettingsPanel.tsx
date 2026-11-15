"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react";
import {
  DEFAULT_AXES_AGENT_SETTINGS,
  type AxesAgentMode,
  type AxesAgentProviderId,
  type AxesAgentSettings,
  type AxesModelOption,
  type AxesNotificationDisplay,
  type AxesReasoningLevel,
} from "@/lib/axes-agent/types";

interface AxesAgentSettingsPanelProps {
  initialSettings?: AxesAgentSettings;
  compact?: boolean;
  onSaved?: (settings: AxesAgentSettings) => void;
  onHistoryCleared?: () => void;
}

const PROVIDER_LABELS: Record<AxesAgentProviderId, string> = {
  gemini: "Google Gemini (Free Tier & Pro)",
  groq: "Groq Cloud (Llama 3.3 70B @ 300 t/s Free)",
  nvidia: "NVIDIA NIM (Nemotron & Llama Free/Credits)",
  openrouter: "OpenRouter (250+ Models Unified)",
  ollama: "Ollama (Localhost Inference)",
  openhands: "OpenHands (Local Agent Runtime)",
  cerebras: "Cerebras (Llama 70B Ultra-Fast)",
  sambanova: "SambaNova Cloud",
  together: "Together AI",
  mistral: "Mistral AI",
  deepseek: "DeepSeek API",
  cohere: "Cohere Command R+",
  perplexity: "Perplexity Sonar",
  openai: "OpenAI (GPT-4o, o3-mini)",
  anthropic: "Anthropic Claude (3.7 Sonnet)",
  litellm: "LiteLLM Open-Source Proxy (Free Tiers & Load Balancing)",
  local: "Localhost AI Server",
  custom: "Custom OpenAI-Compatible API",
};

export function AxesAgentSettingsPanel({
  initialSettings,
  compact = false,
  onSaved,
  onHistoryCleared,
}: AxesAgentSettingsPanelProps) {
  const [settings, setSettings] = useState<AxesAgentSettings>(
    initialSettings || DEFAULT_AXES_AGENT_SETTINGS
  );
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [discoveredModels, setDiscoveredModels] = useState<AxesModelOption[]>(
    initialSettings?.availableModels || []
  );
  const [isLoading, setIsLoading] = useState(!initialSettings);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isClearingHistory, setIsClearingHistory] = useState(false);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  useEffect(() => {
    if (initialSettings) return;
    let active = true;
    fetch("/api/axes-agent/settings")
      .then((r) => r.json())
      .then((d) => {
        if (active && d.success && d.settings) {
          setSettings(d.settings);
          setDiscoveredModels(d.settings.availableModels || []);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialSettings]);

  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<AxesAgentSettings>).detail;
      if (detail) {
        setSettings(detail);
        if (detail.availableModels) setDiscoveredModels(detail.availableModels);
      }
    };
    window.addEventListener("axes-agent:settings-updated", handler);
    return () => window.removeEventListener("axes-agent:settings-updated", handler);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/axes-agent/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...settings,
          availableModels: discoveredModels,
          apiKey: apiKeyInput.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to save settings.");
      }
      setSettings(data.settings);
      setDiscoveredModels(data.settings.availableModels || []);
      setApiKeyInput("");
      setFeedback({ type: "success", text: "Saved." });
      window.dispatchEvent(
        new CustomEvent("axes-agent:settings-updated", { detail: data.settings })
      );
      onSaved?.(data.settings);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTestAndLoadModels = async () => {
    const keyToTest = apiKeyInput.trim();
    if (!keyToTest) return;
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/axes-agent/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test_key",
          providerId: settings.providerId,
          apiKey: keyToTest,
          customBaseUrl: settings.customBaseUrl,
        }),
      });
      const data = await res.json();
      setTestResult({ success: Boolean(data.success), message: data.message || "Tested." });
      if (data.success && Array.isArray(data.models)) {
        setDiscoveredModels(data.models);
      }
    } catch (err) {
      setTestResult({
        success: false,
        message: err instanceof Error ? err.message : "Test failed.",
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleRefreshSavedModels = async () => {
    setIsRefreshing(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/axes-agent/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "refresh_models",
          providerId: settings.providerId,
          customBaseUrl: settings.customBaseUrl,
        }),
      });
      const data = await res.json();
      setTestResult({ success: Boolean(data.success), message: data.message || "" });
      if (data.success && Array.isArray(data.models)) {
        setDiscoveredModels(data.models);
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleRemoveKey = async () => {
    setIsSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/axes-agent/settings?target=apikey", { method: "DELETE" });
      const data = await res.json();
      if (data.success && data.settings) {
        setSettings(data.settings);
        setDiscoveredModels([]);
        setApiKeyInput("");
        setFeedback({ type: "success", text: "Key removed." });
        window.dispatchEvent(
          new CustomEvent("axes-agent:settings-updated", { detail: data.settings })
        );
        onSaved?.(data.settings);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleClearHistory = async () => {
    setIsClearingHistory(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/axes-agent/settings?target=history", {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to clear history.");
      }
      setConfirmClearHistory(false);
      setFeedback({ type: "success", text: "History cleared." });
      window.dispatchEvent(new CustomEvent("axes-agent:history-cleared"));
      onHistoryCleared?.();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to clear history.",
      });
    } finally {
      setIsClearingHistory(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-10 text-xs text-[#3d3745] gap-2">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>Loading...</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className={compact ? "space-y-4" : "space-y-5 max-w-3xl"}>
      {/* Provider & Key */}
      <section className="rounded-xl border border-black/12 bg-[#d6d1dc] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#000000]">Provider &amp; Model</h3>
          <span
            className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
              settings.hasKeyConfigured
                ? "bg-[#c1d3c1] text-[#1e3f20] border-[#87a987]"
                : "bg-[#bbb4c4] text-[#1f1c24] border-black/10"
            }`}
          >
            {settings.hasKeyConfigured ? "BYOK Active" : "Local Fallback"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#000000] mb-1.5">Provider</label>
            <select
              value={settings.providerId === "local" ? "gemini" : settings.providerId}
              onChange={(e) => {
                const nextProv = e.target.value as AxesAgentProviderId;
                setSettings((prev) => ({
                  ...prev,
                  providerId: nextProv,
                  modelId: "",
                }));
                setDiscoveredModels([]);
              }}
              className="w-full h-9 rounded-lg border border-black/15 bg-[#d6d1dc] px-3 text-xs text-[#000000] focus:outline-none focus:border-[#000000]"
            >
              {Object.entries(PROVIDER_LABELS).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-[#000000]">Model</label>
              {settings.hasKeyConfigured && (
                <button
                  type="button"
                  onClick={handleRefreshSavedModels}
                  disabled={isRefreshing}
                  className="text-[11px] text-[#1e3f20] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${isRefreshing ? "animate-spin" : ""}`} />
                  <span>Load models</span>
                </button>
              )}
            </div>

            {discoveredModels.length > 0 ? (
              <select
                value={settings.modelId}
                onChange={(e) => setSettings((prev) => ({ ...prev, modelId: e.target.value }))}
              className="w-full h-9 rounded-lg border border-black/15 bg-[#d6d1dc] px-3 text-xs text-[#000000] focus:outline-none focus:border-[#000000]"
              >
                <option value="">Select model...</option>
                {discoveredModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={settings.modelId}
                onChange={(e) => setSettings((prev) => ({ ...prev, modelId: e.target.value }))}
                placeholder="Enter or load model ID"
                className="w-full h-9 rounded-lg border border-black/15 bg-[#d6d1dc] px-3 text-xs text-[#000000] font-mono focus:outline-none focus:border-[#000000]"
              />
            )}
          </div>
        </div>

        {settings.providerId === "custom" && (
          <div>
            <label className="block text-xs font-medium text-[#000000] mb-1.5">Base URL</label>
            <input
              type="url"
              value={settings.customBaseUrl || ""}
              onChange={(e) =>
                setSettings((prev) => ({ ...prev, customBaseUrl: e.target.value }))
              }
              placeholder="https://api.example.com/v1"
                className="w-full h-9 rounded-lg border border-black/15 bg-[#d6d1dc] px-3 text-xs text-[#000000] font-mono focus:outline-none focus:border-[#000000]"
            />
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-medium text-[#000000]">
              API Key {settings.maskedKey ? `(${settings.maskedKey})` : ""}
            </label>
            {settings.hasKeyConfigured && (
              <button
                type="button"
                onClick={handleRemoveKey}
                className="text-[11px] text-[#7f1d1d] hover:underline cursor-pointer"
              >
                Remove key
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="Paste API key"
              className="flex-1 h-9 rounded-lg border border-black/15 bg-[#d6d1dc] px-3 text-xs text-[#000000] font-mono focus:outline-none focus:border-[#000000]"
            />
            <button
              type="button"
              onClick={handleTestAndLoadModels}
              disabled={!apiKeyInput.trim() || isTesting}
              className="h-9 px-3 rounded-lg border border-black/15 bg-[#bbb4c4] hover:bg-[#c8c2cf]/40 text-xs font-medium text-[#000000] disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isTesting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Verify &amp; Load Models</span>
            </button>
          </div>
          {testResult && (
            <p
              className={`text-xs mt-1.5 flex items-center gap-1.5 ${
                testResult.success ? "text-[#1e3f20]" : "text-[#7f1d1d]"
              }`}
            >
              {testResult.success ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{testResult.message}</span>
            </p>
          )}
        </div>
      </section>

      {/* Mode & Reasoning */}
      <section className="rounded-xl border border-black/12 bg-[#d6d1dc] p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[#000000]">Execution</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#000000] mb-1.5">Default Mode</label>
            <select
              value={settings.defaultMode}
              onChange={(e) =>
                setSettings((prev) => ({ ...prev, defaultMode: e.target.value as AxesAgentMode }))
              }
              className="w-full h-9 rounded-lg border border-black/15 bg-[#d6d1dc] px-3 text-xs text-[#000000]"
            >
              <option value="turbo">Turbo</option>
              <option value="auto">Auto</option>
              <option value="review">Review Permission</option>
              <option value="default">Default</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#000000] mb-1.5">
              Reasoning Power
            </label>
            <select
              value={settings.reasoningLevel}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  reasoningLevel: e.target.value as AxesReasoningLevel,
                }))
              }
              className="w-full h-9 rounded-lg border border-black/15 bg-[#d6d1dc] px-3 text-xs text-[#000000]"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-xs font-medium text-[#000000] cursor-pointer">
          <input
            type="checkbox"
            checked={settings.requireHighRiskConfirmation}
            onChange={(e) =>
              setSettings((prev) => ({
                ...prev,
                requireHighRiskConfirmation: e.target.checked,
              }))
            }
          />
          <span>Confirm destructive actions</span>
        </label>
      </section>

      {/* Notifications & Voice */}
      <section className="rounded-xl border border-black/12 bg-[#d6d1dc] p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[#000000]">Notifications &amp; Voice</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#000000] mb-1.5">
              Top Bar Alerts
            </label>
            <select
              value={settings.notificationDisplay}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  notificationDisplay: e.target.value as AxesNotificationDisplay,
                }))
              }
              className="w-full h-9 rounded-lg border border-black/15 bg-[#d6d1dc] px-3 text-xs text-[#000000]"
            >
              <option value="popup_and_badge">Popup + Number badge</option>
              <option value="badge_only">Number badge only</option>
              <option value="popup_only">Popup only</option>
              <option value="off">Off</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#000000] mb-1.5">Live Voice</label>
            <select
              value={settings.liveVoiceName}
              onChange={(e) =>
                setSettings((prev) => ({ ...prev, liveVoiceName: e.target.value }))
              }
              className="w-full h-9 rounded-lg border border-black/15 bg-[#d6d1dc] px-3 text-xs text-[#000000]"
            >
              <option value="Aoede">Aoede</option>
              <option value="Puck">Puck</option>
              <option value="Charon">Charon</option>
              <option value="Kore">Kore</option>
              <option value="Fenrir">Fenrir</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-5">
          <label className="flex items-center gap-2 text-xs font-medium text-[#000000] cursor-pointer">
            <input
              type="checkbox"
              checked={settings.notificationSoundEnabled}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  notificationSoundEnabled: e.target.checked,
                }))
              }
            />
            <span>Notification sound</span>
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-[#000000] cursor-pointer">
            <input
              type="checkbox"
              checked={settings.voiceEnabled}
              onChange={(e) =>
                setSettings((prev) => ({ ...prev, voiceEnabled: e.target.checked }))
              }
            />
            <span>Voice &amp; Live interaction</span>
          </label>
        </div>
      </section>

      {/* Instructions & History */}
      <section className="rounded-xl border border-black/12 bg-[#d6d1dc] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#000000]">Instructions &amp; History</h3>
          {!confirmClearHistory ? (
            <button
              type="button"
              onClick={() => setConfirmClearHistory(true)}
              className="h-8 px-3 rounded-lg border border-[#b98390] bg-[#dfc5cc] hover:bg-[#dfc5cc] text-xs font-medium text-[#7f1d1d] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear History</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClearHistory}
                disabled={isClearingHistory}
                className="h-8 px-3 rounded-lg bg-[#7f1d1d] text-xs font-medium text-[#e1dde7] cursor-pointer"
              >
                Confirm Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearHistory(false)}
                className="h-8 px-2.5 rounded-lg border border-black/15 text-xs text-[#1f1c24] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        <textarea
          rows={3}
          value={settings.customSystemInstructions}
          onChange={(e) =>
            setSettings((prev) => ({
              ...prev,
              customSystemInstructions: e.target.value,
            }))
          }
          placeholder="Custom instructions"
          className="w-full rounded-lg border border-black/15 bg-[#d6d1dc] p-3 text-xs text-[#000000] focus:outline-none focus:border-[#000000]"
        />
      </section>

      {feedback && (
        <div
          className={`rounded-lg border px-4 py-2 text-xs font-medium flex items-center gap-2 ${
            feedback.type === "success"
              ? "bg-[#c1d3c1] border-[#87a987] text-[#1e3f20]"
              : "bg-[#dfc5cc] border-[#b98390] text-[#7f1d1d]"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isSaving}
          className="h-9 px-5 rounded-lg bg-[#1e3f20] hover:bg-[#142c16] text-xs font-semibold text-[#e1dde7] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>Save Settings</span>
        </button>
      </div>
    </form>
  );
}
