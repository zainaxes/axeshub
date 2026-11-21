"use server";

import { getStoreAndClient } from "@/lib/current-store";
import {
  FindAppService,
  SearchRuleRecord,
  SearchSynonymRecord,
  SearchExecutionResult,
} from "@/lib/apps/find/service";
import { revalidatePath } from "next/cache";

export interface FindDashboardState {
  synonyms: SearchSynonymRecord[];
  rules: SearchRuleRecord[];
  analytics: {
    totalSearches: number;
    zeroResultCount: number;
    topTerms: Array<{ query: string; count: number; lastSearched: string }>;
    zeroResultTerms: Array<{ query: string; count: number; lastSearched: string }>;
  };
  products: Array<{ id: string; name: string; slug: string; sale_price: number }>;
}

export async function getFindDashboardDataAction(): Promise<FindDashboardState> {
  const { storeId, client } = await getStoreAndClient();
  const service = new FindAppService(client);

  const [synonyms, rules, analytics, productsRes] = await Promise.all([
    service.listSynonyms(storeId),
    service.listRules(storeId),
    service.getSearchAnalytics(storeId),
    client.from("products").select("id, name, slug, sale_price").eq("store_id", storeId).order("name", { ascending: true }),
  ]);

  return {
    synonyms,
    rules,
    analytics,
    products: productsRes.data || [],
  };
}

export async function testSearchAction(
  query: string,
  filters?: { category?: string; minPrice?: number; maxPrice?: number; sortBy?: any }
): Promise<SearchExecutionResult> {
  const { storeId, client } = await getStoreAndClient();
  const service = new FindAppService(client);
  return await service.executeSearch(storeId, query, filters);
}

export async function saveSynonymGroupAction(terms: string[]): Promise<{ success: boolean; message: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const service = new FindAppService(client);

    await service.saveSynonymGroup(storeId, terms);
    revalidatePath("/dashboard/apps/find");
    return { success: true, message: "Synonym group saved successfully." };
  } catch (error: any) {
    return { success: false, message: error?.message || "Failed to save synonym group." };
  }
}

export async function deleteSynonymGroupAction(id: string): Promise<{ success: boolean; message: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const service = new FindAppService(client);

    await service.deleteSynonymGroup(storeId, id);
    revalidatePath("/dashboard/apps/find");
    return { success: true, message: "Synonym group deleted successfully." };
  } catch (error: any) {
    return { success: false, message: error?.message || "Failed to delete synonym group." };
  }
}

export async function saveRuleAction(params: {
  queryTerm: string;
  ruleType: "pin" | "hide" | "redirect";
  targetId: string;
}): Promise<{ success: boolean; message: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const service = new FindAppService(client);

    await service.saveRule(storeId, params);
    revalidatePath("/dashboard/apps/find");
    return { success: true, message: "Search merchandising rule saved." };
  } catch (error: any) {
    return { success: false, message: error?.message || "Failed to save search rule." };
  }
}

export async function deleteRuleAction(id: string): Promise<{ success: boolean; message: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const service = new FindAppService(client);

    await service.deleteRule(storeId, id);
    revalidatePath("/dashboard/apps/find");
    return { success: true, message: "Search rule removed." };
  } catch (error: any) {
    return { success: false, message: error?.message || "Failed to delete rule." };
  }
}
