import type {
  AgentIdentity,
  ModelTier,
  ToolPackId,
} from "@/lib/agent/types";

export interface Tier0CommandMatch {
  matched: true;
  command: string;
  toolName: string | null;
  args: Record<string, unknown>;
  staticReply?: string;
}

export interface RouteDecision {
  tier: ModelTier;
  reason: string;
  tier0Match?: Tier0CommandMatch;
  initialPacks: ToolPackId[];
}

const TIER2_COMPLEXITY_PATTERNS: RegExp[] = [
  /\b(audit|strategy|analyze|synthesize|migration|reconcile|multi-step|campaign|playbook)\b/i,
  /\b(theme|hero|landing page|html|css|layout|redesign|generate section)\b/i,
  /\b(bulk|all products|all stores|across stores|sweep|fraud|diagnose|refactor)\b/i,
  /\b(why did|root cause|compare|forecast|optimize)\b/i,
];

/**
 * Deterministic Tier 0 fast-path parser (0 LLM tokens, <50ms).
 * Maps explicit `/` slash commands directly to typed tool calls or instant responses.
 */
export function matchTier0FastPath(
  message: string,
  identity: AgentIdentity
): Tier0CommandMatch | null {
  const trimmed = message.trim();
  if (!trimmed.startsWith("/")) return null;

  const [rawCmd, ...rest] = trimmed.split(/\s+/);
  const cmd = rawCmd.toLowerCase();
  const argText = rest.join(" ").trim();

  if (cmd === "/help") {
    const common =
      "Available commands: `/stats [7d|30d]`, `/order <code|query>`, `/products [query]`, `/low-stock`, `/seo-audit`, `/cod-sweep`, `/jobs`";
    const founderExtra =
      identity.roleMode === "FOUNDER_OWNER"
        ? "\nFounder commands: `/briefing`, `/errors`, `/stores [query]`, `/global-cod`"
        : "";
    return {
      matched: true,
      command: cmd,
      toolName: null,
      args: {},
      staticReply: `${common}${founderExtra}`,
    };
  }

  if (identity.roleMode === "PUBLIC_SHOPPER") {
    if (cmd === "/order") {
      return {
        matched: true,
        command: cmd,
        toolName: "shopper_track_order",
        args: argText ? { orderCode: argText } : {},
      };
    }
    if (cmd === "/products" || cmd === "/search") {
      return {
        matched: true,
        command: cmd,
        toolName: "shopper_search_products",
        args: argText ? { query: argText, limit: 10 } : { limit: 10 },
      };
    }
    return null;
  }

  // Merchant or Founder commands
  if (cmd === "/stats" || cmd === "/digest") {
    const daysMatch = argText.match(/(\d+)/);
    const days = daysMatch ? Math.min(365, Math.max(1, Number(daysMatch[1]))) : argText === "today" || cmd === "/digest" ? 1 : 30;
    if (identity.roleMode === "FOUNDER_OWNER" && !identity.storeId) {
      return {
        matched: true,
        command: cmd,
        toolName: "founder_platform_digest",
        args: { hours: days * 24 },
      };
    }
    return {
      matched: true,
      command: cmd,
      toolName: "analytics_store_digest",
      args: { days },
    };
  }

  if (cmd === "/top-products") {
    return {
      matched: true,
      command: cmd,
      toolName: "catalog_search_products",
      args: { status: "published", limit: 15 },
    };
  }

  if (cmd === "/order" || cmd === "/orders") {
    return {
      matched: true,
      command: cmd,
      toolName: "orders_search",
      args: argText ? { query: argText, limit: 15 } : { limit: 15 },
    };
  }

  if (cmd === "/products") {
    return {
      matched: true,
      command: cmd,
      toolName: "catalog_search_products",
      args: argText ? { query: argText, limit: 15 } : { limit: 15 },
    };
  }

  if (cmd === "/low-stock") {
    return {
      matched: true,
      command: cmd,
      toolName: "catalog_search_products",
      args: { lowStockThreshold: 5, limit: 20 },
    };
  }

  if (cmd === "/cod-sweep" || cmd === "/cod-risk") {
    if (identity.roleMode === "FOUNDER_OWNER" && !identity.storeId) {
      return {
        matched: true,
        command: cmd,
        toolName: "founder_global_cod_sweep",
        args: { days: 14, minCancelledCount: 2 },
      };
    }
    return {
      matched: true,
      command: cmd,
      toolName: "orders_audit_cod_risk",
      args: { days: 14, minRiskScore: 40, limit: 15 },
    };
  }

  if (cmd === "/seo-audit" || cmd === "/launch-check") {
    if (identity.roleMode === "FOUNDER_OWNER" && !identity.storeId && cmd === "/launch-check") {
      return {
        matched: true,
        command: cmd,
        toolName: "founder_platform_digest",
        args: { hours: 24 },
      };
    }
    return {
      matched: true,
      command: cmd,
      toolName: "seo_audit_store",
      args: {},
    };
  }

  if (cmd === "/jobs") {
    return {
      matched: true,
      command: cmd,
      toolName: "automations_list_jobs",
      args: { limit: 10 },
    };
  }

  if (identity.roleMode === "FOUNDER_OWNER") {
    if (cmd === "/briefing") {
      return {
        matched: true,
        command: cmd,
        toolName: "founder_platform_digest",
        args: { hours: 24 },
      };
    }
    if (cmd === "/errors") {
      return {
        matched: true,
        command: cmd,
        toolName: "founder_list_errors",
        args: { limit: 15 },
      };
    }
    if (cmd === "/stores" || cmd === "/store-audit") {
      return {
        matched: true,
        command: cmd,
        toolName: argText ? "founder_inspect_store" : "founder_list_stores",
        args: argText ? { slug: argText } : { limit: 15 },
      };
    }
    if (cmd === "/global-cod") {
      return {
        matched: true,
        command: cmd,
        toolName: "founder_global_cod_sweep",
        args: { days: 14, minCancelledCount: 2 },
      };
    }
  }

  return null;
}

/**
 * Infers minimal initial JIT tool pack(s) from the active dashboard route & message
 * so we keep always-loaded tool definitions compact (<= 12 tools).
 */
export function inferInitialPacks(
  identity: AgentIdentity,
  currentRoute?: string | null,
  message?: string
): ToolPackId[] {
  const packs = new Set<ToolPackId>(["core"]);

  if (identity.roleMode === "PUBLIC_SHOPPER") {
    packs.add("shopper");
    return Array.from(packs);
  }

  const route = (currentRoute || "").toLowerCase();
  const text = (message || "").toLowerCase();

  if (route.includes("/products") || route.includes("/categories")) packs.add("catalog");
  else if (route.includes("/orders") || route.includes("/returns") || route.includes("/reviews"))
    packs.add("orders_cod");
  else if (route.includes("/discounts") || route.includes("/coupons")) packs.add("discounts");
  else if (route.includes("/analytics")) packs.add("analytics");
  else if (route.includes("/admin") && identity.roleMode === "FOUNDER_OWNER")
    packs.add("founder_ops");

  if (/\b(product|sku|stock|inventory|price|category)\b/.test(text)) packs.add("catalog");
  if (/\b(order|cod|fulfill|ship|refund|return|review|fraud)\b/.test(text)) packs.add("orders_cod");
  if (/\b(seo|meta|redirect|llms|sitemap|robots|json-ld)\b/.test(text)) packs.add("seo_geo");
  if (/\b(theme|html|hero|section|page|publish|preview)\b/.test(text)) packs.add("theme_engine");
  if (/\b(coupon|discount|promo)\b/.test(text)) packs.add("discounts");
  if (/\b(revenue|sales|analytics|kpi|customer|ltv)\b/.test(text)) packs.add("analytics");
  if (identity.roleMode === "FOUNDER_OWNER" && /\b(store|platform|error|global|founder|briefing)\b/.test(text)) {
    packs.add("founder_ops");
  }

  return Array.from(packs);
}

/**
 * 3-Tier Request & Model Router:
 * - Tier 0: Deterministic slash fast-path (0 LLM tokens)
 * - Tier 1: Fast BYOK model (simple lookups, greetings, single writes)
 * - Tier 2: Frontier BYOK model (multi-step planning, synthesis, theme/HTML, explicit override)
 */
export function routeAgentRequest(params: {
  message: string;
  identity: AgentIdentity;
  currentRoute?: string | null;
  forceTier?: ModelTier | null;
  hasAttachments?: boolean;
}): RouteDecision {
  const initialPacks = inferInitialPacks(
    params.identity,
    params.currentRoute,
    params.message
  );

  // Explicit Tier 0 deterministic command
  const tier0 = matchTier0FastPath(params.message, params.identity);
  if (tier0) {
    return {
      tier: "tier0",
      reason: `Matched deterministic slash command ${tier0.command}`,
      tier0Match: tier0,
      initialPacks,
    };
  }

  if (params.forceTier === "tier2") {
    return {
      tier: "tier2",
      reason: "User explicitly requested frontier model tier.",
      initialPacks,
    };
  }

  const msg = params.message.trim();
  const isComplex =
    params.hasAttachments ||
    msg.length > 260 ||
    TIER2_COMPLEXITY_PATTERNS.some((re) => re.test(msg));

  if (isComplex) {
    return {
      tier: "tier2",
      reason: "Complex multi-step synthesis, creative/theme generation, or attachment analysis.",
      initialPacks,
    };
  }

  return {
    tier: "tier1",
    reason: "Lightweight fast-model routing for low latency and minimal token usage.",
    initialPacks,
  };
}
