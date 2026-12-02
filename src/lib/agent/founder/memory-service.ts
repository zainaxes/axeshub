import type { SupabaseClient } from "@supabase/supabase-js";
import { AgentAuthError } from "@/lib/agent/auth/rbac";
import type { AgentIdentity } from "@/lib/agent/types";

export type MemoryScope =
  | "store"
  | "catalog"
  | "operations"
  | "builder"
  | "founder"
  | "playbook"
  | "preference";

export interface MemoryOrPlaybookRecord {
  id: string;
  storeId: string | null;
  scope: MemoryScope;
  memoryKey: string;
  title: string;
  content: string;
  triggerSlash: string | null;
  priority: number;
  isActive: boolean;
  isBuiltin?: boolean;
  updatedAt: string;
}

export const BUILTIN_FOUNDER_PLAYBOOKS: MemoryOrPlaybookRecord[] = [
  {
    id: "builtin-briefing",
    storeId: null,
    scope: "playbook",
    memoryKey: "founder_daily_briefing",
    title: "Executive Daily Briefing",
    content:
      "Compile a concise 24h platform briefing covering active client stores, total valid orders & GMV, open critical `store_errors`, and any pending HITL approvals.",
    triggerSlash: "/briefing",
    priority: 100,
    isActive: true,
    isBuiltin: true,
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "builtin-cod-sweep",
    storeId: null,
    scope: "playbook",
    memoryKey: "founder_global_cod_sweep",
    title: "Global COD Fraud Sweep",
    content:
      "Scan 14-day COD orders across platform stores for repeat cancelled customer phone patterns and summarize high-risk exposure.",
    triggerSlash: "/cod-sweep",
    priority: 95,
    isActive: true,
    isBuiltin: true,
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "builtin-store-audit",
    storeId: null,
    scope: "playbook",
    memoryKey: "founder_store_audit",
    title: "Client Store Deep Audit",
    content:
      "Inspect client store readiness: catalog product count, unfulfilled order backlog, open runtime telemetry errors, and theme/SEO hygiene.",
    triggerSlash: "/store-audit",
    priority: 90,
    isActive: true,
    isBuiltin: true,
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "builtin-launch-check",
    storeId: null,
    scope: "playbook",
    memoryKey: "founder_launch_check",
    title: "Pre-Launch Readiness Check",
    content:
      "Verify store domain verification, SEO metadata coverage, GEO `llms.txt` / sitemap directives, payment config, and critical store errors.",
    triggerSlash: "/launch-check",
    priority: 85,
    isActive: true,
    isBuiltin: true,
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

export const BUILTIN_MERCHANT_PLAYBOOKS: MemoryOrPlaybookRecord[] = [
  {
    id: "builtin-digest",
    storeId: null,
    scope: "playbook",
    memoryKey: "merchant_daily_digest",
    title: "Daily Store Digest",
    content: "Summarize today's sales, unfulfilled orders, AOV, and low-stock SKUs.",
    triggerSlash: "/digest",
    priority: 90,
    isActive: true,
    isBuiltin: true,
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "builtin-cod-risk",
    storeId: null,
    scope: "playbook",
    memoryKey: "merchant_cod_risk",
    title: "COD Risk & Verification Audit",
    content: "Identify unfulfilled COD orders with missing street details or prior cancel history.",
    triggerSlash: "/cod-risk",
    priority: 85,
    isActive: true,
    isBuiltin: true,
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

export class FounderMemoryService {
  constructor(private supabase: SupabaseClient) {}

  async list(identity: AgentIdentity): Promise<MemoryOrPlaybookRecord[]> {
    if (identity.roleMode === "PUBLIC_SHOPPER") {
      throw new AgentAuthError("Forbidden: memory access requires operator auth.", 403, "FORBIDDEN");
    }

    let query = this.supabase
      .from("agent_memories")
      .select("id, store_id, scope, memory_key, title, value_json, trigger_slash, priority, is_active, updated_at")
      .order("priority", { ascending: false })
      .order("updated_at", { ascending: false })
      .limit(50);

    if (identity.roleMode === "FOUNDER_OWNER") {
      query = identity.storeId
        ? query.or(`store_id.eq.${identity.storeId},store_id.is.null`)
        : query.is("store_id", null);
    } else if (identity.storeId) {
      query = query.eq("store_id", identity.storeId).neq("scope", "founder");
    } else {
      return [];
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    const dbRecords: MemoryOrPlaybookRecord[] = (data || []).map((row: Record<string, unknown>) => {
      const val = (row.value_json as Record<string, unknown>) || {};
      return {
        id: String(row.id),
        storeId: row.store_id ? String(row.store_id) : null,
        scope: (row.scope as MemoryScope) || "store",
        memoryKey: String(row.memory_key || ""),
        title: String(row.title || row.memory_key || "Memory"),
        content: String(val.content || JSON.stringify(val)),
        triggerSlash: row.trigger_slash ? String(row.trigger_slash) : null,
        priority: Number(row.priority ?? 0),
        isActive: row.is_active !== false,
        updatedAt: String(row.updated_at || new Date().toISOString()),
      };
    });

    const builtins =
      identity.roleMode === "FOUNDER_OWNER"
        ? BUILTIN_FOUNDER_PLAYBOOKS
        : BUILTIN_MERCHANT_PLAYBOOKS;

    const existingKeys = new Set(dbRecords.map((r) => r.memoryKey));
    const mergedBuiltins = builtins.filter((b) => !existingKeys.has(b.memoryKey));
    return [...mergedBuiltins, ...dbRecords];
  }

  async upsert(
    identity: AgentIdentity,
    input: {
      id?: string;
      scope: MemoryScope;
      memoryKey: string;
      title: string;
      content: string;
      triggerSlash?: string | null;
      priority?: number;
      isActive?: boolean;
      globalFounderScope?: boolean;
    }
  ): Promise<MemoryOrPlaybookRecord> {
    if (identity.roleMode === "PUBLIC_SHOPPER") {
      throw new AgentAuthError("Forbidden: public shoppers cannot mutate memory.", 403, "FORBIDDEN");
    }
    if (input.scope === "founder" && identity.roleMode !== "FOUNDER_OWNER") {
      throw new AgentAuthError("Forbidden: founder memory scope requires Founder Owner.", 403, "FOUNDER_REQUIRED");
    }

    const useNullStore =
      identity.roleMode === "FOUNDER_OWNER" &&
      (input.globalFounderScope || input.scope === "founder" || !identity.storeId);
    const storeId = useNullStore ? null : identity.storeId;

    if (!useNullStore && !storeId) {
      throw new AgentAuthError("Missing active store context for store-scoped memory.", 400, "MISSING_STORE");
    }

    const normalizedKey = input.memoryKey
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "_");
    const normalizedSlash = input.triggerSlash?.trim()
      ? input.triggerSlash.trim().startsWith("/")
        ? input.triggerSlash.trim().toLowerCase()
        : `/${input.triggerSlash.trim().toLowerCase()}`
      : null;

    const now = new Date().toISOString();
    const rowPayload = {
      store_id: storeId,
      owner_user_id: identity.userId,
      scope: input.scope,
      memory_key: normalizedKey,
      title: input.title.trim(),
      value_json: { content: input.content.trim() },
      trigger_slash: normalizedSlash,
      priority: input.priority ?? 10,
      is_active: input.isActive !== false,
      updated_at: now,
    };

    if (input.id && !input.id.startsWith("builtin-")) {
      const { data: existing } = await this.supabase
        .from("agent_memories")
        .select("id, store_id, scope")
        .eq("id", input.id)
        .maybeSingle();

      if (existing) {
        if (
          identity.roleMode !== "FOUNDER_OWNER" &&
          existing.store_id !== identity.storeId
        ) {
          throw new AgentAuthError("Forbidden: cannot edit another store's memory.", 403, "FORBIDDEN");
        }
        const { data, error } = await this.supabase
          .from("agent_memories")
          .update(rowPayload)
          .eq("id", input.id)
          .select("*")
          .single();
        if (error || !data) throw new Error(error?.message || "Failed updating memory.");
        return {
          id: String(data.id),
          storeId: data.store_id ? String(data.store_id) : null,
          scope: data.scope as MemoryScope,
          memoryKey: String(data.memory_key),
          title: String(data.title || data.memory_key),
          content: input.content.trim(),
          triggerSlash: data.trigger_slash ? String(data.trigger_slash) : null,
          priority: Number(data.priority ?? 0),
          isActive: data.is_active !== false,
          updatedAt: String(data.updated_at),
        };
      }
    }

    const { data, error } = await this.supabase
      .from("agent_memories")
      .insert(rowPayload)
      .select("*")
      .single();

    if (error || !data) throw new Error(error?.message || "Failed saving memory.");
    return {
      id: String(data.id),
      storeId: data.store_id ? String(data.store_id) : null,
      scope: data.scope as MemoryScope,
      memoryKey: String(data.memory_key),
      title: String(data.title || data.memory_key),
      content: input.content.trim(),
      triggerSlash: data.trigger_slash ? String(data.trigger_slash) : null,
      priority: Number(data.priority ?? 0),
      isActive: data.is_active !== false,
      updatedAt: String(data.updated_at),
    };
  }

  async remove(identity: AgentIdentity, id: string): Promise<void> {
    if (id.startsWith("builtin-")) {
      throw new AgentAuthError("Built-in system playbooks cannot be deleted.", 400, "BUILTIN_IMMUTABLE");
    }
    const { data: existing } = await this.supabase
      .from("agent_memories")
      .select("id, store_id, scope")
      .eq("id", id)
      .maybeSingle();

    if (!existing) {
      throw new AgentAuthError("Memory record not found.", 404, "NOT_FOUND");
    }
    if (identity.roleMode !== "FOUNDER_OWNER" && existing.store_id !== identity.storeId) {
      throw new AgentAuthError("Forbidden: cross-tenant memory deletion blocked.", 403, "FORBIDDEN");
    }

    const { error } = await this.supabase.from("agent_memories").delete().eq("id", id);
    if (error) throw new Error(error.message);
  }
}
