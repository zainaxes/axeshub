import type { z } from "zod";

export type AgentProviderId =
  | "gemini"
  | "openai"
  | "anthropic"
  | "openrouter"
  | "groq"
  | "nvidia"
  | "ollama"
  | "openhands"
  | "cerebras"
  | "sambanova"
  | "together"
  | "mistral"
  | "deepseek"
  | "cohere"
  | "perplexity"
  | "litellm"
  | "custom"
  | "local";

export type AgentExecutionMode = "turbo" | "auto" | "review" | "default";

export type AgentRole = "dashboard" | "builder";

export type AgentReasoningLevel = "low" | "medium" | "high";

export type AgentRunStatus =
  | "queued"
  | "running"
  | "waiting_approval"
  | "pausing"
  | "paused"
  | "completed"
  | "failed"
  | "cancelled";

export type AgentRiskLevel = "low" | "medium" | "high";

export type TaskComplexity = "simple" | "medium" | "complex" | "critical";

export type ToolNamespace =
  | "core"
  | "commerce.store"
  | "commerce.catalog"
  | "commerce.inventory"
  | "commerce.orders"
  | "commerce.customers"
  | "commerce.marketing"
  | "commerce.storefront"
  | "commerce.finance"
  | "commerce.advanced"
  | "research.web"
  | "coding.repo"
  | "mcp.external";

export interface ModelCapabilityProfile {
  providerId: AgentProviderId;
  modelId: string;
  label: string;
  contextWindow: number;
  maxOutputTokens: number;
  supportsToolCalling: boolean;
  supportsParallelToolCalls: boolean;
  supportsStructuredOutput: boolean;
  supportsImageInput: boolean;
  supportsStreaming: boolean;
  supportsReasoningConfig: boolean;
  supportsPromptCaching: boolean;
  supportsLiveVoice: boolean;
  inputCostPer1MTokensUsd?: number;
  outputCostPer1MTokensUsd?: number;
  cachedInputCostPer1MTokensUsd?: number;
}

export interface NormalizedTokenUsage {
  providerId: AgentProviderId;
  modelId: string;
  inputTokens: number;
  cachedInputTokens: number;
  cacheWriteTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  usageSource: "provider_reported" | "estimated";
}

export interface AgentAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dataUrl?: string;
  textPreview?: string;
}

export interface CanonicalMessagePart {
  type: "text" | "image" | "tool_call" | "tool_result" | "thinking";
  text?: string;
  mimeType?: string;
  base64Data?: string;
  imageUrl?: string;
  toolCallId?: string;
  toolName?: string;
  toolArgs?: Record<string, unknown>;
  thoughtSignature?: string;
  toolResult?: {
    success: boolean;
    message: string;
    data?: unknown;
    errorCode?: string;
  };
}

export interface CanonicalMessage {
  id: string;
  role: "user" | "assistant" | "tool";
  parts: CanonicalMessagePart[];
  createdAt: string;
  isCompactedDigest?: boolean;
  metadata?: Record<string, unknown>;
}

export interface PlanStep {
  id: string;
  title: string;
  namespace?: ToolNamespace;
  status: "pending" | "running" | "waiting_approval" | "completed" | "failed" | "skipped";
  detail?: string;
  toolName?: string;
  durationMs?: number;
}

export interface AgentRuntimeActor {
  storeId: string;
  storeName: string;
  storeSlug: string;
  userId: string;
  userEmail: string;
  isSuperAdmin: boolean;
  isOwner?: boolean;
  roleName?: string;
}

export interface AgentToolExecutionContext {
  runId: string;
  actor: AgentRuntimeActor;
  mode: AgentExecutionMode;
  client: any;
  signal: AbortSignal;
  workingMemory?: Record<string, unknown>;
}

export interface AgentToolResult<TOutput = unknown> {
  success: boolean;
  message: string;
  data?: TOutput;
  errorCode?:
    | "VALIDATION_ERROR"
    | "PERMISSION_DENIED"
    | "MANAGER_APPROVAL_REQUIRED"
    | "FEATURE_UNSUPPORTED"
    | "NOT_FOUND"
    | "TIMEOUT"
    | "IDEMPOTENCY_CONFLICT"
    | "EXTERNAL_ERROR"
    | "INTERNAL_ERROR";
  affectedEntity?: {
    type: string;
    id: string;
    name?: string;
  };
  mutated?: boolean;
  artifacts?: Array<{
    type: string;
    label: string;
    content?: string;
  }>;
}

export interface AgentToolDefinition<
  TInput extends z.ZodTypeAny = z.ZodTypeAny,
  TOutput extends z.ZodTypeAny = z.ZodTypeAny,
> {
  /** Canonical name using dot notation, e.g. "products.create" */
  name: string;
  /** Safe function-calling identifier for LLM APIs, e.g. "products_create" */
  fnName: string;
  namespace: ToolNamespace;
  description: string;
  inputSchema: TInput;
  outputSchema?: TOutput;
  requiredPermissions: string[];
  requiredFeatures?: string[];
  riskLevel: AgentRiskLevel;
  requiresApproval?: (args: z.infer<TInput>, ctx: AgentToolExecutionContext) => boolean;
  idempotent: boolean;
  timeoutMs: number;
  auditPolicy: "always" | "mutations_only" | "none";
  keywords?: string[];
  handler: (
    args: z.infer<TInput>,
    ctx: AgentToolExecutionContext
  ) => Promise<AgentToolResult<z.infer<TOutput>>>;
}

export interface PlannedToolCall {
  id: string;
  toolName: string;
  fnName: string;
  args: Record<string, unknown>;
  riskLevel: AgentRiskLevel;
}

export interface PendingApprovalCheckpoint {
  approvalId: string;
  runId: string;
  actionTitle: string;
  summary: string;
  riskLevel: AgentRiskLevel;
  requiresManagerOverride: boolean;
  calls: PlannedToolCall[];
  expiresAt: string;
}

export interface ExecutedToolRecord {
  id: string;
  toolName: string;
  fnName: string;
  args: Record<string, unknown>;
  success: boolean;
  message: string;
  errorCode?: string;
  durationMs: number;
  idempotencyKey?: string;
  mutated?: boolean;
  dataSummary?: unknown;
  executedAt: string;
}

export interface RunSpendLimits {
  maxIterations: number;
  maxTokensPerRun: number;
  maxCostUsdPerRun: number;
  dailyStoreCostLimitUsd?: number;
  runTimeoutMs: number;
}

export interface RunCheckpointState {
  messages: CanonicalMessage[];
  activeNamespaces: ToolNamespace[];
  pendingToolCalls?: PlannedToolCall[];
  iteration: number;
  workingFacts: Record<string, unknown>;
}

export interface AgentRunRecord {
  id: string;
  storeId: string;
  conversationId?: string | null;
  userId: string;
  providerId: AgentProviderId;
  modelId: string;
  mode: AgentExecutionMode;
  reasoningLevel: AgentReasoningLevel;
  status: AgentRunStatus;
  goal: string;
  plan: PlanStep[];
  checkpoint?: RunCheckpointState | null;
  pendingApproval?: PendingApprovalCheckpoint | null;
  toolHistory: ExecutedToolRecord[];
  finalReply: string;
  thinkingSummary?: string;
  cancelRequested: boolean;
  pauseRequested?: boolean;
  limits: RunSpendLimits;
  iterationsUsed: number;
  usage: {
    inputTokens: number;
    cachedInputTokens: number;
    cacheWriteTokens: number;
    outputTokens: number;
    reasoningTokens: number;
    totalTokens: number;
    estimatedCostUsd: number;
    usageSource?: string;
  };
  errorMessage?: string | null;
  startedAt: string;
  completedAt?: string | null;
  updatedAt: string;
}

export type AgentStreamEventType =
  | "run.started"
  | "status.phase"
  | "plan.updated"
  | "thinking.delta"
  | "text.delta"
  | "tool.start"
  | "tool.result"
  | "approval.required"
  | "usage.updated"
  | "context.condensed"
  | "run.paused"
  | "run.resumed"
  | "run.completed"
  | "run.cancelled"
  | "run.error";

export interface AgentStreamEvent {
  id: string;
  runId: string;
  storeId: string;
  seq: number;
  type: AgentStreamEventType;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface StoreBusinessProfile {
  storeId: string;
  storeName: string;
  storeSlug: string;
  businessModels: string[];
  enabledFeatures: string[];
  primaryCurrency: string;
  jurisdictions: string[];
  updatedAt: string;
}
