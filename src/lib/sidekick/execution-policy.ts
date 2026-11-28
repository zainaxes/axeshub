import type { ExecutionMode } from "./models";

export type ToolRiskLevel = "read" | "safe_write" | "critical_write";

export interface PolicyEvaluationInput {
  mode: ExecutionMode;
  storeId: string;
  userId: string;
  toolName: string;
  riskLevel: ToolRiskLevel;
  resourceSummary: string;
  approvedTools?: Set<string>;
  standingCriticalApproved?: boolean;
}

export interface PolicyDecision {
  permitted: boolean;
  requiresApproval: boolean;
  reason: string;
  toolName: string;
  riskLevel: ToolRiskLevel;
  resourceSummary: string;
}

/**
 * Deterministic server-side risk registry for every store tool.
 * Never rely solely on model judgment for risk classification.
 */
export const TOOL_RISK_REGISTRY: Record<string, ToolRiskLevel> = {
  // Read-only lookups & analytics
  searchProducts: "read",
  getProductDetails: "read",
  listCategories: "read",
  searchOrders: "read",
  getOrderDetails: "read",
  listReturns: "read",
  listReviews: "read",
  searchCustomers: "read",
  getCustomerHistory: "read",
  listDiscounts: "read",
  listCoupons: "read",
  getStoreAnalytics: "read",
  getStoreSettings: "read",

  // Routine authorized mutations
  createProduct: "safe_write",
  updateProduct: "safe_write",
  setProductStatus: "safe_write",
  adjustInventoryStock: "safe_write",
  createCategory: "safe_write",
  updateCategory: "safe_write",
  updateOrderFulfillment: "safe_write",
  updateOrderPaymentStatus: "safe_write",
  updateOrderAdminNotes: "safe_write",
  updateReturnStatus: "safe_write",
  moderateReview: "safe_write",
  createDiscount: "safe_write",
  toggleDiscountActive: "safe_write",
  createCoupon: "safe_write",
  toggleCouponActive: "safe_write",
  updateStoreSettings: "safe_write",

  // High-impact / destructive mutations
  deleteProduct: "critical_write",
  bulkDeleteProducts: "critical_write",
  bulkUpdateProductStatus: "critical_write",
  bulkUpdateProductPrice: "critical_write",
  cancelAndRefundOrder: "critical_write",
  deleteDiscount: "critical_write",
  deleteCoupon: "critical_write",
  deleteCategory: "critical_write",
};

export function classifyToolRisk(toolName: string): ToolRiskLevel {
  return TOOL_RISK_REGISTRY[toolName] ?? "critical_write";
}

export function normalizeExecutionMode(raw?: string | null): ExecutionMode {
  const val = (raw || "").trim().toLowerCase();
  if (val === "default" || val === "auto" || val === "turbo") {
    return val;
  }
  return "auto";
}

/**
 * Evaluates whether a tool call can execute immediately or must pause for
 * explicit user approval under the active ExecutionMode.
 */
export function evaluateExecutionPolicy(
  input: PolicyEvaluationInput
): PolicyDecision {
  const {
    mode,
    storeId,
    userId,
    toolName,
    riskLevel,
    resourceSummary,
    approvedTools,
    standingCriticalApproved,
  } = input;

  if (!storeId || !userId) {
    return {
      permitted: false,
      requiresApproval: false,
      reason: "Unauthorized: missing authenticated store or user scope.",
      toolName,
      riskLevel,
      resourceSummary,
    };
  }

  const isExplicitlyApproved = Boolean(approvedTools?.has(toolName));

  if (mode === "default") {
    if (isExplicitlyApproved) {
      return {
        permitted: true,
        requiresApproval: false,
        reason: "Explicitly approved by user in Default mode.",
        toolName,
        riskLevel,
        resourceSummary,
      };
    }
    return {
      permitted: false,
      requiresApproval: true,
      reason: `Default mode requires explicit user approval before running "${toolName}".`,
      toolName,
      riskLevel,
      resourceSummary,
    };
  }

  if (mode === "auto") {
    if (riskLevel === "read" || riskLevel === "safe_write") {
      return {
        permitted: true,
        requiresApproval: false,
        reason: `Auto mode permits ${riskLevel} operation "${toolName}" within store scope.`,
        toolName,
        riskLevel,
        resourceSummary,
      };
    }
    if (isExplicitlyApproved) {
      return {
        permitted: true,
        requiresApproval: false,
        reason: "Critical operation explicitly approved by user in Auto mode.",
        toolName,
        riskLevel,
        resourceSummary,
      };
    }
    return {
      permitted: false,
      requiresApproval: true,
      reason: `Auto mode pauses for confirmation before critical operation "${toolName}".`,
      toolName,
      riskLevel,
      resourceSummary,
    };
  }

  // Turbo mode: maximum authorized autonomy within store scope
  if (riskLevel === "read" || riskLevel === "safe_write") {
    return {
      permitted: true,
      requiresApproval: false,
      reason: `Turbo mode auto-executes ${riskLevel} operation "${toolName}".`,
      toolName,
      riskLevel,
      resourceSummary,
    };
  }

  if (isExplicitlyApproved || standingCriticalApproved) {
    return {
      permitted: true,
      requiresApproval: false,
      reason: "Turbo mode executes authorized critical operation.",
      toolName,
      riskLevel,
      resourceSummary,
    };
  }

  return {
    permitted: false,
    requiresApproval: true,
    reason: `Turbo mode requires explicit authorization for destructive operation "${toolName}".`,
    toolName,
    riskLevel,
    resourceSummary,
  };
}

export interface PolicyAuditEvent {
  timestamp: string;
  storeId: string;
  userId: string;
  mode: ExecutionMode;
  toolName: string;
  riskLevel: ToolRiskLevel;
  decision: "executed" | "approval_required" | "blocked" | "error";
  resourceSummary: string;
}

const recentAuditLog: PolicyAuditEvent[] = [];

export function recordPolicyAudit(event: PolicyAuditEvent): void {
  recentAuditLog.push(event);
  if (recentAuditLog.length > 200) {
    recentAuditLog.shift();
  }
}

export function getRecentPolicyAudits(storeId: string): PolicyAuditEvent[] {
  return recentAuditLog.filter((e) => e.storeId === storeId).slice(-50);
}
