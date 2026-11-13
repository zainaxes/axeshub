export interface MemoryEntry {
  scope: "store" | "catalog" | "operations" | "builder" | "research" | "coding";
  key: string;
  value: unknown;
  source: "agent_verified" | "user_stated" | "store_profile";
  confidence: number;
  updatedAt: string;
}

export interface MemoryRepository {
  get(storeId: string, scope: MemoryEntry["scope"], key: string): Promise<MemoryEntry | null>;
  list(storeId: string, scope?: MemoryEntry["scope"]): Promise<MemoryEntry[]>;
  set(storeId: string, entry: MemoryEntry): Promise<void>;
  delete(storeId: string, scope: MemoryEntry["scope"], key: string): Promise<void>;
}

export class InMemoryMemoryRepository implements MemoryRepository {
  private data = new Map<string, MemoryEntry>();

  private k(storeId: string, scope: string, key: string) {
    return `${storeId}::${scope}::${key}`;
  }

  async get(storeId: string, scope: MemoryEntry["scope"], key: string): Promise<MemoryEntry | null> {
    return this.data.get(this.k(storeId, scope, key)) || null;
  }

  async list(storeId: string, scope?: MemoryEntry["scope"]): Promise<MemoryEntry[]> {
    const out: MemoryEntry[] = [];
    for (const [k, v] of this.data.entries()) {
      if (!k.startsWith(`${storeId}::`)) continue;
      if (scope && v.scope !== scope) continue;
      out.push(v);
    }
    return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async set(storeId: string, entry: MemoryEntry): Promise<void> {
    this.data.set(this.k(storeId, entry.scope, entry.key), entry);
  }

  async delete(storeId: string, scope: MemoryEntry["scope"], key: string): Promise<void> {
    this.data.delete(this.k(storeId, scope, key));
  }
}

export class SupabaseMemoryRepository implements MemoryRepository {
  constructor(private client: any) {}

  async get(storeId: string, scope: MemoryEntry["scope"], key: string): Promise<MemoryEntry | null> {
    const { data, error } = await this.client
      .from("agent_memories")
      .select("scope, memory_key, value_json, source, confidence, updated_at")
      .eq("store_id", storeId)
      .eq("scope", scope)
      .eq("memory_key", key)
      .maybeSingle();

    if (error || !data) return null;
    return {
      scope: data.scope,
      key: data.memory_key,
      value: data.value_json,
      source: data.source,
      confidence: Number(data.confidence ?? 1),
      updatedAt: data.updated_at,
    };
  }

  async list(storeId: string, scope?: MemoryEntry["scope"]): Promise<MemoryEntry[]> {
    let q = this.client
      .from("agent_memories")
      .select("scope, memory_key, value_json, source, confidence, updated_at")
      .eq("store_id", storeId)
      .order("updated_at", { ascending: false })
      .limit(50);

    if (scope) q = q.eq("scope", scope);
    const { data, error } = await q;
    if (error || !data) return [];

    return data.map((row: any) => ({
      scope: row.scope,
      key: row.memory_key,
      value: row.value_json,
      source: row.source,
      confidence: Number(row.confidence ?? 1),
      updatedAt: row.updated_at,
    }));
  }

  async set(storeId: string, entry: MemoryEntry): Promise<void> {
    await this.client.from("agent_memories").upsert(
      {
        store_id: storeId,
        scope: entry.scope,
        memory_key: entry.key,
        value_json: entry.value,
        source: entry.source,
        confidence: entry.confidence,
        updated_at: entry.updatedAt,
      },
      { onConflict: "store_id,scope,memory_key" }
    );
  }

  async delete(storeId: string, scope: MemoryEntry["scope"], key: string): Promise<void> {
    await this.client
      .from("agent_memories")
      .delete()
      .eq("store_id", storeId)
      .eq("scope", scope)
      .eq("memory_key", key);
  }
}

/**
 * Dual-layer Memory Manager:
 * 1. Ephemeral Run Working Memory (read deduplication hashes, discovered entity IDs, failures)
 * 2. Strict Tenant-Scoped Persistent Memory (`store_id` isolated; never leaks across stores)
 */
export class AgentMemoryManager {
  private fileReadHashes = new Map<string, string>();
  private urlFetchCache = new Map<string, { fetchedAt: number; summary: string }>();
  private workingFacts: Record<string, unknown> = {};

  constructor(private repo: MemoryRepository) {}

  setWorkingFact(key: string, value: unknown): void {
    this.workingFacts[key] = value;
  }

  getWorkingFact<T = unknown>(key: string): T | undefined {
    return this.workingFacts[key] as T | undefined;
  }

  getAllWorkingFacts(): Record<string, unknown> {
    return { ...this.workingFacts };
  }

  recordFileRead(path: string, hash: string): boolean {
    const prev = this.fileReadHashes.get(path);
    this.fileReadHashes.set(path, hash);
    return prev === hash;
  }

  invalidateFileRead(path: string): void {
    this.fileReadHashes.delete(path);
  }

  recordUrlFetch(url: string, summary: string): void {
    this.urlFetchCache.set(url, { fetchedAt: Date.now(), summary });
  }

  getRecentUrlFetch(url: string, maxAgeMs = 5 * 60_000): string | null {
    const hit = this.urlFetchCache.get(url);
    if (!hit) return null;
    if (Date.now() - hit.fetchedAt > maxAgeMs) {
      this.urlFetchCache.delete(url);
      return null;
    }
    return hit.summary;
  }

  async remember(
    storeId: string,
    scope: MemoryEntry["scope"],
    key: string,
    value: unknown,
    source: MemoryEntry["source"] = "agent_verified",
    confidence = 1
  ): Promise<void> {
    await this.repo.set(storeId, {
      scope,
      key: key.slice(0, 120),
      value,
      source,
      confidence: Math.max(0, Math.min(1, confidence)),
      updatedAt: new Date().toISOString(),
    });
  }

  async recall(storeId: string, scope?: MemoryEntry["scope"]): Promise<MemoryEntry[]> {
    return this.repo.list(storeId, scope);
  }

  async forget(storeId: string, scope: MemoryEntry["scope"], key: string): Promise<void> {
    await this.repo.delete(storeId, scope, key);
  }
}
