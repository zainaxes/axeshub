import { z } from "zod";
import type {
  AgentProviderId,
  AgentReasoningLevel,
  CanonicalMessage,
  ModelCapabilityProfile,
  NormalizedTokenUsage,
} from "../types";

export type ProviderErrorKind =
  | "auth_invalid"
  | "rate_limit"
  | "context_overflow"
  | "transient_network"
  | "invalid_request"
  | "model_unavailable"
  | "provider_error";

export class NormalizedProviderError extends Error {
  readonly kind: ProviderErrorKind;
  readonly providerId: AgentProviderId;
  readonly modelId: string;
  readonly statusCode?: number;
  readonly retryable: boolean;
  readonly retryAfterMs?: number;

  constructor(params: {
    message: string;
    kind: ProviderErrorKind;
    providerId: AgentProviderId;
    modelId: string;
    statusCode?: number;
    retryable?: boolean;
    retryAfterMs?: number;
  }) {
    super(params.message);
    this.name = "NormalizedProviderError";
    this.kind = params.kind;
    this.providerId = params.providerId;
    this.modelId = params.modelId;
    this.statusCode = params.statusCode;
    this.retryable =
      params.retryable ??
      (params.kind === "rate_limit" ||
        params.kind === "transient_network" ||
        params.kind === "context_overflow");
    this.retryAfterMs = params.retryAfterMs;
  }
}

export interface ProviderToolSchema {
  name: string;
  description: string;
  jsonSchema: Record<string, unknown>;
}

export interface ProviderGenerateRequest {
  modelId: string;
  apiKey: string;
  customBaseUrl?: string;
  /** Zone 1 (Static core) + Zone 2 (Sorted tools & stable profile) */
  staticSystemPrompt: string;
  /** Zone 2/3 boundary marker for prompt caching */
  stableDomainContext?: string;
  messages: CanonicalMessage[];
  tools: ProviderToolSchema[];
  reasoningLevel: AgentReasoningLevel;
  maxOutputTokens?: number;
  temperature?: number;
  responseFormat?: "text" | "json";
  timeoutMs?: number;
  signal?: AbortSignal;
  onDelta?: (delta: { text?: string; thinking?: string }) => void;
}

export interface ProviderGenerateResponse {
  text: string;
  thinking?: string;
  toolCalls: Array<{
    id: string;
    fnName: string;
    args: Record<string, unknown>;
  }>;
  usage: NormalizedTokenUsage;
  finishReason: "stop" | "tool_calls" | "length" | "content_filter" | "error";
  rawResponse?: unknown;
}

export interface ModelProviderAdapter {
  readonly providerId: AgentProviderId;
  getDefaultCapabilities(modelId: string): ModelCapabilityProfile;
  generate(request: ProviderGenerateRequest): Promise<ProviderGenerateResponse>;
  validateCredentials?(params: {
    apiKey: string;
    customBaseUrl?: string;
    signal?: AbortSignal;
  }): Promise<{ valid: boolean; latencyMs: number; models?: ModelCapabilityProfile[]; error?: string }>;
}

/**
 * Converts a Zod v4 schema into a clean JSON Schema safe for Gemini, OpenAI, and Anthropic.
 * Strips $schema and unsupported root keywords cleanly.
 */
export function toProviderJsonSchema(schema: z.ZodTypeAny): Record<string, unknown> {
  const raw = z.toJSONSchema(schema) as Record<string, unknown>;
  return cleanJsonSchemaNode(raw);
}

function cleanJsonSchemaNode(node: unknown): Record<string, unknown> {
  if (!node || typeof node !== "object" || Array.isArray(node)) {
    return { type: "object", properties: {} };
  }
  const src = node as Record<string, unknown>;
  const out: Record<string, unknown> = {};

  for (const [k, v] of Object.entries(src)) {
    if (k === "$schema" || k === "additionalProperties") continue;
    if (k === "properties" && v && typeof v === "object" && !Array.isArray(v)) {
      const cleanProps: Record<string, unknown> = {};
      for (const [pk, pv] of Object.entries(v as Record<string, unknown>)) {
        cleanProps[pk] = cleanJsonSchemaNode(pv);
      }
      out.properties = cleanProps;
    } else if (k === "items" && v && typeof v === "object") {
      out.items = cleanJsonSchemaNode(v);
    } else if ((k === "anyOf" || k === "oneOf") && Array.isArray(v)) {
      out[k] = v.map((item) => cleanJsonSchemaNode(item));
    } else {
      out[k] = v;
    }
  }

  return out;
}

export class ProviderAdapterRegistry {
  private adapters = new Map<AgentProviderId, ModelProviderAdapter>();

  register(adapter: ModelProviderAdapter): void {
    this.adapters.set(adapter.providerId, adapter);
  }

  get(providerId: AgentProviderId): ModelProviderAdapter | undefined {
    return this.adapters.get(providerId);
  }

  has(providerId: AgentProviderId): boolean {
    return this.adapters.has(providerId);
  }

  listProviderIds(): AgentProviderId[] {
    return Array.from(this.adapters.keys());
  }
}
