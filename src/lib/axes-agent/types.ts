export type AxesAgentProviderId =
  | "gemini"
  | "openai"
  | "anthropic"
  | "openrouter"
  | "custom"
  | "local";

export type AxesAgentMode = "turbo" | "auto" | "review" | "default";

export type AxesReasoningLevel = "low" | "medium" | "high";

export type AxesNotificationDisplay =
  | "popup_and_badge"
  | "badge_only"
  | "popup_only"
  | "off";

export interface AxesAgentSettings {
  /** Primary execution engine: BYOK active by default; platform key hook supported on backend */
  keySource: "byok" | "platform" | "local";
  providerId: AxesAgentProviderId;
  hasKeyConfigured: boolean;
  maskedKey?: string;
  customBaseUrl?: string;
  modelId: string;
  availableModels?: AxesModelOption[];
  reasoningLevel: AxesReasoningLevel;
  defaultMode: AxesAgentMode;
  requireHighRiskConfirmation: boolean;
  voiceEnabled: boolean;
  liveVoiceName: string;
  notificationDisplay: AxesNotificationDisplay;
  notificationSoundEnabled: boolean;
  chatHistoryPermanent: boolean;
  customSystemInstructions: string;
  updatedAt?: string;
}

export interface AxesAgentAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dataUrl?: string;
  textPreview?: string;
}

export interface AxesAgentStep {
  id: string;
  label: string;
  detail?: string;
  status: "pending" | "running" | "done" | "waiting_approval" | "error";
  toolName?: string;
  durationMs?: number;
}

export interface AxesAgentPendingApproval {
  id: string;
  actionTitle: string;
  summary: string;
  commandId?: string;
  riskLevel: "low" | "medium" | "high";
  payload?: Record<string, unknown>;
}

export interface AxesAgentMessage {
  id: string;
  conversationId: string;
  role: "user" | "assistant" | "system";
  content: string;
  thinking?: string;
  attachments?: AxesAgentAttachment[];
  steps?: AxesAgentStep[];
  toolCalls?: Array<{
    name: string;
    args?: Record<string, unknown>;
    resultSummary?: string;
    ok: boolean;
  }>;
  pendingApproval?: AxesAgentPendingApproval | null;
  status: "pending" | "running" | "waiting_approval" | "done" | "error";
  createdAt: string;
}

export interface AxesAgentConversation {
  id: string;
  storeId: string;
  title: string;
  mode: AxesAgentMode;
  modelId: string;
  reasoningLevel: AxesReasoningLevel;
  contextScope: "store" | "builder";
  createdAt: string;
  updatedAt: string;
  messages?: AxesAgentMessage[];
}

export type AxesCustomizationKind = "skill" | "mcp" | "rule";

export interface AxesAgentCustomization {
  id: string;
  storeId: string;
  kind: AxesCustomizationKind;
  name: string;
  slug: string;
  description: string;
  content: string;
  configJson: Record<string, unknown>;
  isEnabled: boolean;
  isBuiltin: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AxesAgentAutomation {
  id: string;
  storeId: string;
  name: string;
  prompt: string;
  triggerType: "manual" | "schedule" | "event";
  scheduleCron?: string | null;
  eventName?: string | null;
  mode: "turbo" | "auto" | "default";
  isEnabled: boolean;
  lastRunAt?: string | null;
  lastStatus?: string | null;
  lastSummary?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AxesAgentNotification {
  id: string;
  storeId: string;
  conversationId?: string | null;
  title: string;
  message: string;
  status: "completed" | "needs_approval" | "error" | "info";
  actionLink?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface AxesModelOption {
  id: string;
  label: string;
  providerId: AxesAgentProviderId;
  supportsReasoning: boolean;
  supportsLiveVoice: boolean;
}

export const AXES_MODEL_CATALOG: AxesModelOption[] = [];

export const DEFAULT_AXES_AGENT_SETTINGS: AxesAgentSettings = {
  keySource: "byok",
  providerId: "gemini",
  hasKeyConfigured: false,
  modelId: "",
  availableModels: [],
  reasoningLevel: "medium",
  defaultMode: "auto",
  requireHighRiskConfirmation: true,
  voiceEnabled: true,
  liveVoiceName: "Aoede",
  notificationDisplay: "popup_and_badge",
  notificationSoundEnabled: true,
  chatHistoryPermanent: true,
  customSystemInstructions: "",
};
