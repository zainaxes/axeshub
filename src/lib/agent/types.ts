import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";

export type AgentRoleMode = "PUBLIC_SHOPPER" | "PUBLIC_MERCHANT" | "FOUNDER_OWNER";

export type RiskTier = 0 | 1 | 2 | 3;

export type ModelTier = "tier0" | "tier1" | "tier2";

export type ExecutionMode = "default" | "auto" | "turbo";

export type ProviderId =
  | "google"
  | "gemini"
  | "openai"
  | "anthropic"
  | "groq"
  | "openrouter"
  | "custom";

export type ToolPackId =
  | "core"
  | "shopper"
  | "catalog"
  | "orders_cod"
  | "discounts"
  | "theme_engine"
  | "seo_geo"
  | "analytics"
  | "founder_ops"
  | "automations";

export type RunStatus =
  | "QUEUED"
  | "RUNNING"
  | "AWAITING_APPROVAL"
  | "PAUSED"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

export type UiCardType =
  | "data_card"
  | "action_result"
  | "theme_preview"
  | "approval_card"
  | "clarification_chips";

export interface AgentIdentity {
  roleMode: AgentRoleMode;
  userId: string | null;
  userEmail: string | null;
  customerId: string | null;
  customerEmail: string | null;
  storeId: string | null;
  storeName: string | null;
  storeSlug: string | null;
  isSuperAdmin: boolean;
  founderMfaVerified: boolean;
  merchantRole?: "owner" | "staff";
  authSource: "cookie" | "bearer" | "customer_session" | "anonymous_storefront";
}

export interface DryRunDiffItem {
  targetId: string;
  label: string;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
}

export interface DryRunDiff {
  title: string;
  description: string;
  affectedCount: number;
  items: DryRunDiffItem[];
  requiresTypedConfirmation?: boolean;
  confirmationPhrase?: string;
}

export interface RollbackSnapshot {
  entityType: string;
  entityIds: string[];
  records: Array<Record<string, unknown>>;
  capturedAt: string;
}

export interface ToolExecutionContext {
  identity: AgentIdentity;
  storeId: string | null;
  supabase: SupabaseClient;
  runId: string;
  callId: string;
  idempotencyKey: string;
  executionMode: ExecutionMode;
  approvedByApprovalId?: string | null;
  activePacks: Set<ToolPackId>;
  discoverPack?: (pack: ToolPackId) => void;
}

export interface ToolExecutionEnvelope<TOutput = Record<string, unknown>> {
  success: boolean;
  summary: string;
  data?: TOutput;
  error?: string;
  uiComponentType?: UiCardType;
  uiPayload?: Record<string, unknown>;
  undoAuditId?: string;
  deepLink?: string;
  jitInstructions?: string;
}

export interface AgentToolDefinition<
  TInput extends z.ZodTypeAny = z.ZodTypeAny,
  TOutput = Record<string, unknown>,
> {
  name: string;
  pack: ToolPackId;
  description: string;
  inputSchema: TInput;
  riskTier: RiskTier;
  allowedModes: readonly AgentRoleMode[];
  requiredPermissions?: readonly string[];
  idempotent: boolean;
  jitInstructions?: string;
  uiComponentType?: UiCardType;
  buildDryRunDiff?: (
    ctx: ToolExecutionContext,
    args: z.infer<TInput>
  ) => Promise<DryRunDiff>;
  captureBeforeSnapshot?: (
    ctx: ToolExecutionContext,
    args: z.infer<TInput>
  ) => Promise<RollbackSnapshot | null>;
  applyRollback?: (
    ctx: ToolExecutionContext,
    snapshot: RollbackSnapshot,
    args: Record<string, unknown>,
    afterSnapshot?: Record<string, unknown>
  ) => Promise<{ success: boolean; summary: string; error?: string }>;
  execute: (
    ctx: ToolExecutionContext,
    args: z.infer<TInput>
  ) => Promise<ToolExecutionEnvelope<TOutput>>;
}

export interface RunMetrics {
  inputTokens: number;
  cachedTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  latencyMs: number;
  estimatedCostUsd: number;
  cacheHitRatio: number;
  modelTier: ModelTier;
  providerId: string;
  modelId: string;
}

export type TypedStreamEvent =
  | {
      type: "run.started";
      seq: number;
      ts: string;
      runId: string;
      threadId: string;
      mode: AgentRoleMode;
      modelTier: ModelTier;
      providerId: string;
      modelId: string;
    }
  | {
      type: "status.step";
      seq: number;
      ts: string;
      stepId: string;
      label: string;
      state: "running" | "done" | "error";
      durationMs?: number;
      detail?: string;
    }
  | {
      type: "text.delta";
      seq: number;
      ts: string;
      messageId: string;
      delta: string;
    }
  | {
      type: "tool.call";
      seq: number;
      ts: string;
      callId: string;
      toolName: string;
      argsSummary: string;
      riskTier: RiskTier;
    }
  | {
      type: "tool.result";
      seq: number;
      ts: string;
      callId: string;
      toolName: string;
      success: boolean;
      summary: string;
      uiComponentType?: UiCardType;
      uiPayload?: Record<string, unknown>;
      undoSnapshotId?: string;
      deepLink?: string;
    }
  | {
      type: "approval.required";
      seq: number;
      ts: string;
      approvalId: string;
      runId: string;
      callId: string;
      toolName: string;
      riskTier: RiskTier;
      title: string;
      description: string;
      diff: DryRunDiff;
      expiresAt: string;
    }
  | {
      type: "run.metrics";
      seq: number;
      ts: string;
      metrics: RunMetrics;
    }
  | {
      type: "run.completed";
      seq: number;
      ts: string;
      runId: string;
      threadId: string;
      finalText: string;
    }
  | {
      type: "run.paused";
      seq: number;
      ts: string;
      runId: string;
      reason: "AWAITING_APPROVAL" | "CLARIFICATION" | "CIRCUIT_BREAKER";
      approvalId?: string;
    }
  | {
      type: "run.error";
      seq: number;
      ts: string;
      code: string;
      message: string;
    };

export type TypedStreamEventInput = TypedStreamEvent extends infer E
  ? E extends TypedStreamEvent
    ? Omit<E, "seq" | "ts">
    : never
  : never;
