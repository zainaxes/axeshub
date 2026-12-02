"use client";

import React, { useState } from "react";
import { Check, Eye, EyeOff, KeyRound, ShieldCheck, Trash2, Loader2 } from "lucide-react";
import type { ProviderId } from "@/lib/agent/types";
import { useOptionalAgent } from "./AgentProvider";
import { AxesMark } from "./icons/AxesMark";

interface ProviderSpec {
  id: ProviderId;
  label: string;
  placeholder: string;
  defaultModel: string;
  models: Array<{ id: string; label: string }>;
  docsNote: string;
}

const PROVIDERS: ProviderSpec[] = [
  {
    id: "google",
    label: "Google Gemini",
    placeholder: "AIzaSy...",
    defaultModel: "gemini-3-flash-preview",
    models: [
      { id: "gemini-3-flash-preview", label: "Gemini 3 Flash (Tier 1 Fast)" },
      { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash (Tier 1)" },
      { id: "gemini-3.1-pro-preview", label: "Gemini 3.1 Pro (Tier 2 Reasoning)" },
      { id: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen (Tier 2)" },
    ],
    docsNote: "Supports implicit prompt caching, vision, audio transcription, and fast tool calling.",
  },
  {
    id: "openai",
    label: "OpenAI",
    placeholder: "sk-proj-...",
    defaultModel: "gpt-4o-mini",
    models: [
      { id: "gpt-4o-mini", label: "GPT-4o Mini (Tier 1 Fast)" },
      { id: "gpt-4o", label: "GPT-4o (Tier 2 Reasoning)" },
      { id: "o3-mini", label: "o3-mini (Tier 2 Reasoning)" },
    ],
    docsNote: "Server-side AES-256-GCM Vault storage; decrypted strictly inside server worker.",
  },
  {
    id: "anthropic",
    label: "Anthropic Claude",
    placeholder: "sk-ant-...",
    defaultModel: "claude-3-5-haiku-latest",
    models: [
      { id: "claude-3-5-haiku-latest", label: "Claude 3.5 Haiku (Tier 1 Fast)" },
      { id: "claude-3-7-sonnet-latest", label: "Claude 3.7 Sonnet (Tier 2 Reasoning)" },
    ],
    docsNote: "Structured diff generation and long-context merchant analytics.",
  },
  {
    id: "groq",
    label: "Groq (Llama + Whisper)",
    placeholder: "gsk_...",
    defaultModel: "llama-3.3-70b-versatile",
    models: [
      { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B (Tier 1 Fast)" },
      { id: "deepseek-r1-distill-llama-70b", label: "DeepSeek R1 70B (Tier 2)" },
    ],
    docsNote: "Ultra-low latency inference plus Whisper Large v3 voice transcription.",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    placeholder: "sk-or-v1-...",
    defaultModel: "openai/gpt-4o-mini",
    models: [{ id: "openai/gpt-4o-mini", label: "OpenRouter Auto" }],
    docsNote: "Route across OpenRouter models under one encrypted Vault credential.",
  },
  {
    id: "custom",
    label: "Custom OpenAI Endpoint",
    placeholder: "Bearer token...",
    defaultModel: "gpt-4o-mini",
    models: [{ id: "custom-model", label: "Custom Model ID" }],
    docsNote: "Connect vLLM, Together, Ollama tunnel, or enterprise gateway via Base URL.",
  },
];

export function AgentByokSettingsPanel() {
  const agent = useOptionalAgent();

  const [selectedProvider, setSelectedProvider] = useState<ProviderId>(
    agent?.providerId || "google"
  );
  const [selectedModel, setSelectedModel] = useState<string>(
    agent?.modelId || "gemini-3-flash-preview"
  );
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [customBaseUrl, setCustomBaseUrl] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [scope, setScope] = useState<"store" | "founder">(
    agent?.serverRoleMode === "FOUNDER_OWNER" && !agent.storeId ? "founder" : "store"
  );
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  const credentials = agent?.credentials || [];
  const activeSpec =
    PROVIDERS.find((p) => p.id === selectedProvider) || PROVIDERS[0];
  const configuredForProvider = credentials.find(
    (c) => c.providerId === selectedProvider
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (apiKeyInput.trim().length < 8) {
      setStatusMessage({ kind: "err", text: "Enter a valid API key (minimum 8 characters)." });
      return;
    }

    setSaving(true);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/agent/credentials", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerId: selectedProvider,
          apiKey: apiKeyInput.trim(),
          customBaseUrl: customBaseUrl.trim() || undefined,
          scope,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        credential?: { keyHint?: string };
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Failed saving credential.");
      }

      setApiKeyInput("");
      agent?.setProviderId(selectedProvider);
      agent?.setModelId(selectedModel);
      await agent?.refreshCredentials();
      setStatusMessage({
        kind: "ok",
        text: `Encrypted & saved (${json.credential?.keyHint || "••••••••"}). Plaintext secret cleared from browser.`,
      });
    } catch (err) {
      setStatusMessage({
        kind: "err",
        text: err instanceof Error ? err.message : "Vault save failed.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async (providerId: ProviderId) => {
    setSaving(true);
    setStatusMessage(null);
    try {
      const res = await fetch(
        `/api/agent/credentials?providerId=${encodeURIComponent(providerId)}&scope=${scope}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to revoke credential.");
      await agent?.refreshCredentials();
      setStatusMessage({ kind: "ok", text: `Revoked ${providerId} credential from Vault.` });
    } catch (err) {
      setStatusMessage({
        kind: "err",
        text: err instanceof Error ? err.message : "Revoke failed.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 text-[#171717]">
      {/* Security Architecture Banner */}
      <div className="rounded-lg border border-[#E5E5E5] bg-[#FAFAFA] p-4 flex items-start gap-3">
        <div className="w-8 h-8 rounded-md bg-white border border-[#E5E5E5] flex items-center justify-center shrink-0">
          <AxesMark className="w-4 h-4 text-[#000000]" />
        </div>
        <div className="text-xs space-y-1">
          <div className="font-semibold text-[#000000]">
            Server-Only Encrypted BYOK Vault (AES-256-GCM)
          </div>
          <p className="text-[#525252] leading-relaxed">
            Your API keys are encrypted server-side and stored exclusively in the Axes Vault. Keys are never stored in browser storage, never returned in API responses, and decrypted solely inside the server execution runtime.
          </p>
        </div>
      </div>

      {/* Configured Vault Keys Overview */}
      {credentials.length > 0 && (
        <div className="rounded-lg border border-[#E5E5E5] bg-white overflow-hidden">
          <div className="px-4 py-2.5 bg-[#FAFAFA] border-b border-[#E5E5E5] text-xs font-semibold text-[#000000]">
            Active Vault Credentials
          </div>
          <div className="divide-y divide-[#E5E5E5]">
            {credentials.map((cred) => (
              <div
                key={`${cred.scope}-${cred.providerId}`}
                className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0 stroke-[1.5]" />
                  <div>
                    <div className="font-semibold capitalize text-[#000000]">
                      {cred.providerId}{" "}
                      <span className="ml-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#FAFAFA] border border-[#E5E5E5] text-[#525252]">
                        {cred.scope}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-[#737373]">
                      Key hint: {cred.keyHint}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleRevoke(cred.providerId)}
                  disabled={saving}
                  className="h-7 px-2.5 rounded border border-[#E5E5E5] hover:border-[#EF4444] hover:text-[#B91C1C] text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3 stroke-[1.5]" />
                  <span>Revoke</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Provider Config Form */}
      <form
        onSubmit={handleSave}
        className="rounded-lg border border-[#E5E5E5] bg-white p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#525252]">
            Connect or Rotate Provider Key
          </h3>

          {agent?.serverRoleMode === "FOUNDER_OWNER" && (
            <div className="flex items-center gap-1 rounded border border-[#E5E5E5] bg-[#FAFAFA] p-0.5 text-[11px]">
              {agent.storeId && (
                <button
                  type="button"
                  onClick={() => setScope("store")}
                  className={`px-2 py-0.5 rounded-xs cursor-pointer ${
                    scope === "store" ? "bg-[#000000] text-white" : "text-[#737373]"
                  }`}
                >
                  Store Vault
                </button>
              )}
              <button
                type="button"
                onClick={() => setScope("founder")}
                className={`px-2 py-0.5 rounded-xs cursor-pointer ${
                  scope === "founder" ? "bg-[#000000] text-white" : "text-[#737373]"
                }`}
              >
                Founder Vault
              </button>
            </div>
          )}
        </div>

        {/* Provider Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {PROVIDERS.map((p) => {
            const isSelected = p.id === selectedProvider;
            const hasKey = credentials.some((c) => c.providerId === p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedProvider(p.id);
                  setSelectedModel(p.defaultModel);
                  agent?.setProviderId(p.id);
                  agent?.setModelId(p.defaultModel);
                }}
                className={`px-3 py-2 rounded-md border text-left transition-colors cursor-pointer ${
                  isSelected
                    ? "border-[#000000] bg-[#FAFAFA]"
                    : "border-[#E5E5E5] bg-white hover:bg-[#FAFAFA]"
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold text-[#000000]">
                  <span>{p.label}</span>
                  {hasKey && <Check className="w-3.5 h-3.5 text-[#10B981]" />}
                </div>
                <div className="text-[10px] font-mono text-[#737373] truncate mt-0.5">
                  {p.defaultModel}
                </div>
              </button>
            );
          })}
        </div>

        <p className="text-[11px] text-[#737373]">{activeSpec.docsNote}</p>

        {/* Preferred Default Model */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[#171717]">
            Preferred Model
          </label>
          <select
            value={selectedModel}
            onChange={(e) => {
              setSelectedModel(e.target.value);
              agent?.setModelId(e.target.value);
            }}
            className="w-full h-9 px-3 rounded-md border border-[#E5E5E5] bg-white text-xs font-mono outline-none focus:border-[#000000]"
          >
            {activeSpec.models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label} ({m.id})
              </option>
            ))}
          </select>
        </div>

        {/* Secret Input */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[#171717]">
            API Key{" "}
            {configuredForProvider && (
              <span className="font-mono text-[#737373] font-normal">
                (Currently set: {configuredForProvider.keyHint})
              </span>
            )}
          </label>
          <div className="relative flex items-center">
            <KeyRound className="w-3.5 h-3.5 text-[#737373] absolute left-3 pointer-events-none stroke-[1.5]" />
            <input
              type={showKey ? "text" : "password"}
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder={activeSpec.placeholder}
              autoComplete="off"
              className="w-full h-9 pl-8 pr-9 rounded-md border border-[#E5E5E5] bg-white text-xs font-mono outline-none focus:border-[#000000]"
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              aria-label={showKey ? "Hide key" : "Reveal key"}
              className="absolute right-2.5 text-[#737373] hover:text-black cursor-pointer"
            >
              {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {selectedProvider === "custom" && (
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#171717]">
              Custom Base URL
            </label>
            <input
              type="url"
              value={customBaseUrl}
              onChange={(e) => setCustomBaseUrl(e.target.value)}
              placeholder="https://api.example.com/v1"
              className="w-full h-9 px-3 rounded-md border border-[#E5E5E5] bg-white text-xs font-mono outline-none focus:border-[#000000]"
            />
          </div>
        )}

        {statusMessage && (
          <div
            className={`px-3 py-2 rounded border text-xs ${
              statusMessage.kind === "ok"
                ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                : "border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]"
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="h-9 px-4 rounded-md bg-[#000000] hover:bg-[#262626] text-white text-xs font-medium flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Encrypt & Save to Vault</span>
          </button>
        </div>
      </form>
    </div>
  );
}
