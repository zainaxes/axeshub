"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import {
  PurseService,
  GiftCard,
  GiftCardStatus,
  LedgerEntryType,
} from "@/lib/apps/purse/service";

async function verifyInstallation(storeId?: string) {
  const { storeId: ctxStoreId, client, ctx } = await getStoreAndClient();
  const targetStoreId = storeId || ctxStoreId;
  const appService = new AppMarketService(client);
  const installed = await appService.isAppInstalled(targetStoreId, "purse");
  if (!installed) {
    throw new Error("Purse application is not installed on this store");
  }
  return { supabase: client, appService, storeId: targetStoreId, userId: ctx.userId };
}

export async function getPurseOverviewAction(storeId?: string) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new PurseService(supabase);
    const [giftCards, ledger, analytics] = await Promise.all([
      service.getGiftCards(targetStoreId, { limit: 25 }),
      service.getLedger(targetStoreId, { limit: 25 }),
      service.getPurseAnalytics(targetStoreId),
    ]);

    return {
      success: true,
      giftCards,
      ledger,
      analytics,
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function issueGiftCardAction(
  storeId: string,
  params: {
    amountCents: number;
    currency?: string;
    recipientEmail?: string | null;
    message?: string | null;
    customerId?: string | null;
    expiresAt?: string | null;
    note?: string | null;
  }
): Promise<
  | { success: true; giftCard: GiftCard; plaintextCode: string }
  | { success: false; error: string; giftCard?: undefined; plaintextCode?: undefined }
> {
  try {
    const { supabase, storeId: targetStoreId, userId } = await verifyInstallation(storeId);
    const service = new PurseService(supabase);
    const result = await service.issueGiftCard(targetStoreId, {
      ...params,
      actorId: userId,
    });
    return { success: true, giftCard: result.giftCard, plaintextCode: result.plaintextCode };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function adjustStoreCreditAction(
  storeId: string,
  params: {
    customerId: string;
    amountCents: number;
    currency?: string;
    reason: LedgerEntryType;
    note?: string | null;
    orderId?: string | null;
  }
): Promise<
  | { success: true; newBalanceCents: number; ledgerEntryId: string }
  | { success: false; error: string; newBalanceCents?: undefined; ledgerEntryId?: undefined }
> {
  try {
    const { supabase, storeId: targetStoreId, userId } = await verifyInstallation(storeId);
    const service = new PurseService(supabase);
    const result = await service.adjustStoreCredit(targetStoreId, {
      ...params,
      actorId: userId,
    });
    return { success: true, ...result };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function checkGiftCardBalanceAction(storeId: string, rawCode: string) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new PurseService(supabase);
    const balance = await service.checkGiftCardBalance(targetStoreId, rawCode);
    return { success: true, ...balance };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function redeemGiftCardAction(
  storeId: string,
  params: {
    rawCode: string;
    amountCents: number;
    currency: string;
    orderId?: string | null;
  }
) {
  try {
    const { supabase, storeId: targetStoreId, userId } = await verifyInstallation(storeId);
    const service = new PurseService(supabase);
    const result = await service.redeemGiftCard(targetStoreId, {
      ...params,
      actorId: userId,
    });
    return { success: true, ...result };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
