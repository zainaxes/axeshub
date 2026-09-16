"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { verifySuperAdmin } from "@/app/dashboard/admin/stores/actions";
import { revalidatePath } from "next/cache";
import { StoreError, StoreErrorSeverity } from "@/lib/types";

export interface ErrorStats {
  total24h: number;
  criticalCount: number;
  unresolvedCount: number;
  affectedStoresCount: number;
  healthScore: number;
}

export async function getStoreErrors(filters?: {
  storeSlug?: string;
  severity?: string;
  unresolvedOnly?: boolean;
}): Promise<{
  errors: StoreError[];
  stats: ErrorStats;
  stores: { id: string; name: string; slug: string }[];
  error?: string;
}> {
  const { isSuperAdmin } = await verifySuperAdmin();
  if (!isSuperAdmin) {
    return { errors: [], stats: { total24h: 0, criticalCount: 0, unresolvedCount: 0, affectedStoresCount: 0, healthScore: 100 }, stores: [], error: "Unauthorized" };
  }

  const supabase = createAdminClient();

  // Fetch all stores for filter dropdown
  const { data: storesData } = await supabase
    .from("stores")
    .select("id, name, slug")
    .order("name", { ascending: true });

  const stores = storesData || [];
  const storeMap = new Map<string, string>();
  stores.forEach((s) => storeMap.set(s.id, s.name));

  // Build query
  let query = supabase
    .from("store_errors")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (filters?.storeSlug && filters.storeSlug !== "all") {
    query = query.eq("store_slug", filters.storeSlug);
  }

  if (filters?.severity && filters.severity !== "all") {
    query = query.eq("severity", filters.severity);
  }

  if (filters?.unresolvedOnly) {
    query = query.eq("is_resolved", false);
  }

  const { data: errorsData, error: queryErr } = await query;
  if (queryErr) {
    console.error("Fetch errors error:", queryErr);
    return { errors: [], stats: { total24h: 0, criticalCount: 0, unresolvedCount: 0, affectedStoresCount: 0, healthScore: 100 }, stores, error: queryErr.message };
  }

  const errors: StoreError[] = (errorsData || []).map((err: any) => ({
    ...err,
    store_name: err.store_id ? storeMap.get(err.store_id) || err.store_slug : err.store_slug,
  }));

  // Calculate 24h statistics
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const recentErrors = errors.filter((e) => e.created_at >= dayAgo);
  const criticalCount = recentErrors.filter((e) => e.severity === "critical" && !e.is_resolved).length;
  const unresolvedCount = errors.filter((e) => !e.is_resolved).length;
  const affectedStoresSet = new Set(recentErrors.map((e) => e.store_slug));

  // Health Score: 100 minus penalty per unresolved error
  const penalty = Math.min(100, criticalCount * 15 + unresolvedCount * 2);
  const healthScore = Math.max(0, 100 - penalty);

  return {
    errors,
    stats: {
      total24h: recentErrors.length,
      criticalCount,
      unresolvedCount,
      affectedStoresCount: affectedStoresSet.size,
      healthScore,
    },
    stores,
  };
}

export async function resolveStoreError(errorId: string): Promise<{ success: boolean; error?: string }> {
  const { isSuperAdmin } = await verifySuperAdmin();
  if (!isSuperAdmin) return { success: false, error: "Unauthorized" };

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("store_errors")
    .update({
      is_resolved: true,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", errorId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/admin/errors");
  return { success: true };
}

export async function resolveAllStoreErrors(storeSlug?: string): Promise<{ success: boolean; error?: string }> {
  const { isSuperAdmin } = await verifySuperAdmin();
  if (!isSuperAdmin) return { success: false, error: "Unauthorized" };

  const supabase = createAdminClient();
  let query = supabase
    .from("store_errors")
    .update({
      is_resolved: true,
      resolved_at: new Date().toISOString(),
    })
    .eq("is_resolved", false);

  if (storeSlug && storeSlug !== "all") {
    query = query.eq("store_slug", storeSlug);
  }

  const { error } = await query;
  if (error) return { success: false, error: error.message };

  revalidatePath("/dashboard/admin/errors");
  return { success: true };
}
