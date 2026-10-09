import type { SupabaseClient } from "@supabase/supabase-js";
import type { ZedToolResult } from "./types";

export interface IdempotencyCheckResult {
  isDuplicate: boolean;
  cachedResult?: ZedToolResult;
  lockAcquired: boolean;
}

/**
 * Idempotency manager preventing duplicate mutations across repeat voice/text clicks.
 */
export async function acquireIdempotencyLock(
  client: SupabaseClient,
  storeId: string,
  key: string,
  action: string
): Promise<IdempotencyCheckResult> {
  try {
    // 1. Check if key already exists
    const { data: existing } = await client
      .from("idempotency_keys")
      .select("status, response_payload")
      .eq("store_id", storeId)
      .eq("key", key)
      .maybeSingle();

    if (existing) {
      if (existing.status === "COMPLETED" && existing.response_payload) {
        return {
          isDuplicate: true,
          cachedResult: existing.response_payload as ZedToolResult,
          lockAcquired: false,
        };
      }
      if (existing.status === "PROCESSING") {
        return {
          isDuplicate: true,
          lockAcquired: false,
        };
      }
    }

    // 2. Insert new idempotency key
    const { error: insertError } = await client.from("idempotency_keys").insert({
      store_id: storeId,
      key,
      action,
      status: "PROCESSING",
    });

    if (insertError) {
      // Race condition insert conflict
      return { isDuplicate: true, lockAcquired: false };
    }

    return { isDuplicate: false, lockAcquired: true };
  } catch {
    // If idempotency table isn't accessible or errors, allow execution to avoid blocking operations
    return { isDuplicate: false, lockAcquired: true };
  }
}

export async function releaseIdempotencyLock(
  client: SupabaseClient,
  storeId: string,
  key: string,
  result: ZedToolResult
): Promise<void> {
  try {
    await client
      .from("idempotency_keys")
      .update({
        status: result.success ? "COMPLETED" : "FAILED",
        response_payload: result,
      })
      .eq("store_id", storeId)
      .eq("key", key);
  } catch (err) {
    console.error("Failed to release idempotency key lock:", err);
  }
}
