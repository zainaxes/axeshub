import type {
  AgentRoleMode,
  DryRunDiff,
  ExecutionMode,
  ModelTier,
  ProviderId,
  RiskTier,
  RunMetrics,
  UiCardType,
} from "@/lib/agent/types";

export interface UiStepItem {
  id: string;
  label: string;
  state: "running" | "done" | "error";
  durationMs?: number;
}

export interface UiAttachmentItem {
  id?: string;
  name: string;
  mimeType: string;
  size?: number;
  kind?: "image" | "text";
  previewUrl?: string;
  extractedText?: string;
}

export interface UiMentionItem {
  kind: "product" | "order" | "category" | "customer" | "store";
  id: string;
  label: string;
  subtitle?: string;
}

export interface UiCardEnvelope {
  callId: string;
  toolName: string;
  uiComponentType: UiCardType;
  uiPayload: Record<string, unknown>;
  undoSnapshotId?: string;
  deepLink?: string;
  rolledBack?: boolean;
  approvalStatus?: "PENDING" | "APPROVED" | "REJECTED" | "EXECUTED";
}

export interface AgentMessageItem {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: string;
  status?: "pending" | "running" | "AWAITING_APPROVAL" | "done" | "error" | "cancelled";
  steps?: UiStepItem[];
  cards?: UiCardEnvelope[];
  metrics?: RunMetrics;
  attachments?: UiAttachmentItem[];
  mentions?: UiMentionItem[];
  runId?: string;
}

export interface AgentThreadSummary {
  id: string;
  title: string;
  mode: ExecutionMode;
  model_id: string;
  model_tier: ModelTier;
  role_mode: AgentRoleMode;
  context_scope: string;
  updated_at: string;
  created_at: string;
}

export interface PendingApprovalRecord {
  id: string;
  run_id: string;
  thread_id: string | null;
  call_id: string;
  tool_name: string;
  risk_tier: RiskTier;
  role_mode: AgentRoleMode;
  title: string;
  description: string;
  diff_json: DryRunDiff;
  affected_count: number;
  confirmation_token: string | null;
  status: string;
  expires_at: string;
  created_at: string;
}

export interface AuditLogRecord {
  id: string;
  run_id: string | null;
  store_id: string | null;
  actor_email: string | null;
  role_mode: AgentRoleMode;
  tool_name: string;
  risk_tier: RiskTier;
  action_summary: string;
  rollback_status: "NONE" | "AVAILABLE" | "ROLLED_BACK" | "FAILED";
  rolled_back_at: string | null;
  created_at: string;
}

export interface VaultCredentialItem {
  providerId: ProviderId;
  hasKeyConfigured: boolean;
  keyHint: string;
  customBaseUrl?: string;
  scope: "store" | "founder";
  updatedAt: string;
}

export interface CanvasArtifact {
  id: string;
  kind: "data_table" | "theme_preview" | "diff_json" | "markdown_report";
  title: string;
  payload: Record<string, unknown>;
}

export type AgentSurfaceMode = "closed" | "launcher" | "panel" | "workspace";

export interface PageContextEntry {
  key: string;
  description: string;
  value: unknown;
}
