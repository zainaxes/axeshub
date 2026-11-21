"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import {
  PingService,
  ChatConversation,
  ChatMessage,
  ChatConfig,
  CannedResponse,
} from "@/lib/apps/ping/service";

async function verifyInstallation(storeId?: string) {
  const { storeId: ctxStoreId, client, ctx } = await getStoreAndClient();
  const targetStoreId = storeId || ctxStoreId;
  const appService = new AppMarketService(client);
  const installed = await appService.isAppInstalled(targetStoreId, "ping");
  if (!installed) {
    throw new Error("Ping application is not installed on this store");
  }
  return { supabase: client, appService, storeId: targetStoreId, userId: ctx.userId };
}

export async function getPingOverviewAction(storeId?: string) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new PingService(supabase);
    const [config, analytics, canned] = await Promise.all([
      service.getOrCreateChatConfig(targetStoreId),
      service.getPingAnalytics(targetStoreId),
      service.getCannedResponses(targetStoreId),
    ]);

    return {
      success: true as const,
      config,
      analytics,
      canned,
    };
  } catch (error: any) {
    return { success: false as const, error: error.message };
  }
}

export async function sendAgentMessageAction(
  storeId: string,
  conversationId: string,
  content: string
): Promise<
  | { success: true; message: ChatMessage }
  | { success: false; error: string; message?: undefined }
> {
  try {
    const { supabase, storeId: targetStoreId, userId } = await verifyInstallation(storeId);
    const service = new PingService(supabase);
    const message = await service.sendAgentMessage(targetStoreId, {
      conversationId,
      agentId: userId,
      content,
    });
    return { success: true, message };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function closeConversationAction(
  storeId: string,
  conversationId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new PingService(supabase);
    await service.closeConversation(targetStoreId, conversationId);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getConversationDetailsAction(
  storeId: string,
  conversationId: string
): Promise<
  | { success: true; conversation: ChatConversation }
  | { success: false; error: string; conversation?: undefined }
> {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new PingService(supabase);
    const conversation = await service.getConversationWithMessages(targetStoreId, conversationId);
    if (!conversation) {
      return { success: false, error: "Conversation not found" };
    }
    return { success: true, conversation };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function updateChatConfigAction(
  storeId: string,
  params: Partial<Omit<ChatConfig, "id" | "store_id" | "created_at" | "updated_at">>
): Promise<
  | { success: true; config: ChatConfig }
  | { success: false; error: string; config?: undefined }
> {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new PingService(supabase);
    const config = await service.updateChatConfig(targetStoreId, params);
    return { success: true, config };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function createCannedResponseAction(
  storeId: string,
  params: { shortcut: string; title: string; content: string }
): Promise<
  | { success: true; canned: CannedResponse }
  | { success: false; error: string; canned?: undefined }
> {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new PingService(supabase);
    const canned = await service.createCannedResponse(targetStoreId, params);
    return { success: true, canned };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
