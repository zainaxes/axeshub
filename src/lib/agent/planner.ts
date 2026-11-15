import type {
  AgentExecutionMode,
  AgentRole,
  PlanStep,
  TaskComplexity,
  ToolNamespace,
} from "./types";
import { isNamespaceAllowedForRole } from "./tools/registry";

export interface PlanningAssessment {
  complexity: TaskComplexity;
  suggestedMaxIterations: number;
  activatedNamespaces: ToolNamespace[];
  initialPlan: PlanStep[];
}

const NAMESPACE_KEYWORDS: Array<{ namespace: ToolNamespace; pattern: RegExp }> = [
  {
    namespace: "commerce.catalog",
    pattern: /\b(product|products|sku|variant|variants|category|categories|collection|bundle|upsell|catalog|catalogue|price)\b/i,
  },
  {
    namespace: "commerce.inventory",
    pattern: /\b(inventory|stock|low stock|out of stock|restock|warehouse|transfer|dead stock|purchase order)\b/i,
  },
  {
    namespace: "commerce.orders",
    pattern: /\b(order|orders|fulfill|fulfilment|fulfillment|cancel|refund|return|shipment|tracking|courier|unpaid|draft order)\b/i,
  },
  {
    namespace: "commerce.customers",
    pattern: /\b(customer|customers|profile|profiles|loyalty|points|vip|review|reviews|support ticket|privacy|gdpr)\b/i,
  },
  {
    namespace: "commerce.marketing",
    pattern: /\b(discount|discounts|coupon|coupons|voucher|bogo|sale|promo|promotion|campaign|seo|email)\b/i,
  },
  {
    namespace: "commerce.storefront",
    pattern: /\b(page|pages|builder|theme|banner|menu|navigation|storefront|redesign|layout|section|hero|3d|webgl)\b/i,
  },
  {
    namespace: "commerce.finance",
    pattern: /\b(revenue|sales|profit|margin|cogs|expense|accounting|payout|reconcile|report|analytics|aov)\b/i,
  },
  {
    namespace: "commerce.store",
    pattern: /\b(setting|settings|currency|language|shipping|tax|policy|policies|checkout|payment|staff|role)\b/i,
  },
  {
    namespace: "commerce.advanced",
    pattern: /\b(b2b|wholesale|pos|register|market|markets|multi-currency|subscription|vendor|marketplace|booking|digital)\b/i,
  },
  {
    namespace: "research.web",
    pattern: /\b(research|competitor|competitors|web|internet|search online|latest|current|market trend|docs|documentation|url|http)\b/i,
  },
  {
    namespace: "coding.repo",
    pattern: /\b(repo|repository|git|diff|patch|test|tests|lint|build|bug|stack trace|typescript|codebase|file|function|commit)\b/i,
  },
];

/**
 * Deterministic zero-LLM Task Planner & Namespace Router.
 * Avoids sending 50+ unused schemas while selecting adaptive depth per workload.
 */
export function assessTaskAndPlan(params: {
  prompt: string;
  mode: AgentExecutionMode;
  agentRole?: AgentRole;
  inBuilder?: boolean;
  hasMcpTools?: boolean;
  defaultMaxIterations?: number;
}): PlanningAssessment {
  const prompt = params.prompt.trim();
  const matched = new Set<ToolNamespace>(["core"]);

  for (const rule of NAMESPACE_KEYWORDS) {
    if (rule.pattern.test(prompt)) {
      if (isNamespaceAllowedForRole(rule.namespace, params.agentRole)) {
        matched.add(rule.namespace);
      }
    }
  }

  if (params.inBuilder && isNamespaceAllowedForRole("commerce.storefront", params.agentRole)) {
    matched.add("commerce.storefront");
  }
  if (params.hasMcpTools && /\b(mcp|connector|external|sync)\b/i.test(prompt)) {
    if (isNamespaceAllowedForRole("mcp.external", params.agentRole)) {
      matched.add("mcp.external");
    }
  }

  // Fallback: if nothing matched, open starter tools allowed for this role
  if (matched.size === 1) {
    if (params.agentRole === "builder") {
      matched.add("commerce.storefront");
      matched.add("commerce.catalog");
    } else {
      matched.add("commerce.store");
      matched.add("commerce.catalog");
      matched.add("commerce.orders");
    }
  }

  const isCritical =
    /\b(refund|delete|bulk|migration|publish|cancel all|security|deploy|privacy)\b/i.test(prompt);
  const clauseCount = prompt.split(/\b(?:and|then|also|plus)\b|,|;/i).filter((s) => s.trim().length > 4).length;
  const wordCount = prompt.split(/\s+/).filter(Boolean).length;

  let complexity: TaskComplexity = "simple";
  if (isCritical) {
    complexity = "critical";
  } else if (wordCount > 35 || clauseCount >= 3 || matched.size >= 4) {
    complexity = "complex";
  } else if (wordCount > 12 || clauseCount >= 2 || matched.size >= 3) {
    complexity = "medium";
  }

  const baseMax = params.defaultMaxIterations ?? (params.mode === "turbo" ? 12 : 8);
  const suggestedMaxIterations =
    complexity === "simple"
      ? Math.min(baseMax, 4)
      : complexity === "medium"
        ? Math.min(baseMax, 6)
        : baseMax;

  const initialPlan: PlanStep[] = buildInitialPlanSteps(complexity, Array.from(matched));

  return {
    complexity,
    suggestedMaxIterations,
    activatedNamespaces: Array.from(matched),
    initialPlan,
  };
}

function buildInitialPlanSteps(
  complexity: TaskComplexity,
  namespaces: ToolNamespace[]
): PlanStep[] {
  if (complexity === "simple") {
    return [
      {
        id: "step_execute",
        title: "Inspect store state and execute request",
        namespace: namespaces.find((n) => n !== "core") || "core",
        status: "running",
      },
    ];
  }

  if (complexity === "medium") {
    return [
      {
        id: "step_inspect",
        title: "Verify current store/task context",
        status: "running",
      },
      {
        id: "step_execute",
        title: "Execute planned operations",
        status: "pending",
      },
      {
        id: "step_verify",
        title: "Verify updated state and summarize",
        status: "pending",
      },
    ];
  }

  return [
    {
      id: "step_analyze",
      title: "Analyze requirements, dependencies, and permissions",
      status: "running",
    },
    {
      id: "step_gather",
      title: "Inspect existing records and constraints",
      status: "pending",
    },
    {
      id: "step_execute",
      title:
        complexity === "critical"
          ? "Execute changes with required safety/approval checkpoints"
          : "Execute multi-step changes",
      status: "pending",
    },
    {
      id: "step_verify",
      title: "Verify final state and confirm no regressions",
      status: "pending",
    },
  ];
}

export function advancePlanProgress(
  plan: PlanStep[],
  update: {
    phase: "running_tools" | "waiting_approval" | "completed" | "failed";
    toolName?: string;
    detail?: string;
  }
): PlanStep[] {
  const next = plan.map((s) => ({ ...s }));
  if (next.length === 0) return next;

  if (update.phase === "waiting_approval") {
    const idx = next.findIndex((s) => s.status === "running" || s.status === "pending");
    if (idx >= 0) {
      next[idx].status = "waiting_approval";
      next[idx].detail = update.detail;
      next[idx].toolName = update.toolName;
    }
    return next;
  }

  if (update.phase === "failed") {
    const idx = next.findIndex((s) => s.status === "running" || s.status === "waiting_approval");
    if (idx >= 0) {
      next[idx].status = "failed";
      next[idx].detail = update.detail;
    }
    return next;
  }

  if (update.phase === "completed") {
    for (const step of next) {
      if (step.status !== "failed" && step.status !== "skipped") {
        step.status = "completed";
      }
    }
    return next;
  }

  // running_tools: mark first running as completed if moving forward, start next pending
  const runningIdx = next.findIndex((s) => s.status === "running" || s.status === "waiting_approval");
  if (runningIdx >= 0 && runningIdx < next.length - 1) {
    next[runningIdx].status = "completed";
    if (update.detail) next[runningIdx].detail = update.detail;
    next[runningIdx + 1].status = "running";
    if (update.toolName) next[runningIdx + 1].toolName = update.toolName;
  } else if (runningIdx >= 0) {
    next[runningIdx].status = "running";
    if (update.toolName) next[runningIdx].toolName = update.toolName;
    if (update.detail) next[runningIdx].detail = update.detail;
  }

  return next;
}
