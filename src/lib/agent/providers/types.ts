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
    thoughtSignature?: string;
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
    if (
      k === "$schema" ||
      k === "$id" ||
      k === "$ref" ||
      k === "definitions" ||
      k === "$defs" ||
      k === "additionalProperties" ||
      k === "title"
    ) {
      continue;
    }
    if (k === "exclusiveMinimum") {
      if (typeof v === "number" && out.minimum === undefined) {
        out.minimum = v;
      }
      continue;
    }
    if (k === "exclusiveMaximum") {
      if (typeof v === "number" && out.maximum === undefined) {
        out.maximum = v;
      }
      continue;
    }
    if (k === "properties" && v && typeof v === "object" && !Array.isArray(v)) {
      const cleanProps: Record<string, unknown> = {};
      for (const [pk, pv] of Object.entries(v as Record<string, unknown>)) {
        cleanProps[pk] = cleanJsonSchemaNode(pv);
      }
      out.properties = cleanProps;
    } else if (k === "items" && v && typeof v === "object") {
      out.items = cleanJsonSchemaNode(v);
    } else if ((k === "anyOf" || k === "oneOf") && Array.isArray(v)) {
      const nonNull = v.filter((x) => x && typeof x === "object" && (x as any).type !== "null");
      if (nonNull.length === 1) {
        const merged = cleanJsonSchemaNode(nonNull[0]);
        Object.assign(out, merged);
        out.nullable = true;
      } else {
        out[k] = v.map((item) => cleanJsonSchemaNode(item));
      }
    } else {
      out[k] = v;
    }
  }

  return out;
}

/**
 * Strict sanitizer for Google Gemini API Schema objects.
 * Gemini's protobuf Schema rejects draft-2020 keywords like exclusiveMinimum, minLength, etc.
 */
export function sanitizeGeminiSchema(node: unknown): Record<string, unknown> {
  if (!node || typeof node !== "object" || Array.isArray(node)) {
    return { type: "object", properties: {} };
  }
  const src = node as Record<string, unknown>;
  const out: Record<string, unknown> = {};

  if (src.type) out.type = String(src.type).toLowerCase();
  if (src.description) out.description = String(src.description);
  if (src.format) out.format = String(src.format);
  if (src.nullable !== undefined) out.nullable = Boolean(src.nullable);
  if (Array.isArray(src.enum)) out.enum = src.enum.map(String);

  if (src.properties && typeof src.properties === "object" && !Array.isArray(src.properties)) {
    const cleanProps: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(src.properties as Record<string, unknown>)) {
      cleanProps[k] = sanitizeGeminiSchema(v);
    }
    out.properties = cleanProps;
  }

  if (Array.isArray(src.required)) {
    const validKeys = out.properties ? Object.keys(out.properties) : [];
    out.required = src.required.filter(
      (r) => typeof r === "string" && (validKeys.length === 0 || validKeys.includes(r))
    );
  }

  if (src.items && typeof src.items === "object") {
    out.items = sanitizeGeminiSchema(src.items);
  }

  if (Array.isArray(src.anyOf) || Array.isArray(src.oneOf)) {
    const arr = (src.anyOf || src.oneOf) as any[];
    const nonNull = arr.filter((x) => x && typeof x === "object" && (x as any).type !== "null");
    if (nonNull.length === 1) {
      const merged = sanitizeGeminiSchema(nonNull[0]);
      Object.assign(out, merged);
      out.nullable = true;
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
