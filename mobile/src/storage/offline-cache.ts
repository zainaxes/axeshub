import * as SQLite from "expo-sqlite";

export interface CachedRecord<T> {
  data: T;
  cachedAt: number;
}

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initialized = false;

function getDb(): SQLite.SQLiteDatabase | null {
  try {
    if (!dbInstance) {
      dbInstance = SQLite.openDatabaseSync("axeshub_offline_v1.db");
    }
    if (!initialized && dbInstance) {
      dbInstance.execSync(
        `CREATE TABLE IF NOT EXISTS api_cache (
          cache_key TEXT PRIMARY KEY NOT NULL,
          store_id TEXT NOT NULL,
          payload TEXT NOT NULL,
          cached_at INTEGER NOT NULL
        );`
      );
      initialized = true;
    }
    return dbInstance;
  } catch {
    return null;
  }
}

export function buildStoreCacheKey(storeId: string, namespace: string): string {
  return `${storeId}:${namespace}`;
}

export function writeCache<T>(storeId: string, namespace: string, data: T): void {
  const db = getDb();
  if (!db) return;
  try {
    const key = buildStoreCacheKey(storeId || "global", namespace);
    const payload = JSON.stringify(data);
    const cachedAt = Date.now();
    db.runSync(
      `INSERT INTO api_cache (cache_key, store_id, payload, cached_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(cache_key) DO UPDATE SET
         payload = excluded.payload,
         cached_at = excluded.cached_at;`,
      [key, storeId || "global", payload, cachedAt]
    );
  } catch {
    // Non-blocking cache error
  }
}

export function readCache<T>(storeId: string, namespace: string): CachedRecord<T> | null {
  const db = getDb();
  if (!db) return null;
  try {
    const key = buildStoreCacheKey(storeId || "global", namespace);
    const row = db.getFirstSync<{ payload: string; cached_at: number }>(
      `SELECT payload, cached_at FROM api_cache WHERE cache_key = ? LIMIT 1;`,
      [key]
    );
    if (!row) return null;
    return {
      data: JSON.parse(row.payload) as T,
      cachedAt: Number(row.cached_at) || Date.now(),
    };
  } catch {
    return null;
  }
}

export function clearStoreCache(storeId?: string): void {
  const db = getDb();
  if (!db) return;
  try {
    if (storeId) {
      db.runSync(`DELETE FROM api_cache WHERE store_id = ?;`, [storeId]);
    } else {
      db.runSync(`DELETE FROM api_cache;`);
    }
  } catch {
    // Ignore
  }
}

export function formatCachedTime(timestamp: number): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(timestamp).toLocaleDateString();
}
