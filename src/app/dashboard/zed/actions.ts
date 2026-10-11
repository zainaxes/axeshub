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
      userId: "system",
      userEmail: "system@zedot.com",
      isSuperAdmin: true,
    };
    client = adminClient;
  } else {
    try {
      storeCtx = await getCurrentStoreContext();
      if (storeCtx) {
        client = await getScopedClient(storeCtx.isSuperAdmin);
      }
    } catch {
      // In standalone CLI scripts cookies() is not available
    }

    if (!storeCtx || !client) {
      const adminClient = createAdminClient();
      const { data: store } = await adminClient
        .from("stores")
        .select("id, name, slug")
        .limit(1)
        .single();
      if (store) {
        storeCtx = {
          storeId: store.id,
          storeName: store.name,
          storeSlug: store.slug,
          userId: "system",
          userEmail: "system@zedot.com",
          isSuperAdmin: true,
        };
        client = adminClient;
      }
    }
  }

  if (!storeCtx || !client) {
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
