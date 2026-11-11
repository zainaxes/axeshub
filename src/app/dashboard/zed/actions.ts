"use server";

import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { createAdminClient } from "@/lib/supabase/admin";
import { zedPipeline } from "@/lib/zed/execution-pipeline";
import type { ZedExecutionContext, ZedPipelineResponse } from "@/lib/zed/types";

export interface SendZedInputParams {
  input: string;
  conversationId?: string;
  confirmationId?: string;
  confirmed?: boolean;
  choiceIndex?: number;
  overrideStoreId?: string;
}

export async function sendZedCommand(
  params: SendZedInputParams
): Promise<ZedPipelineResponse> {
  let storeCtx: {
    storeId: string;
    storeName: string;
    storeSlug: string;
    userId: string;
    userEmail: string;
    isSuperAdmin: boolean;
  } | null = null;
  let client: any = null;

  if (params.overrideStoreId) {
    const current = await getCurrentStoreContext();
    if (!current || (!current.isSuperAdmin && current.storeId !== params.overrideStoreId)) {
      return {
        status: "error",
        message: "Unauthorized: Cannot execute Zed commands against another store.",
      };
    }

    const adminClient = createAdminClient();
    const { data: store } = await adminClient
      .from("stores")
      .select("id, name, slug")
      .eq("id", params.overrideStoreId)
      .single();
    if (!store) {
      return {
        status: "error",
        message: "Target store not found for Zed execution.",
      };
    }
    storeCtx = {
      storeId: store.id,
      storeName: store.name,
      storeSlug: store.slug,
      userId: current.userId,
      userEmail: current.userEmail,
      isSuperAdmin: current.isSuperAdmin,
    };
    client = await getScopedClient(current.isSuperAdmin);
  } else {
    storeCtx = await getCurrentStoreContext();
    if (storeCtx && storeCtx.storeId) {
      client = await getScopedClient(storeCtx.isSuperAdmin);
    }
  }

  if (!storeCtx || !storeCtx.storeId || !client) {
    return {
      status: "error",
      message: "Authentication required. Please sign in to access Zed store agent.",
    };
  }

  const zedCtx: ZedExecutionContext = {
    storeId: storeCtx.storeId,
    storeName: storeCtx.storeName,
    storeSlug: storeCtx.storeSlug,
    userId: storeCtx.userId,
    userEmail: storeCtx.userEmail,
    isSuperAdmin: storeCtx.isSuperAdmin,
    conversationId: params.conversationId || `conv_${storeCtx.userId}_${storeCtx.storeId}`,
    client,
  };

  return await zedPipeline.execute({
    input: params.input,
    ctx: zedCtx,
    confirmationId: params.confirmationId,
    confirmed: params.confirmed,
    choiceIndex: params.choiceIndex,
  });
}
