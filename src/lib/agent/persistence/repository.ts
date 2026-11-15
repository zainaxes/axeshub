import type {
  AgentRunRecord,
  AgentStreamEvent,
  NormalizedTokenUsage,
  StoreBusinessProfile,
} from "../types";

export interface AgentPersistenceRepository {
  createRun(run: AgentRunRecord): Promise<AgentRunRecord>;
  getRun(storeId: string, runId: string): Promise<AgentRunRecord | null>;
  updateRun(
    storeId: string,
    runId: string,
    patch: Partial<AgentRunRecord>
  ): Promise<AgentRunRecord | null>;
  listRuns(storeId: string, limit?: number): Promise<AgentRunRecord[]>;
  appendEvent(event: AgentStreamEvent): Promise<void>;
  listEvents(storeId: string, runId: string, afterSeq?: number): Promise<AgentStreamEvent[]>;
  recordUsage(params: {
    runId: string;
    storeId: string;
    userId: string;
    usage: NormalizedTokenUsage;
  }): Promise<void>;
  getStoreDailyUsageCost(storeId: string, sinceIso: string): Promise<{
    totalCostUsd: number;
    totalTokens: number;
    requestCount: number;
  }>;
  getStoreProfile(storeId: string): Promise<StoreBusinessProfile | null>;
  saveStoreProfile(profile: StoreBusinessProfile): Promise<void>;
}

export class InMemoryAgentRepository implements AgentPersistenceRepository {
  private runs = new Map<string, AgentRunRecord>();
  private events = new Map<string, AgentStreamEvent[]>();
  private usageRows: Array<{
    runId: string;
    storeId: string;
    userId: string;
    usage: NormalizedTokenUsage;
    createdAt: string;
  }> = [];
  private profiles = new Map<string, StoreBusinessProfile>();

  async createRun(run: AgentRunRecord): Promise<AgentRunRecord> {
    const clone = structuredClone(run);
    this.runs.set(`${run.storeId}::${run.id}`, clone);
    return structuredClone(clone);
  }

  async getRun(storeId: string, runId: string): Promise<AgentRunRecord | null> {
    const found = this.runs.get(`${storeId}::${runId}`);
    return found ? structuredClone(found) : null;
  }

  async updateRun(
    storeId: string,
    runId: string,
    patch: Partial<AgentRunRecord>
  ): Promise<AgentRunRecord | null> {
    const key = `${storeId}::${runId}`;
    const existing = this.runs.get(key);
    if (!existing) return null;
    const updated: AgentRunRecord = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.runs.set(key, structuredClone(updated));
    return structuredClone(updated);
  }

  async listRuns(storeId: string, limit = 30): Promise<AgentRunRecord[]> {
    const out: AgentRunRecord[] = [];
    for (const [k, v] of this.runs.entries()) {
      if (k.startsWith(`${storeId}::`)) out.push(structuredClone(v));
    }
    return out
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
      .slice(0, limit);
  }

  async appendEvent(event: AgentStreamEvent): Promise<void> {
    const key = `${event.storeId}::${event.runId}`;
    const list = this.events.get(key) || [];
    list.push(structuredClone(event));
    this.events.set(key, list);
  }

  async listEvents(
    storeId: string,
    runId: string,
    afterSeq = 0
  ): Promise<AgentStreamEvent[]> {
    const list = this.events.get(`${storeId}::${runId}`) || [];
    return list.filter((e) => e.seq > afterSeq).map((e) => structuredClone(e));
  }

  async recordUsage(params: {
    runId: string;
    storeId: string;
    userId: string;
    usage: NormalizedTokenUsage;
  }): Promise<void> {
    this.usageRows.push({
      ...params,
      createdAt: new Date().toISOString(),
    });
  }

  async getStoreDailyUsageCost(storeId: string, sinceIso: string) {
    let totalCostUsd = 0;
    let totalTokens = 0;
    let requestCount = 0;
    for (const row of this.usageRows) {
      if (row.storeId === storeId && row.createdAt >= sinceIso) {
        totalCostUsd += row.usage.estimatedCostUsd;
        totalTokens += row.usage.totalTokens;
        requestCount++;
      }
    }
    return { totalCostUsd, totalTokens, requestCount };
  }

  async getStoreProfile(storeId: string): Promise<StoreBusinessProfile | null> {
    return this.profiles.get(storeId) || null;
  }

  async saveStoreProfile(profile: StoreBusinessProfile): Promise<void> {
    this.profiles.set(profile.storeId, structuredClone(profile));
  }
}

export class SupabaseAgentRepository implements AgentPersistenceRepository {
  constructor(private client: any) {}

  async createRun(run: AgentRunRecord): Promise<AgentRunRecord> {
    const payload: Record<string, any> = {
      id: run.id,
      store_id: run.storeId,
      conversation_id: run.conversationId || null,
      user_id: run.userId,
      provider_id: run.providerId,
      model_id: run.modelId,
      mode: run.mode,
      reasoning_level: run.reasoningLevel,
      status: run.status,
      goal: run.goal,
      plan_json: run.plan,
      checkpoint_json: run.checkpoint || null,
      pending_approval_json: run.pendingApproval || null,
      tool_history_json: run.toolHistory,
      final_reply: run.finalReply,
      cancel_requested: run.cancelRequested,
      max_iterations: run.limits.maxIterations,
      iterations_used: run.iterationsUsed,
      max_tokens_budget: run.limits.maxTokensPerRun,
      max_cost_usd: run.limits.maxCostUsdPerRun,
      error_message: run.errorMessage || null,
      started_at: run.startedAt,
      completed_at: run.completedAt || null,
      updated_at: run.updatedAt,
    };

    let { data, error } = await this.client
      .from("agent_runs")
      .insert(payload)
      .select("*")
      .single();

    // If conversation_id foreign key failed (e.g. conversation was from in-memory fallback),
    // retry inserting without linking conversation_id so the run persists and proceeds without crashing.
    if (error && String(error.message || "").includes("agent_runs_conversation_id_fkey")) {
      console.warn(
        `[agent_runs] conversation_id ${run.conversationId} not in database, persisting run without conversation FK.`
      );
      payload.conversation_id = null;
      const retry = await this.client
        .from("agent_runs")
        .insert(payload)
        .select("*")
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error || !data) {
      throw new Error(`Failed to persist agent run: ${error?.message || "Unknown DB error"}`);
    }
    return this.mapRunRow(data, run);
  }

  async getRun(storeId: string, runId: string): Promise<AgentRunRecord | null> {
    const { data, error } = await this.client
      .from("agent_runs")
      .select("*")
      .eq("id", runId)
      .eq("store_id", storeId)
      .maybeSingle();

    if (error || !data) return null;
    return this.mapRunRow(data);
  }

  async updateRun(
    storeId: string,
    runId: string,
    patch: Partial<AgentRunRecord>
  ): Promise<AgentRunRecord | null> {
    const dbPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.status !== undefined) dbPatch.status = patch.status;
    if (patch.plan !== undefined) dbPatch.plan_json = patch.plan;
    if (patch.checkpoint !== undefined) dbPatch.checkpoint_json = patch.checkpoint;
    if (patch.pendingApproval !== undefined) dbPatch.pending_approval_json = patch.pendingApproval;
    if (patch.toolHistory !== undefined) dbPatch.tool_history_json = patch.toolHistory;
    if (patch.finalReply !== undefined) dbPatch.final_reply = patch.finalReply;
    if (patch.cancelRequested !== undefined) dbPatch.cancel_requested = patch.cancelRequested;
    if (patch.pauseRequested !== undefined) dbPatch.pause_requested = patch.pauseRequested;
    if (patch.iterationsUsed !== undefined) dbPatch.iterations_used = patch.iterationsUsed;
    if (patch.errorMessage !== undefined) dbPatch.error_message = patch.errorMessage;
    if (patch.completedAt !== undefined) dbPatch.completed_at = patch.completedAt;

    const { data, error } = await this.client
      .from("agent_runs")
      .update(dbPatch)
      .eq("id", runId)
      .eq("store_id", storeId)
      .select("*")
      .maybeSingle();

    if (error || !data) return null;
    return this.mapRunRow(data, patch);
  }

  async listRuns(storeId: string, limit = 30): Promise<AgentRunRecord[]> {
    const { data, error } = await this.client
      .from("agent_runs")
      .select("*")
      .eq("store_id", storeId)
      .order("started_at", { ascending: false })
      .limit(limit);

    if (error || !data) return [];
    return data.map((row: any) => this.mapRunRow(row));
  }

  async appendEvent(event: AgentStreamEvent): Promise<void> {
    await this.client.from("agent_run_events").insert({
      id: event.id,
      run_id: event.runId,
      store_id: event.storeId,
      seq: event.seq,
      event_type: event.type,
      payload_json: event.payload,
      created_at: event.createdAt,
    });
  }

  async listEvents(
    storeId: string,
    runId: string,
    afterSeq = 0
  ): Promise<AgentStreamEvent[]> {
    const { data, error } = await this.client
      .from("agent_run_events")
      .select("*")
      .eq("store_id", storeId)
      .eq("run_id", runId)
      .gt("seq", afterSeq)
      .order("seq", { ascending: true });

    if (error || !data) return [];
    return data.map((r: any) => ({
      id: r.id,
      runId: r.run_id,
      storeId: r.store_id,
      seq: r.seq,
      type: r.event_type,
      payload: r.payload_json || {},
      createdAt: r.created_at,
    }));
  }

  async recordUsage(params: {
    runId: string;
    storeId: string;
    userId: string;
    usage: NormalizedTokenUsage;
  }): Promise<void> {
    await this.client.from("agent_usage_ledger").insert({
      run_id: params.runId,
      store_id: params.storeId,
      user_id: params.userId,
      provider_id: params.usage.providerId,
      model_id: params.usage.modelId,
      input_tokens: params.usage.inputTokens,
      cached_input_tokens: params.usage.cachedInputTokens,
      cache_write_tokens: params.usage.cacheWriteTokens,
      output_tokens: params.usage.outputTokens,
      reasoning_tokens: params.usage.reasoningTokens,
      total_tokens: params.usage.totalTokens,
      estimated_cost_usd: params.usage.estimatedCostUsd,
      latency_ms: params.usage.latencyMs,
      usage_source: params.usage.usageSource,
    });
  }

  async getStoreDailyUsageCost(storeId: string, sinceIso: string) {
    const { data, error } = await this.client
      .from("agent_usage_ledger")
      .select("estimated_cost_usd, total_tokens")
      .eq("store_id", storeId)
      .gte("created_at", sinceIso);

    if (error || !data) {
      return { totalCostUsd: 0, totalTokens: 0, requestCount: 0 };
    }

    let totalCostUsd = 0;
    let totalTokens = 0;
    for (const row of data) {
      totalCostUsd += Number(row.estimated_cost_usd || 0);
      totalTokens += Number(row.total_tokens || 0);
    }
    return { totalCostUsd, totalTokens, requestCount: data.length };
  }

  async getStoreProfile(storeId: string): Promise<StoreBusinessProfile | null> {
    const { data, error } = await this.client
      .from("agent_store_profiles")
      .select("*")
      .eq("store_id", storeId)
      .maybeSingle();

    if (error || !data) return null;
    return {
      storeId: data.store_id,
      storeName: data.profile_json?.storeName || "",
      storeSlug: data.profile_json?.storeSlug || "",
      businessModels: data.business_models || ["b2c_ecommerce"],
      enabledFeatures: data.enabled_features || [],
      primaryCurrency: data.primary_currency || "PKR",
      jurisdictions: data.jurisdictions || [],
      updatedAt: data.updated_at,
    };
  }

  async saveStoreProfile(profile: StoreBusinessProfile): Promise<void> {
    await this.client.from("agent_store_profiles").upsert(
      {
        store_id: profile.storeId,
        business_models: profile.businessModels,
        enabled_features: profile.enabledFeatures,
        primary_currency: profile.primaryCurrency,
        jurisdictions: profile.jurisdictions,
        profile_json: {
          storeName: profile.storeName,
          storeSlug: profile.storeSlug,
        },
        updated_at: profile.updatedAt,
      },
      { onConflict: "store_id" }
    );
  }

  private mapRunRow(row: any, fallback?: Partial<AgentRunRecord>): AgentRunRecord {
    return {
      id: row.id,
      storeId: row.store_id,
      conversationId: row.conversation_id,
      userId: row.user_id,
      providerId: row.provider_id,
      modelId: row.model_id,
      mode: row.mode,
      reasoningLevel: row.reasoning_level,
      status: row.status,
      goal: row.goal,
      plan: Array.isArray(row.plan_json) ? row.plan_json : [],
      checkpoint: row.checkpoint_json || null,
      pendingApproval: row.pending_approval_json || null,
      toolHistory: Array.isArray(row.tool_history_json) ? row.tool_history_json : [],
      finalReply: row.final_reply || "",
      thinkingSummary: fallback?.thinkingSummary,
      cancelRequested: Boolean(row.cancel_requested),
      pauseRequested: Boolean(row.pause_requested),
      limits: {
        maxIterations: Number(row.max_iterations ?? 10),
        maxTokensPerRun: Number(row.max_tokens_budget ?? 250000),
        maxCostUsdPerRun: Number(row.max_cost_usd ?? 5),
        runTimeoutMs: fallback?.limits?.runTimeoutMs ?? 120_000,
      },
      iterationsUsed: Number(row.iterations_used ?? 0),
      usage: fallback?.usage || {
        inputTokens: 0,
        cachedInputTokens: 0,
        cacheWriteTokens: 0,
        outputTokens: 0,
        reasoningTokens: 0,
        totalTokens: 0,
        estimatedCostUsd: 0,
      },
      errorMessage: row.error_message,
      startedAt: row.started_at,
      completedAt: row.completed_at,
      updatedAt: row.updated_at,
    };
  }
}
