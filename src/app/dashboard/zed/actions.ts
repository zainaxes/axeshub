"use server";

import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { zedPipeline } from "@/lib/zed/execution-pipeline";
import type { ZedExecutionContext, ZedPipelineResponse } from "@/lib/zed/types";

export interface SendZedInputParams {
  input: string;
  conversationId?: string;
  confirmationId?: string;
  confirmed?: boolean;
  choiceIndex?: number;
}

export async function sendZedCommand(
  params: SendZedInputParams
): Promise<ZedPipelineResponse> {
  const storeCtx = await getCurrentStoreContext();
  if (!storeCtx) {
    return {
      status: "error",
      message: "Authentication required. Please sign in to access Zed store agent.",
    };
  }

  const client = await getScopedClient(storeCtx.isSuperAdmin);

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
