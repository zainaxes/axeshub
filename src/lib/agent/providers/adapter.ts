import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGroq } from "@ai-sdk/groq";
import {
  generateText,
  jsonSchema,
  streamText,
  type LanguageModel,
  type ModelMessage,
  type ToolSet,
} from "ai";
import { z } from "zod";
import {
  AgentCredentialVault,
  normalizeProviderId,
} from "@/lib/agent/security/vault";
import {
  estimateUsageCostUsd,
  resolveModelForTier,
  type ProviderModelEntry,
} from "./catalog";
import type {
  AgentIdentity,
  AgentToolDefinition,
  ModelTier,
  ProviderId,
  RunMetrics,
} from "@/lib/agent/types";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface ResolvedModelRuntime {
  languageModel: LanguageModel;
  modelEntry: ProviderModelEntry;
  providerId: ProviderId;
  credentialSource: "vault" | "platform_env";
}

export function createLanguageModelInstance(params: {
  providerId: ProviderId;
  modelId: string;
  apiKey: string;
  customBaseUrl?: string;
}): LanguageModel {
  const provider = normalizeProviderId(params.providerId);
  switch (provider) {
    case "gemini":
    case "google": {
      const google = createGoogleGenerativeAI({ apiKey: params.apiKey });
      return google(params.modelId);
    }
    case "openai": {
      const openai = createOpenAI({ apiKey: params.apiKey });
      return openai(params.modelId);
    }
    case "anthropic": {
      const anthropic = createAnthropic({ apiKey: params.apiKey });
      return anthropic(params.modelId);
    }
    case "groq": {
      const groq = createGroq({ apiKey: params.apiKey });
      return groq(params.modelId);
    }
    case "openrouter": {
      const or = createOpenAI({
        apiKey: params.apiKey,
        baseURL: params.customBaseUrl || "https://openrouter.ai/api/v1",
      });
      return or.chat(params.modelId);
    }
    case "custom": {
      if (!params.customBaseUrl) {
        throw new Error("Base URL is required for custom OpenAI-compatible provider.");
      }
      const custom = createOpenAI({
        apiKey: params.apiKey || "sk-local",
        baseURL: params.customBaseUrl,
      });
      return custom.chat(params.modelId);
    }
  }
}

export async function resolveRuntimeModelFromVault(params: {
  supabase: SupabaseClient;
  identity: AgentIdentity;
  preferredProvider?: ProviderId;
  preferredModelId?: string | null;
  tier: Exclude<ModelTier, "tier0">;
}): Promise<ResolvedModelRuntime> {
  const vault = new AgentCredentialVault(params.supabase);
  const requestedProvider = normalizeProviderId(params.preferredProvider || "google");

  // Try requested provider first, then any configured vault provider, then platform env
  const candidateProviders: ProviderId[] = [requestedProvider];
  for (const fallback of ["google", "openai", "anthropic", "groq"] as ProviderId[]) {
    if (!candidateProviders.includes(fallback)) candidateProviders.push(fallback);
  }

  for (const pid of candidateProviders) {
    const resolved = await vault.resolveSecretForWorker({
      identity: params.identity,
      providerId: pid,
    });
    if (resolved) {
      const modelEntry = resolveModelForTier(
        pid,
        params.tier,
        pid === requestedProvider ? params.preferredModelId : null
      );
      const languageModel = createLanguageModelInstance({
        providerId: pid,
        modelId: modelEntry.id,
        apiKey: resolved.apiKey,
        customBaseUrl: resolved.customBaseUrl,
      });
      return {
        languageModel,
        modelEntry,
        providerId: pid,
        credentialSource: resolved.source,
      };
    }
  }

  throw new Error(
    "No AI provider key configured. Add an encrypted BYOK key in Settings -> AI & Agent."
  );
}

export function toAiSdkToolDeclarations(tools: AgentToolDefinition[]): ToolSet {
  const out: ToolSet = {};
  for (const t of tools) {
    const schema = z.toJSONSchema(t.inputSchema) as Record<string, unknown>;
    out[t.name] = {
      description: t.description,
      inputSchema: jsonSchema(schema),
    };
  }
  return out;
}

export interface StreamStepInvocationResult {
  text: string;
  toolCalls: Array<{
    toolCallId: string;
    toolName: string;
    input: Record<string, unknown>;
  }>;
  metrics: RunMetrics;
}

/**
 * Executes ONE non-auto-executing LLM step via Vercel AI SDK `streamText`,
 * streaming text deltas immediately while returning tool calls for explicit
 * server-side governance & execution in `OrchestratorEngine`.
 */
export async function streamModelStep(params: {
  runtime: ResolvedModelRuntime;
  system: string;
  messages: ModelMessage[];
  tools: AgentToolDefinition[];
  abortSignal?: AbortSignal;
  onTextDelta?: (delta: string) => Promise<void> | void;
}): Promise<StreamStepInvocationResult> {
  const startMs = Date.now();
  const sdkTools = toAiSdkToolDeclarations(params.tools);

  const result = streamText({
    model: params.runtime.languageModel,
    system: params.system,
    messages: params.messages,
    tools: Object.keys(sdkTools).length > 0 ? sdkTools : undefined,
    abortSignal: params.abortSignal,
  });

  let fullText = "";
  const toolCalls: Array<{
    toolCallId: string;
    toolName: string;
    input: Record<string, unknown>;
  }> = [];

  for await (const part of result.stream) {
    if (part.type === "text-delta") {
      const delta = part.text;
      if (delta) {
        fullText += delta;
        await params.onTextDelta?.(delta);
      }
    } else if (part.type === "tool-call") {
      toolCalls.push({
        toolCallId: part.toolCallId,
        toolName: part.toolName,
        input:
          part.input && typeof part.input === "object" && !Array.isArray(part.input)
            ? (part.input as Record<string, unknown>)
            : {},
      });
    } else if (part.type === "error") {
      throw part.error instanceof Error
        ? part.error
        : new Error(String(part.error || "Model stream error"));
    }
  }

  const usage = await result.totalUsage;
  const inputTokens = usage.inputTokens ?? 0;
  const cachedTokens = usage.inputTokenDetails?.cacheReadTokens ?? 0;
  const outputTokens = usage.outputTokens ?? 0;
  const reasoningTokens = usage.outputTokenDetails?.reasoningTokens ?? 0;
  const latencyMs = Math.max(1, Date.now() - startMs);

  const metrics: RunMetrics = {
    inputTokens,
    cachedTokens,
    outputTokens,
    reasoningTokens,
    latencyMs,
    estimatedCostUsd: estimateUsageCostUsd({
      model: params.runtime.modelEntry,
      inputTokens,
      cachedTokens,
      outputTokens,
    }),
    cacheHitRatio:
      inputTokens > 0 ? Math.round((cachedTokens / inputTokens) * 1000) / 1000 : 0,
    modelTier: params.runtime.modelEntry.tier,
    providerId: params.runtime.providerId,
    modelId: params.runtime.modelEntry.id,
  };

  return { text: fullText, toolCalls, metrics };
}

export async function summarizeWithFastModel(params: {
  runtime: ResolvedModelRuntime;
  prompt: string;
  abortSignal?: AbortSignal;
}): Promise<string> {
  const res = await generateText({
    model: params.runtime.languageModel,
    system:
      "Compress conversation history into a concise structured <session_state> summary preserving goals, decisions, entity UUIDs, and pending actions. Output plain text only.",
    prompt: params.prompt,
    abortSignal: params.abortSignal,
  });
  return res.text.trim();
}
