import { slugify } from "@/lib/slugify";
import {
  AgentCredentialVault,
  decryptSecret,
  encryptSecret,
  isEncryptedSecret,
  maskApiKey,
} from "@/lib/agent/security/vault";
import {
  BUILTIN_FREE_TIER_DAILY_LIMIT,
  DEFAULT_AXES_AGENT_SETTINGS,
  type AxesAgentAutomation,
  type AxesAgentConversation,
  type AxesAgentCustomization,
  type AxesAgentMessage,
  type AxesAgentNotification,
  type AxesAgentProviderId,
  type AxesAgentQueueItem,
  type AxesAgentRole,
  type AxesAgentSettings,
  type AxesCustomizationKind,
} from "./types";

const BUILTIN_CUSTOMIZATIONS: Array<{
  kind: AxesCustomizationKind;
  name: string;
  slug: string;
  description: string;
  content: string;
  configJson?: Record<string, unknown>;
}> = [
  {
    kind: "skill",
    name: "Hallmark Design Polish",
    slug: "hallmark",
    description:
      "Enforces crisp visual hierarchy, generous whitespace, editorial typography pairings, and balanced contrast across every storefront page and section.",
    content:
      "Apply hallmark editorial proportions, deliberate typographic scale (display serif or geometric sans + clean body), accessible contrast (>= 4.5:1), and cohesive spacing rhythm.",
  },
  {
    kind: "skill",
    name: "Unslop UI Auditor",
    slug: "unslop",
    description:
      "Eliminates generic AI boilerplate, repetitive gradients, meaningless badges, and cluttered cards in favor of sharp, production-grade commerce UX.",
    content:
      "Reject generic SaaS/AI clichés, fake filler stats, and overcrowded hero cards. Every element must serve clarity, trust, and conversion.",
  },
  {
    kind: "skill",
    name: "3D & Spatial Storefront Architect",
    slug: "3d-spatial-commerce",
    description:
      "Builds interactive WebGL / Three.js 3D product showcases, spatial lighting, orbit viewers, and hardware-accelerated micro-interactions isolated per store.",
    content:
      "When 3D or immersive storefront visuals are requested, inject isolated ESM/CDN Three.js or WebGL canvases with smooth pointer/orbit interaction, responsive fallback, and zero leakage across stores.",
  },
  {
    kind: "skill",
    name: "Conversion & Merchandising Strategist",
    slug: "conversion-merchandising",
    description:
      "Optimizes product pricing, BOGO offers, bundles, loyalty tiers, upsells, and checkout flow for maximum store AOV and retention.",
    content:
      "Connect storefront sections directly to live store catalog, discounts, loyalty perks, and checkout paths.",
  },
  {
    kind: "skill",
    name: "Store Security & RBAC Guard",
    slug: "security-rbac-guard",
    description:
      "Validates permissions, tenant store_id scoping, sanitized HTML/CSS/scripts, and safe confirmation gates on destructive actions.",
    content:
      "Never cross store boundaries, never expose raw secrets, and verify high-risk mutations according to the active execution mode.",
  },
];

function isMissingTableError(error: any): boolean {
  if (!error) return false;
  const msg = String(error?.message || error?.details || "").toLowerCase();
  const code = String(error?.code || "");
  // If the error mentions missing columns, the table itself DOES exist
  if (msg.includes("column") && msg.includes("schema cache")) {
    return false;
  }
  return (
    error?.code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("could not find the table") ||
    (msg.includes("relation") && msg.includes("does not exist")) ||
    (msg.includes("table") && msg.includes("does not exist"))
  );
}

function maskKey(key?: string): string | undefined {
  if (!key || key.length < 8) return undefined;
  return `${key.slice(0, 4)}••••••••${key.slice(-4)}`;
}

export async function readThemeConfig(client: any, storeId: string): Promise<Record<string, any>> {
  const { data } = await client
    .from("stores")
    .select("theme_config")
    .eq("id", storeId)
    .maybeSingle();

  const raw = data?.theme_config;
  return typeof raw === "object" && raw !== null && !Array.isArray(raw) ? { ...raw } : {};
}

async function writeThemeConfig(
  client: any,
  storeId: string,
  updater: (tc: Record<string, any>) => Record<string, any>
): Promise<void> {
  const current = await readThemeConfig(client, storeId);
  const next = updater(current);
  const { error } = await client
    .from("stores")
    .update({ theme_config: next, updated_at: new Date().toISOString() })
    .eq("id", storeId);

  if (error) {
    throw new Error(error.message || "Failed to update store configuration.");
  }
}

/**
 * Resolve sanitized settings for UI consumption (never returns raw API keys).
 */
export async function getAxesAgentSettings(
  client: any,
  storeId: string
): Promise<AxesAgentSettings> {
  const tc = await readThemeConfig(client, storeId);
  const stored =
    tc.axes_agent_config ||
    tc.zed_config ||
    tc.metafields_config?.axes_agent_config ||
    tc.metafields_config?.zed_config ||
    {};

  const providerId: AxesAgentProviderId =
    stored.providerId && stored.providerId !== "local"
      ? stored.providerId
      : DEFAULT_AXES_AGENT_SETTINGS.providerId;

  const vault = new AgentCredentialVault(client);
  const vaultSummaries = await vault.listSummaries(storeId).catch(() => []);
  const vaultMatch = vaultSummaries.find((s) => s.providerId === providerId);

  let legacyHint: string | undefined;
  let hasLegacyKey = false;
  const legacyRaw =
    typeof stored.providerKeys?.[providerId] === "string"
      ? stored.providerKeys[providerId]
      : typeof stored.apiKey === "string"
        ? stored.apiKey
        : "";

  if (legacyRaw.trim()) {
    try {
      const plain = decryptSecret(legacyRaw.trim());
      if (plain) {
        hasLegacyKey = true;
        legacyHint = maskApiKey(plain);
      }
    } catch {
      hasLegacyKey = false;
    }
  }

  const hasKeyConfigured = Boolean(vaultMatch?.hasKeyConfigured || hasLegacyKey);
  const maskedKey = vaultMatch?.keyHint || legacyHint;
  const modelId = typeof stored.modelId === "string" ? stored.modelId.trim() : "";

  return {
    keySource: hasKeyConfigured ? "byok" : stored.keySource === "platform" ? "platform" : "byok",
    providerId,
    hasKeyConfigured,
    maskedKey,
    customBaseUrl: vaultMatch?.customBaseUrl || stored.customBaseUrl || "",
    modelId,
    availableModels: Array.isArray(stored.availableModels) ? stored.availableModels : [],
    reasoningLevel: stored.reasoningLevel || DEFAULT_AXES_AGENT_SETTINGS.reasoningLevel,
    defaultMode: stored.defaultMode || DEFAULT_AXES_AGENT_SETTINGS.defaultMode,
    requireHighRiskConfirmation:
      stored.requireHighRiskConfirmation ?? DEFAULT_AXES_AGENT_SETTINGS.requireHighRiskConfirmation,
    voiceEnabled: stored.voiceEnabled ?? DEFAULT_AXES_AGENT_SETTINGS.voiceEnabled,
    liveVoiceName: stored.liveVoiceName || DEFAULT_AXES_AGENT_SETTINGS.liveVoiceName,
    notificationDisplay:
      stored.notificationDisplay || DEFAULT_AXES_AGENT_SETTINGS.notificationDisplay,
    notificationSoundEnabled:
      stored.notificationSoundEnabled ?? DEFAULT_AXES_AGENT_SETTINGS.notificationSoundEnabled,
    chatHistoryPermanent:
      stored.chatHistoryPermanent ?? DEFAULT_AXES_AGENT_SETTINGS.chatHistoryPermanent,
    customSystemInstructions: stored.customSystemInstructions || "",
    updatedAt: stored.updatedAt || stored.updated_at,
  };
}

/**
 * Server-only raw key resolution (encrypted Vault first, encrypted theme_config fallback, optional platform env).
 * Never silently downgrades providerId to "local" when an external provider is selected.
 */
export async function resolveAxesAgentRuntimeCredentials(
  client: any,
  storeId: string,
  overrideProvider?: AxesAgentProviderId,
  overrideApiKey?: string
): Promise<{
  providerId: AxesAgentProviderId;
  apiKey: string;
  modelId: string;
  customBaseUrl?: string;
  keySource: "byok" | "platform" | "local";
  settings: AxesAgentSettings;
}> {
  const tc = await readThemeConfig(client, storeId);
  const stored = tc.axes_agent_config || tc.zed_config || {};
  const settings = await getAxesAgentSettings(client, storeId);

  const providerId: AxesAgentProviderId =
    overrideProvider && overrideProvider !== "local"
      ? overrideProvider
      : settings.providerId !== "local"
        ? settings.providerId
        : "gemini";

  const vault = new AgentCredentialVault(client);
  const vaultSecret = await vault.resolveSecret(storeId, providerId).catch(() => null);

  let apiKey = (overrideApiKey || "").trim();
  let customBaseUrl = vaultSecret?.customBaseUrl || settings.customBaseUrl;

  if (!apiKey && vaultSecret?.apiKey) {
    apiKey = vaultSecret.apiKey;
  }

  if (!apiKey) {
    const savedByokMap =
      typeof stored.providerKeys === "object" && stored.providerKeys !== null
        ? (stored.providerKeys as Record<string, string>)
        : {};
    const candidate = savedByokMap[providerId]
      ? String(savedByokMap[providerId]).trim()
      : stored.apiKey && (!stored.providerId || stored.providerId === providerId)
        ? String(stored.apiKey).trim()
        : "";
    if (candidate) {
      try {
        apiKey = decryptSecret(candidate);
      } catch {
        apiKey = "";
      }
    }
  }

  if (apiKey) {
    return {
      providerId,
      apiKey,
      modelId: settings.modelId,
      customBaseUrl,
      keySource: "byok",
      settings,
    };
  }

  // 1. Built-in LiteLLM Free Proxy Hook (used when LITELLM_PROXY_URL is explicitly configured):
  const liteLlmUrl = (process.env.LITELLM_PROXY_URL || "").trim().replace(/\/+$/, "");
  if (!apiKey && liteLlmUrl) {
    return {
      providerId: "litellm",
      apiKey: process.env.LITELLM_MASTER_KEY || "sk-litellm-free-tier",
      modelId: "groq/gpt-oss-120b",
      customBaseUrl: `${liteLlmUrl}/v1`,
      keySource: "platform",
      settings: {
        ...settings,
        providerId: "litellm",
        modelId: "groq/gpt-oss-120b",
      },
    };
  }

  // 2. Platform-key backend hook (when enabled and platform keys are configured)
  const allowPlatformFallback = process.env.AXES_AGENT_ENABLE_PLATFORM_KEY === "true";
  const platformGeminiKey =
    process.env.AXES_PLATFORM_GEMINI_API_KEY || process.env.GEMINI_API_KEY || "";
  if (allowPlatformFallback && platformGeminiKey && (providerId === "gemini" || !process.env.GROQ_API_KEY)) {
    return {
      providerId: "gemini",
      apiKey: platformGeminiKey,
      modelId: providerId === "gemini" ? settings.modelId : "gemini-2.5-flash",
      customBaseUrl,
      keySource: "platform",
      settings,
    };
  }

  const platformGroqKey = process.env.GROQ_API_KEY || "";
  if (allowPlatformFallback && platformGroqKey) {
    return {
      providerId: "groq",
      apiKey: platformGroqKey,
      modelId: providerId === "groq" ? settings.modelId : "openai/gpt-oss-120b",
      customBaseUrl,
      keySource: "platform",
      settings,
    };
  }

  return {
    providerId,
    apiKey: "",
    modelId: settings.modelId,
    customBaseUrl,
    keySource: "byok",
    settings,
  };
}

export async function saveAxesAgentSettings(
  client: any,
  storeId: string,
  patch: Partial<AxesAgentSettings> & { apiKey?: string; clearApiKey?: boolean; userId?: string }
): Promise<AxesAgentSettings> {
  const currentTc = await readThemeConfig(client, storeId);
  const existing = currentTc.axes_agent_config || currentTc.zed_config || {};
  const providerId =
    (patch.providerId && patch.providerId !== "local"
      ? patch.providerId
      : existing.providerId && existing.providerId !== "local"
        ? existing.providerId
        : "gemini") as AxesAgentProviderId;

  const vault = new AgentCredentialVault(client);
  if (patch.clearApiKey) {
    await vault.revokeCredential(storeId, providerId).catch(() => {});
  } else if (patch.apiKey && patch.apiKey.trim()) {
    await vault
      .saveCredential({
        storeId,
        userId: patch.userId || existing.updatedBy || storeId,
        providerId,
        apiKey: patch.apiKey.trim(),
        customBaseUrl: patch.customBaseUrl ?? existing.customBaseUrl,
      })
      .catch(() => {});
  }

  await writeThemeConfig(client, storeId, (tc) => {
    const curr = tc.axes_agent_config || tc.zed_config || {};
    const encryptedMap: Record<string, string> = {};

    // Migrate or preserve encrypted entries ONLY (never persist plaintext keys in theme_config)
    const rawMap =
      typeof curr.providerKeys === "object" && curr.providerKeys ? curr.providerKeys : {};
    for (const [k, v] of Object.entries(rawMap)) {
      if (typeof v === "string" && v.trim()) {
        encryptedMap[k] = isEncryptedSecret(v.trim()) ? v.trim() : encryptSecret(v.trim());
      }
    }

    if (patch.clearApiKey) {
      delete encryptedMap[providerId];
    } else if (patch.apiKey && patch.apiKey.trim()) {
      encryptedMap[providerId] = encryptSecret(patch.apiKey.trim());
    }

    const activeHint = encryptedMap[providerId]
      ? maskApiKey(decryptSecret(encryptedMap[providerId]))
      : undefined;

    const updated = {
      keySource: patch.keySource || (encryptedMap[providerId] ? "byok" : curr.keySource || "byok"),
      providerId,
      // Explicitly scrub legacy plaintext apiKey field
      apiKey: "",
      maskedKey: activeHint || null,
      providerKeys: encryptedMap,
      customBaseUrl:
        patch.customBaseUrl !== undefined ? patch.customBaseUrl.trim() : curr.customBaseUrl || "",
      modelId: patch.modelId !== undefined ? patch.modelId : curr.modelId || "",
      availableModels:
        patch.availableModels !== undefined
          ? patch.availableModels
          : Array.isArray(curr.availableModels)
            ? curr.availableModels
            : [],
      reasoningLevel:
        patch.reasoningLevel || curr.reasoningLevel || DEFAULT_AXES_AGENT_SETTINGS.reasoningLevel,
      defaultMode: patch.defaultMode || curr.defaultMode || DEFAULT_AXES_AGENT_SETTINGS.defaultMode,
      requireHighRiskConfirmation:
        patch.requireHighRiskConfirmation ?? curr.requireHighRiskConfirmation ?? true,
      voiceEnabled: patch.voiceEnabled ?? curr.voiceEnabled ?? true,
      liveVoiceName:
        patch.liveVoiceName || curr.liveVoiceName || DEFAULT_AXES_AGENT_SETTINGS.liveVoiceName,
      notificationDisplay:
        patch.notificationDisplay ||
        curr.notificationDisplay ||
        DEFAULT_AXES_AGENT_SETTINGS.notificationDisplay,
      notificationSoundEnabled:
        patch.notificationSoundEnabled ?? curr.notificationSoundEnabled ?? true,
      chatHistoryPermanent: patch.chatHistoryPermanent ?? curr.chatHistoryPermanent ?? true,
      customSystemInstructions:
        patch.customSystemInstructions !== undefined
          ? patch.customSystemInstructions
          : curr.customSystemInstructions || "",
      updatedAt: new Date().toISOString(),
    };

    const nextTc: Record<string, any> = {
      ...tc,
      axes_agent_config: updated,
    };
    // Remove legacy zed_config plaintext key blob if present
    if (nextTc.zed_config && typeof nextTc.zed_config === "object") {
      nextTc.zed_config = {
        ...nextTc.zed_config,
        apiKey: "",
        providerId,
        modelId: updated.modelId,
        requireHighRiskConfirmation: updated.requireHighRiskConfirmation,
        voiceEnabled: updated.voiceEnabled,
        updated_at: updated.updatedAt,
      };
    }
    return nextTc;
  });

  return getAxesAgentSettings(client, storeId);
}

// ============================================================================
// BUILT-IN FREE TIER USAGE ENFORCEMENT (Zero-Cent Limit Engine)
// ============================================================================

export async function checkAndIncrementDailyUsage(
  client: any,
  storeId: string,
  keySource: "byok" | "platform" | "local"
): Promise<{ allowed: boolean; usedToday: number; dailyLimit: number; reason?: string }> {
  // If user brings their own API key (BYOK), no platform free-tier limit is imposed
  if (keySource === "byok") {
    return { allowed: true, usedToday: 0, dailyLimit: Infinity };
  }

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  // Count agent runs today for this store
  const { count, error } = await client
    .from("agent_runs")
    .select("id", { count: "exact", head: true })
    .eq("store_id", storeId)
    .gte("created_at", startOfDay.toISOString());

  const usedToday = count || 0;
  const limit = BUILTIN_FREE_TIER_DAILY_LIMIT;

  if (usedToday >= limit) {
    return {
      allowed: false,
      usedToday,
      dailyLimit: limit,
      reason: `Built-in Free AI daily limit reached (${usedToday}/${limit} actions today). Please provide your own free Gemini/Groq API key in Agent Settings (BYOK) for unlimited requests with zero platform fees.`,
    };
  }

  return { allowed: true, usedToday, dailyLimit: limit };
}

// ============================================================================
// CONVERSATIONS & PERMANENT CHAT HISTORY (with theme_config fallback)
// ============================================================================

export async function listAxesConversations(
  client: any,
  storeId: string
): Promise<AxesAgentConversation[]> {
  let { data, error } = await client
    .from("axes_agent_conversations")
    .select("*")
    .eq("store_id", storeId)
    .eq("is_archived", false)
    .order("updated_at", { ascending: false })
    .limit(60);

  // If is_archived column is missing on a legacy schema, retry query without is_archived filter
  if (error && (String(error.message || "").includes("is_archived") || String(error.message || "").includes("schema cache"))) {
    const legacyRes = await client
      .from("axes_agent_conversations")
      .select("*")
      .eq("store_id", storeId)
      .order("updated_at", { ascending: false })
      .limit(60);
    if (!legacyRes.error && legacyRes.data) {
      data = legacyRes.data;
      error = null;
    }
  }

  if (!error && data) {
    return data.map((row: any) => ({
      id: row.id,
      storeId: row.store_id,
      title: row.title,
      mode: row.mode || "auto",
      modelId: row.model_id || row.model || "gemini-3.8-flash",
      reasoningLevel: row.reasoning_level || "medium",
      contextScope: row.context_scope || "store",
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  if (error && !isMissingTableError(error)) {
    throw new Error(error.message);
  }

  const tc = await readThemeConfig(client, storeId);
  const fallback: AxesAgentConversation[] = Array.isArray(tc.axes_agent_conversations_fallback)
    ? tc.axes_agent_conversations_fallback
    : [];
  return [...fallback].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function getAxesConversationWithMessages(
  client: any,
  storeId: string,
  conversationId: string
): Promise<AxesAgentConversation | null> {
  const { data: conv, error } = await client
    .from("axes_agent_conversations")
    .select("*")
    .eq("id", conversationId)
    .eq("store_id", storeId)
    .maybeSingle();

  if (!error) {
    if (!conv) return null;
    let msgsData: any[] = [];
    const { data: msgs, error: msgsError } = await client
      .from("axes_agent_messages")
      .select("*")
      .eq("conversation_id", conversationId)
      .eq("store_id", storeId)
      .order("created_at", { ascending: true });

    if (!msgsError && msgs) {
      msgsData = msgs;
    } else if (
      msgsError &&
      (String(msgsError.message || "").includes("store_id") ||
        String(msgsError.message || "").includes("schema cache"))
    ) {
      // Legacy messages schema without store_id column
      const { data: legacyMsgs } = await client
        .from("axes_agent_messages")
        .select("*")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true });
      msgsData = legacyMsgs || [];
    }

    return {
      id: conv.id,
      storeId: conv.store_id,
      title: conv.title,
      mode: conv.mode || "auto",
      modelId: conv.model_id || conv.model || "gemini-3.8-flash",
      reasoningLevel: conv.reasoning_level || "medium",
      contextScope: conv.context_scope || "store",
      createdAt: conv.created_at,
      updatedAt: conv.updated_at,
      messages: msgsData.map((m: any) => ({
        id: m.id,
        conversationId: m.conversation_id,
        role: m.role || m.sender || "user",
        content: m.content || "",
        attachments: m.attachments || [],
        steps:
          m.steps ||
          (m.thought_process
            ? [{ id: "tp", label: "Thinking", detail: m.thought_process, status: "done" }]
            : []),
        toolCalls: m.tool_calls || m.actions_taken || [],
        pendingApproval: m.pending_approval || null,
        status: m.status || "done",
        createdAt: m.created_at,
      })),
    };
  }

  if (!isMissingTableError(error)) {
    throw new Error(error.message);
  }

  const tc = await readThemeConfig(client, storeId);
  const fallback: AxesAgentConversation[] = Array.isArray(tc.axes_agent_conversations_fallback)
    ? tc.axes_agent_conversations_fallback
    : [];
  return fallback.find((c) => c.id === conversationId) || null;
}

export async function createAxesConversation(
  client: any,
  storeId: string,
  userId: string,
  input: {
    title?: string;
    mode?: AxesAgentSettings["defaultMode"];
    modelId?: string;
    reasoningLevel?: AxesAgentSettings["reasoningLevel"];
    contextScope?: "store" | "builder";
    agentRole?: AxesAgentRole;
  }
): Promise<AxesAgentConversation> {
  const role: AxesAgentRole = input.agentRole || (input.contextScope === "builder" ? "builder" : "dashboard");
  const now = new Date().toISOString();
  const payload = {
    store_id: storeId,
    user_id: userId,
    title: (input.title || "New conversation").slice(0, 120),
    mode: input.mode || "auto",
    model_id: input.modelId || "gemini-3.8-flash",
    reasoning_level: input.reasoningLevel || "medium",
    context_scope: input.contextScope || (role === "builder" ? "builder" : "store"),
    created_at: now,
    updated_at: now,
  };

  let { data, error } = await client
    .from("axes_agent_conversations")
    .insert(payload)
    .select("*")
    .single();

  // If table exists but has legacy schema (e.g. 'model' instead of 'model_id', missing 'mode', etc.)
  if (
    error &&
    (String(error.message || "").includes("column") ||
      String(error.message || "").includes("schema cache"))
  ) {
    const legacyPayload = {
      store_id: storeId,
      user_id: userId,
      title: (input.title || "New conversation").slice(0, 120),
      model: input.modelId || "gemini-3.8-flash",
      created_at: now,
      updated_at: now,
    };
    const legacyRes = await client
      .from("axes_agent_conversations")
      .insert(legacyPayload)
      .select("*")
      .single();

    if (!legacyRes.error && legacyRes.data) {
      data = legacyRes.data;
      error = null;
    }
  }

  if (!error && data) {
    return {
      id: data.id,
      storeId: data.store_id,
      title: data.title,
      mode: data.mode || input.mode || "auto",
      modelId: data.model_id || data.model || input.modelId || "gemini-3.8-flash",
      reasoningLevel: data.reasoning_level || input.reasoningLevel || "medium",
      contextScope: data.context_scope || input.contextScope || (role === "builder" ? "builder" : "store"),
      agentRole: role,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
      messages: [],
    };
  }

  if (error && !isMissingTableError(error)) {
    throw new Error(error.message);
  }

  const conv: AxesAgentConversation = {
    id: crypto.randomUUID(),
    storeId,
    title: payload.title,
    mode: payload.mode,
    modelId: payload.model_id,
    reasoningLevel: payload.reasoning_level,
    contextScope: payload.context_scope,
    agentRole: role,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };

  await writeThemeConfig(client, storeId, (tc) => {
    const existing: AxesAgentConversation[] = Array.isArray(tc.axes_agent_conversations_fallback)
      ? tc.axes_agent_conversations_fallback
      : [];
    return {
      ...tc,
      axes_agent_conversations_fallback: [conv, ...existing].slice(0, 60),
    };
  });

  return conv;
}

export async function appendAxesMessage(
  client: any,
  storeId: string,
  conversationId: string,
  message: Omit<AxesAgentMessage, "id" | "conversationId" | "createdAt"> & {
    updateTitleIfDefault?: string;
  }
): Promise<AxesAgentMessage> {
  const now = new Date().toISOString();

  let { data, error } = await client
    .from("axes_agent_messages")
    .insert({
      conversation_id: conversationId,
      store_id: storeId,
      role: message.role,
      content: message.content,
      attachments: message.attachments || [],
      steps: message.steps || [],
      tool_calls: message.toolCalls || [],
      pending_approval: message.pendingApproval || null,
      status: message.status || "done",
      created_at: now,
    })
    .select("*")
    .single();

  // If table exists with legacy schema (missing store_id / role, has sender / thought_process / actions_taken)
  if (
    error &&
    (String(error.message || "").includes("column") ||
      String(error.message || "").includes("schema cache"))
  ) {
    const legacyPayload = {
      conversation_id: conversationId,
      sender: message.role || "user",
      content: message.content || "",
      thought_process: (message.steps || [])
        .map((s: any) => s.detail || s.label || "")
        .filter(Boolean)
        .join("\n"),
      actions_taken: message.toolCalls || [],
      created_at: now,
    };
    const legacyRes = await client
      .from("axes_agent_messages")
      .insert(legacyPayload)
      .select("*")
      .single();

    if (!legacyRes.error && legacyRes.data) {
      data = legacyRes.data;
      error = null;
    }
  }

  if (!error && data) {
    const convPatch: Record<string, any> = { updated_at: now };
    if (message.updateTitleIfDefault) {
      await client
        .from("axes_agent_conversations")
        .update({ title: message.updateTitleIfDefault.slice(0, 80), updated_at: now })
        .eq("id", conversationId)
        .eq("store_id", storeId)
        .eq("title", "New conversation");
    } else {
      await client
        .from("axes_agent_conversations")
        .update(convPatch)
        .eq("id", conversationId)
        .eq("store_id", storeId);
    }

    return {
      id: data.id,
      conversationId: data.conversation_id,
      role: data.role || data.sender || message.role,
      content: data.content,
      attachments: data.attachments || message.attachments || [],
      steps: data.steps || message.steps || [],
      toolCalls: data.tool_calls || data.actions_taken || message.toolCalls || [],
      pendingApproval: data.pending_approval || message.pendingApproval || null,
      status: data.status || message.status || "done",
      createdAt: data.created_at,
    };
  }

  if (error && !isMissingTableError(error)) {
    throw new Error(error.message);
  }

  const created: AxesAgentMessage = {
    id: crypto.randomUUID(),
    conversationId,
    role: message.role,
    content: message.content,
    attachments: message.attachments || [],
    steps: message.steps || [],
    toolCalls: message.toolCalls || [],
    pendingApproval: message.pendingApproval || null,
    status: message.status || "done",
    createdAt: now,
  };

  await writeThemeConfig(client, storeId, (tc) => {
    const existing: AxesAgentConversation[] = Array.isArray(tc.axes_agent_conversations_fallback)
      ? tc.axes_agent_conversations_fallback
      : [];
    const next = existing.map((c) => {
      if (c.id !== conversationId) return c;
      const nextTitle =
        message.updateTitleIfDefault && c.title === "New conversation"
          ? message.updateTitleIfDefault.slice(0, 80)
          : c.title;
      return {
        ...c,
        title: nextTitle,
        updatedAt: now,
        messages: [...(c.messages || []), created].slice(-100),
      };
    });
    return { ...tc, axes_agent_conversations_fallback: next };
  });

  return created;
}

export async function deleteAxesConversation(
  client: any,
  storeId: string,
  conversationId: string
): Promise<void> {
  const { error } = await client
    .from("axes_agent_conversations")
    .delete()
    .eq("id", conversationId)
    .eq("store_id", storeId);

  if (error && !isMissingTableError(error)) {
    throw new Error(error.message);
  }

  if (error && isMissingTableError(error)) {
    await writeThemeConfig(client, storeId, (tc) => {
      const existing: AxesAgentConversation[] = Array.isArray(tc.axes_agent_conversations_fallback)
        ? tc.axes_agent_conversations_fallback
        : [];
      return {
        ...tc,
        axes_agent_conversations_fallback: existing.filter((c) => c.id !== conversationId),
      };
    });
  }
}

export async function clearAllAxesConversations(client: any, storeId: string): Promise<void> {
  const { error } = await client
    .from("axes_agent_conversations")
    .delete()
    .eq("store_id", storeId);

  if (error && !isMissingTableError(error)) {
    throw new Error(error.message);
  }

  await writeThemeConfig(client, storeId, (tc) => ({
    ...tc,
    axes_agent_conversations_fallback: [],
  }));
}

// ============================================================================
// CUSTOMIZATIONS: SKILLS, MCP SERVERS & CUSTOM RULES (Strictly isolated per store)
// ============================================================================

export async function listAxesCustomizations(
  client: any,
  storeId: string
): Promise<AxesAgentCustomization[]> {
  const { data, error } = await client
    .from("axes_agent_customizations")
    .select("*")
    .eq("store_id", storeId)
    .order("is_builtin", { ascending: false })
    .order("created_at", { ascending: true });

  if (!error) {
    if (!data || data.length === 0) {
      // Seed built-in store skills on first visit
      const seededRows = BUILTIN_CUSTOMIZATIONS.map((b) => ({
        store_id: storeId,
        kind: b.kind,
        name: b.name,
        slug: b.slug,
        description: b.description,
        content: b.content,
        config_json: b.configJson || {},
        is_enabled: true,
        is_builtin: true,
      }));
      const { data: inserted } = await client
        .from("axes_agent_customizations")
        .upsert(seededRows, { onConflict: "store_id,kind,slug" })
        .select("*");

      return (inserted || []).map(mapCustomizationRow);
    }
    return data.map(mapCustomizationRow);
  }

  if (!isMissingTableError(error)) {
    throw new Error(error.message);
  }

  const tc = await readThemeConfig(client, storeId);
  const existing: AxesAgentCustomization[] = Array.isArray(tc.axes_agent_customizations_fallback)
    ? tc.axes_agent_customizations_fallback
    : [];

  if (existing.length === 0) {
    const now = new Date().toISOString();
    const seeded: AxesAgentCustomization[] = BUILTIN_CUSTOMIZATIONS.map((b) => ({
      id: `builtin_${b.kind}_${b.slug}`,
      storeId,
      kind: b.kind,
      name: b.name,
      slug: b.slug,
      description: b.description,
      content: b.content,
      configJson: b.configJson || {},
      isEnabled: true,
      isBuiltin: true,
      createdAt: now,
      updatedAt: now,
    }));
    await writeThemeConfig(client, storeId, (curr) => ({
      ...curr,
      axes_agent_customizations_fallback: seeded,
    }));
    return seeded;
  }

  return existing;
}

function mapCustomizationRow(row: any): AxesAgentCustomization {
  return {
    id: row.id,
    storeId: row.store_id,
    kind: row.kind,
    name: row.name,
    slug: row.slug,
    description: row.description || "",
    content: row.content || "",
    configJson: row.config_json || {},
    isEnabled: Boolean(row.is_enabled),
    isBuiltin: Boolean(row.is_builtin),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function upsertAxesCustomization(
  client: any,
  storeId: string,
  input: {
    id?: string;
    kind: AxesCustomizationKind;
    name: string;
    description?: string;
    content?: string;
    configJson?: Record<string, unknown>;
    isEnabled?: boolean;
  }
): Promise<AxesAgentCustomization> {
  const now = new Date().toISOString();
  const slug = slugify(input.name) || `${input.kind}-${Date.now().toString(36)}`;

  const { data, error } = await client
    .from("axes_agent_customizations")
    .upsert(
      {
        ...(input.id ? { id: input.id } : {}),
        store_id: storeId,
        kind: input.kind,
        name: input.name.trim(),
        slug,
        description: (input.description || "").trim(),
        content: input.content || "",
        config_json: input.configJson || {},
        is_enabled: input.isEnabled ?? true,
        updated_at: now,
      },
      { onConflict: "store_id,kind,slug" }
    )
    .select("*")
    .single();

  if (!error && data) {
    return mapCustomizationRow(data);
  }

  if (error && !isMissingTableError(error)) {
    throw new Error(error.message);
  }

  const item: AxesAgentCustomization = {
    id: input.id || crypto.randomUUID(),
    storeId,
    kind: input.kind,
    name: input.name.trim(),
    slug,
    description: (input.description || "").trim(),
    content: input.content || "",
    configJson: input.configJson || {},
    isEnabled: input.isEnabled ?? true,
    isBuiltin: false,
    createdAt: now,
    updatedAt: now,
  };

  await writeThemeConfig(client, storeId, (tc) => {
    const list: AxesAgentCustomization[] = Array.isArray(tc.axes_agent_customizations_fallback)
      ? tc.axes_agent_customizations_fallback
      : [];
    const idx = list.findIndex(
      (c) => c.id === item.id || (c.kind === item.kind && c.slug === item.slug)
    );
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...item, id: list[idx].id };
    } else {
      list.push(item);
    }
    return { ...tc, axes_agent_customizations_fallback: list };
  });

  return item;
}

export async function toggleAxesCustomization(
  client: any,
  storeId: string,
  id: string,
  isEnabled: boolean
): Promise<void> {
  const { error } = await client
    .from("axes_agent_customizations")
    .update({ is_enabled: isEnabled, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("store_id", storeId);

  if (!error) return;
  if (!isMissingTableError(error)) throw new Error(error.message);

  await writeThemeConfig(client, storeId, (tc) => {
    const list: AxesAgentCustomization[] = Array.isArray(tc.axes_agent_customizations_fallback)
      ? tc.axes_agent_customizations_fallback
      : [];
    return {
      ...tc,
      axes_agent_customizations_fallback: list.map((c) =>
        c.id === id ? { ...c, isEnabled, updatedAt: new Date().toISOString() } : c
      ),
    };
  });
}

export async function deleteAxesCustomization(
  client: any,
  storeId: string,
  id: string
): Promise<void> {
  const { error } = await client
    .from("axes_agent_customizations")
    .delete()
    .eq("id", id)
    .eq("store_id", storeId)
    .eq("is_builtin", false);

  if (!error) return;
  if (!isMissingTableError(error)) throw new Error(error.message);

  await writeThemeConfig(client, storeId, (tc) => {
    const list: AxesAgentCustomization[] = Array.isArray(tc.axes_agent_customizations_fallback)
      ? tc.axes_agent_customizations_fallback
      : [];
    return {
      ...tc,
      axes_agent_customizations_fallback: list.filter((c) => c.id !== id || c.isBuiltin),
    };
  });
}

// ============================================================================
// AUTOMATIONS
// ============================================================================

export async function listAxesAutomations(
  client: any,
  storeId: string
): Promise<AxesAgentAutomation[]> {
  const { data, error } = await client
    .from("axes_agent_automations")
    .select("*")
    .eq("store_id", storeId)
    .order("created_at", { ascending: false });

  if (!error) {
    return (data || []).map(mapAutomationRow);
  }
  if (!isMissingTableError(error)) throw new Error(error.message);

  const tc = await readThemeConfig(client, storeId);
  return Array.isArray(tc.axes_agent_automations_fallback)
    ? tc.axes_agent_automations_fallback
    : [];
}

function mapAutomationRow(row: any): AxesAgentAutomation {
  return {
    id: row.id,
    storeId: row.store_id,
    name: row.name,
    prompt: row.prompt,
    triggerType: row.trigger_type,
    scheduleCron: row.schedule_cron,
    eventName: row.event_name,
    mode: row.mode || "turbo",
    isEnabled: Boolean(row.is_enabled),
    lastRunAt: row.last_run_at,
    lastStatus: row.last_status,
    lastSummary: row.last_summary,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function createAxesAutomation(
  client: any,
  storeId: string,
  input: {
    name: string;
    prompt: string;
    triggerType: "manual" | "schedule" | "event";
    scheduleCron?: string;
    eventName?: string;
    mode?: "turbo" | "auto" | "default";
  }
): Promise<AxesAgentAutomation> {
  const now = new Date().toISOString();
  const { data, error } = await client
    .from("axes_agent_automations")
    .insert({
      store_id: storeId,
      name: input.name.trim(),
      prompt: input.prompt.trim(),
      trigger_type: input.triggerType,
      schedule_cron: input.scheduleCron || null,
      event_name: input.eventName || null,
      mode: input.mode || "turbo",
      is_enabled: true,
      created_at: now,
      updated_at: now,
    })
    .select("*")
    .single();

  if (!error && data) return mapAutomationRow(data);
  if (error && !isMissingTableError(error)) throw new Error(error.message);

  const created: AxesAgentAutomation = {
    id: crypto.randomUUID(),
    storeId,
    name: input.name.trim(),
    prompt: input.prompt.trim(),
    triggerType: input.triggerType,
    scheduleCron: input.scheduleCron || null,
    eventName: input.eventName || null,
    mode: input.mode || "turbo",
    isEnabled: true,
    createdAt: now,
    updatedAt: now,
  };

  await writeThemeConfig(client, storeId, (tc) => {
    const list: AxesAgentAutomation[] = Array.isArray(tc.axes_agent_automations_fallback)
      ? tc.axes_agent_automations_fallback
      : [];
    return { ...tc, axes_agent_automations_fallback: [created, ...list] };
  });
  return created;
}

export async function updateAxesAutomation(
  client: any,
  storeId: string,
  id: string,
  patch: Partial<Pick<AxesAgentAutomation, "isEnabled" | "lastRunAt" | "lastStatus" | "lastSummary">>
): Promise<void> {
  const dbPatch: Record<string, any> = { updated_at: new Date().toISOString() };
  if (patch.isEnabled !== undefined) dbPatch.is_enabled = patch.isEnabled;
  if (patch.lastRunAt !== undefined) dbPatch.last_run_at = patch.lastRunAt;
  if (patch.lastStatus !== undefined) dbPatch.last_status = patch.lastStatus;
  if (patch.lastSummary !== undefined) dbPatch.last_summary = patch.lastSummary;

  const { error } = await client
    .from("axes_agent_automations")
    .update(dbPatch)
    .eq("id", id)
    .eq("store_id", storeId);

  if (!error) return;
  if (!isMissingTableError(error)) throw new Error(error.message);

  await writeThemeConfig(client, storeId, (tc) => {
    const list: AxesAgentAutomation[] = Array.isArray(tc.axes_agent_automations_fallback)
      ? tc.axes_agent_automations_fallback
      : [];
    return {
      ...tc,
      axes_agent_automations_fallback: list.map((a) =>
        a.id === id ? { ...a, ...patch, updatedAt: new Date().toISOString() } : a
      ),
    };
  });
}

export async function deleteAxesAutomation(
  client: any,
  storeId: string,
  id: string
): Promise<void> {
  const { error } = await client
    .from("axes_agent_automations")
    .delete()
    .eq("id", id)
    .eq("store_id", storeId);

  if (!error) return;
  if (!isMissingTableError(error)) throw new Error(error.message);

  await writeThemeConfig(client, storeId, (tc) => {
    const list: AxesAgentAutomation[] = Array.isArray(tc.axes_agent_automations_fallback)
      ? tc.axes_agent_automations_fallback
      : [];
    return {
      ...tc,
      axes_agent_automations_fallback: list.filter((a) => a.id !== id),
    };
  });
}

// ============================================================================
// AGENT NOTIFICATIONS
// ============================================================================

export async function listAxesNotifications(
  client: any,
  storeId: string
): Promise<AxesAgentNotification[]> {
  const { data, error } = await client
    .from("axes_agent_notifications")
    .select("*")
    .eq("store_id", storeId)
    .order("created_at", { ascending: false })
    .limit(30);

  if (!error) {
    return (data || []).map((n: any) => ({
      id: n.id,
      storeId: n.store_id,
      conversationId: n.conversation_id,
      title: n.title,
      message: n.message,
      status: n.status,
      actionLink: n.action_link,
      isRead: Boolean(n.is_read),
      createdAt: n.created_at,
    }));
  }
  if (!isMissingTableError(error)) throw new Error(error.message);

  const tc = await readThemeConfig(client, storeId);
  return Array.isArray(tc.axes_agent_notifications_fallback)
    ? tc.axes_agent_notifications_fallback
    : [];
}

export async function pushAxesNotification(
  client: any,
  storeId: string,
  input: {
    conversationId?: string | null;
    title: string;
    message: string;
    status?: AxesAgentNotification["status"];
    actionLink?: string | null;
  }
): Promise<AxesAgentNotification> {
  const now = new Date().toISOString();
  const { data, error } = await client
    .from("axes_agent_notifications")
    .insert({
      store_id: storeId,
      conversation_id: input.conversationId || null,
      title: input.title,
      message: input.message,
      status: input.status || "completed",
      action_link: input.actionLink || null,
      is_read: false,
      created_at: now,
    })
    .select("*")
    .single();

  if (!error && data) {
    return {
      id: data.id,
      storeId: data.store_id,
      conversationId: data.conversation_id,
      title: data.title,
      message: data.message,
      status: data.status,
      actionLink: data.action_link,
      isRead: Boolean(data.is_read),
      createdAt: data.created_at,
    };
  }
  if (error && !isMissingTableError(error)) throw new Error(error.message);

  const notif: AxesAgentNotification = {
    id: crypto.randomUUID(),
    storeId,
    conversationId: input.conversationId || null,
    title: input.title,
    message: input.message,
    status: input.status || "completed",
    actionLink: input.actionLink || null,
    isRead: false,
    createdAt: now,
  };

  await writeThemeConfig(client, storeId, (tc) => {
    const list: AxesAgentNotification[] = Array.isArray(tc.axes_agent_notifications_fallback)
      ? tc.axes_agent_notifications_fallback
      : [];
    return { ...tc, axes_agent_notifications_fallback: [notif, ...list].slice(0, 30) };
  });
  return notif;
}

export async function markAxesNotificationsRead(
  client: any,
  storeId: string,
  ids?: string[]
): Promise<void> {
  let query = client
    .from("axes_agent_notifications")
    .update({ is_read: true })
    .eq("store_id", storeId);

  if (ids && ids.length > 0) {
    query = query.in("id", ids);
  }

  const { error } = await query;
  if (!error) return;
  if (!isMissingTableError(error)) throw new Error(error.message);

  await writeThemeConfig(client, storeId, (tc) => {
    const list: AxesAgentNotification[] = Array.isArray(tc.axes_agent_notifications_fallback)
      ? tc.axes_agent_notifications_fallback
      : [];
    const idSet = ids && ids.length > 0 ? new Set(ids) : null;
    return {
      ...tc,
      axes_agent_notifications_fallback: list.map((n) =>
        !idSet || idSet.has(n.id) ? { ...n, isRead: true } : n
      ),
    };
  });
}

export async function listAxesQueueItems(
  storeId: string,
  conversationId: string
): Promise<AxesAgentQueueItem[]> {
  const { createClient } = await import("@/lib/supabase/server");
  const client = await createClient();

  const { data, error } = await client
    .from("axes_agent_message_queue")
    .select("*")
    .eq("store_id", storeId)
    .eq("conversation_id", conversationId)
    .order("position", { ascending: true });

  if (!error && data) {
    return data.map((r: any) => ({
      id: r.id,
      storeId: r.store_id,
      conversationId: r.conversation_id,
      userId: r.user_id,
      prompt: r.text || r.prompt || "",
      text: r.text || r.prompt || "",
      attachments: r.attachments || [],
      status: r.status,
      position: r.position,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  // Fallback to theme_config
  const { data: store } = await client
    .from("stores")
    .select("theme_config")
    .eq("id", storeId)
    .maybeSingle();

  const tc = (store?.theme_config as any) || {};
  const list: AxesAgentQueueItem[] = Array.isArray(tc.axes_agent_queue_fallback)
    ? tc.axes_agent_queue_fallback
    : [];

  return list
    .filter((i) => i.conversationId === conversationId)
    .sort((a, b) => a.position - b.position);
}

export async function enqueueAxesMessage(
  storeId: string,
  conversationId: string,
  text: string,
  attachments: any[] = []
): Promise<AxesAgentQueueItem> {
  const { createClient } = await import("@/lib/supabase/server");
  const client = await createClient();

  const existing = await listAxesQueueItems(storeId, conversationId);
  const nextPos = existing.length > 0 ? Math.max(...existing.map((e) => e.position)) + 1 : 0;
  const now = new Date().toISOString();

  const { data, error } = await client
    .from("axes_agent_message_queue")
    .insert({
      store_id: storeId,
      conversation_id: conversationId,
      text,
      attachments,
      position: nextPos,
      status: "pending",
      created_at: now,
      updated_at: now,
    })
    .select("*")
    .maybeSingle();

  if (!error && data) {
    return {
      id: data.id,
      storeId: data.store_id,
      conversationId: data.conversation_id,
      userId: data.user_id,
      prompt: data.text,
      text: data.text,
      attachments: data.attachments || [],
      status: data.status,
      position: data.position,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  // Fallback to theme_config
  const item: AxesAgentQueueItem = {
    id: crypto.randomUUID(),
    storeId,
    conversationId,
    prompt: text,
    text,
    attachments,
    status: "waiting",
    position: nextPos,
    createdAt: now,
    updatedAt: now,
  };

  await writeThemeConfig(client, storeId, (tc) => {
    const list: AxesAgentQueueItem[] = Array.isArray(tc.axes_agent_queue_fallback)
      ? tc.axes_agent_queue_fallback
      : [];
    return { ...tc, axes_agent_queue_fallback: [...list, item] };
  });

  return item;
}

export async function updateAxesQueueItem(
  storeId: string,
  conversationId: string,
  id: string,
  patch: Partial<AxesAgentQueueItem> & { text?: string }
): Promise<AxesAgentQueueItem | null> {
  const { createClient } = await import("@/lib/supabase/server");
  const client = await createClient();
  const now = new Date().toISOString();

  const dbPatch: Record<string, any> = { updated_at: now };
  if (patch.text !== undefined || patch.prompt !== undefined) {
    dbPatch.text = patch.text || patch.prompt;
  }
  if (patch.status !== undefined) dbPatch.status = patch.status;
  if (patch.position !== undefined) dbPatch.position = patch.position;

  const { data, error } = await client
    .from("axes_agent_message_queue")
    .update(dbPatch)
    .eq("id", id)
    .eq("store_id", storeId)
    .select("*")
    .maybeSingle();

  if (!error && data) {
    return {
      id: data.id,
      storeId: data.store_id,
      conversationId: data.conversation_id,
      userId: data.user_id,
      prompt: data.text,
      text: data.text,
      attachments: data.attachments || [],
      status: data.status,
      position: data.position,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  let updatedItem: AxesAgentQueueItem | null = null;
  await writeThemeConfig(client, storeId, (tc) => {
    const list: AxesAgentQueueItem[] = Array.isArray(tc.axes_agent_queue_fallback)
      ? tc.axes_agent_queue_fallback
      : [];
    const updated = list.map((item) => {
      if (item.id === id) {
        updatedItem = {
          ...item,
          ...patch,
          prompt: patch.text || patch.prompt || item.prompt,
          text: patch.text || patch.prompt || item.text || item.prompt,
          updatedAt: now,
        };
        return updatedItem;
      }
      return item;
    });
    return { ...tc, axes_agent_queue_fallback: updated };
  });

  return updatedItem;
}

export async function deleteAxesQueueItem(
  storeId: string,
  conversationId: string,
  id: string
): Promise<void> {
  const { createClient } = await import("@/lib/supabase/server");
  const client = await createClient();

  const { error } = await client
    .from("axes_agent_message_queue")
    .delete()
    .eq("id", id)
    .eq("store_id", storeId);

  if (!error) return;

  await writeThemeConfig(client, storeId, (tc) => {
    const list: AxesAgentQueueItem[] = Array.isArray(tc.axes_agent_queue_fallback)
      ? tc.axes_agent_queue_fallback
      : [];
    return {
      ...tc,
      axes_agent_queue_fallback: list.filter((i) => i.id !== id),
    };
  });
}

export async function reorderAxesQueueItems(
  storeId: string,
  conversationId: string,
  updates: Array<{ id: string; position: number }>
): Promise<void> {
  const { createClient } = await import("@/lib/supabase/server");
  const client = await createClient();

  for (const upd of updates) {
    await client
      .from("axes_agent_message_queue")
      .update({ position: upd.position, updated_at: new Date().toISOString() })
      .eq("id", upd.id)
      .eq("store_id", storeId);
  }

  await writeThemeConfig(client, storeId, (tc) => {
    const list: AxesAgentQueueItem[] = Array.isArray(tc.axes_agent_queue_fallback)
      ? tc.axes_agent_queue_fallback
      : [];
    const posMap = new Map(updates.map((u) => [u.id, u.position]));
    const updated = list.map((item) =>
      posMap.has(item.id) ? { ...item, position: posMap.get(item.id)! } : item
    );
    return { ...tc, axes_agent_queue_fallback: updated };
  });
}

export async function clearAxesQueue(
  storeId: string,
  conversationId: string
): Promise<void> {
  const { createClient } = await import("@/lib/supabase/server");
  const client = await createClient();

  await client
    .from("axes_agent_message_queue")
    .delete()
    .eq("store_id", storeId)
    .eq("conversation_id", conversationId);

  await writeThemeConfig(client, storeId, (tc) => {
    const list: AxesAgentQueueItem[] = Array.isArray(tc.axes_agent_queue_fallback)
      ? tc.axes_agent_queue_fallback
      : [];
    return {
      ...tc,
      axes_agent_queue_fallback: list.filter(
        (i) => i.conversationId !== conversationId
      ),
    };
  });
}
