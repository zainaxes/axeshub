import type { SupabaseClient } from "@supabase/supabase-js";

export type ZedRiskLevel = "low" | "medium" | "high";

export type ZedCategory =
  | "products"
  | "orders"
  | "inventory"
  | "customers"
  | "discounts"
  | "settings"
  | "analytics"
  | "system";

export type ZedParameterType =
  | "string"
  | "number"
  | "boolean"
  | "date"
  | "entity_id"
  | "enum";

export interface ZedToolParameter {
  name: string;
  type: ZedParameterType;
  description: string;
  required: boolean;
  enumValues?: string[];
  defaultValue?: any;
}

export interface ZedExecutionContext {
  storeId: string;
  storeName: string;
  storeSlug: string;
  userId: string;
  userEmail: string;
  isSuperAdmin: boolean;
  conversationId: string;
  idempotencyKey?: string;
  client: SupabaseClient;
}

export interface ZedToolResult<T = any> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
  affectedEntity?: {
    type: string;
    id: string;
    name?: string;
  };
  undoAvailable?: boolean;
}

export interface ZedCommand<P = any, R = any> {
  id: string;
  name: string;
  description: string;
  category: ZedCategory;
  aliases: string[];
  requiredPermissions: string[];
  parameters: ZedToolParameter[];
  riskLevel: ZedRiskLevel;
  requiresConfirmation?: boolean | ((params: P, ctx: ZedExecutionContext) => boolean);
  getConfirmationPrompt?: (params: P, resolvedEntities?: any) => string;
  handler: (ctx: ZedExecutionContext, params: P) => Promise<ZedToolResult<R>>;
}

export interface ZedConfirmationRequest {
  confirmationId: string;
  commandId: string;
  parameters: Record<string, any>;
  prompt: string;
  impactSummary: {
    affectedCount?: number;
    financialAmount?: number;
    currency?: string;
    irreversible?: boolean;
  };
  expiresAt: number;
}

export interface ZedClarificationMissingParam {
  name: string;
  prompt: string;
  type: ZedParameterType;
  choices?: string[];
}

export interface ZedClarificationRequest {
  commandId: string;
  partialParameters: Record<string, any>;
  missingParameters: ZedClarificationMissingParam[];
}

export interface ZedAmbiguousEntity {
  entityType: string;
  searchTerm: string;
  matches: {
    id: string;
    name: string;
    details?: string;
  }[];
}

export type ZedPipelineStatus =
  | "executed"
  | "needs_confirmation"
  | "needs_clarification"
  | "ambiguous_entity"
  | "permission_denied"
  | "unrecognized"
  | "error";

export interface ZedPipelineResponse {
  status: ZedPipelineStatus;
  message: string;
  commandId?: string;
  data?: any;
  confirmation?: ZedConfirmationRequest;
  clarification?: ZedClarificationRequest;
  ambiguousEntity?: ZedAmbiguousEntity;
  suggestions?: { commandId: string; label: string; example: string }[];
  auditLogId?: string;
}

export interface ZedParseResult {
  status: "matched" | "clarification_needed" | "ambiguous" | "unrecognized";
  command?: ZedCommand;
  parameters?: Record<string, any>;
  clarification?: ZedClarificationRequest;
  suggestions?: { commandId: string; label: string; example: string }[];
  confidence: number;
}

