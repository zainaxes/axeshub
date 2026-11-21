"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import {
  StackService,
  StackOffer,
  CartInputItem,
  OfferType,
  OfferStatus,
  StackOfferRule,
  StackOfferItem,
} from "@/lib/apps/stack/service";

async function verifyInstallation(storeId?: string) {
  const { storeId: ctxStoreId, client } = await getStoreAndClient();
  const targetStoreId = storeId || ctxStoreId;
  const appService = new AppMarketService(client);
  const installed = await appService.isAppInstalled(targetStoreId, "stack");
  if (!installed) {
    throw new Error("Stack application is not installed on this store");
  }
  return { supabase: client, appService, storeId: targetStoreId };
}

export async function getStackOverviewAction(storeId?: string) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new StackService(supabase);
    const [offers, analytics] = await Promise.all([
      service.getOffers(targetStoreId),
      service.getStackAnalytics(targetStoreId),
    ]);

    return {
      success: true,
      offers,
      analytics,
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function createOfferAction(
  storeId: string,
  params: {
    title: string;
    handle?: string;
    offer_type: OfferType;
    status?: OfferStatus;
    priority?: number;
    combinable?: boolean;
    min_cart_cents?: number;
    usage_limit?: number;
    rules: Array<Omit<StackOfferRule, "id" | "store_id" | "offer_id" | "created_at">>;
    items: Array<Omit<StackOfferItem, "id" | "store_id" | "offer_id" | "created_at">>;
  }
) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new StackService(supabase);
    const created = await service.createOffer(targetStoreId, params);
    return { success: true, offer: created };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function updateOfferAction(
  storeId: string,
  offerId: string,
  updates: Partial<StackOffer>
) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new StackService(supabase);
    const updated = await service.updateOffer(targetStoreId, offerId, updates);
    return { success: true, offer: updated };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function deleteOfferAction(storeId: string, offerId: string) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new StackService(supabase);
    await service.deleteOffer(targetStoreId, offerId);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function calculateCartDiscountsAction(
  storeId: string,
  cartItems: CartInputItem[]
) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new StackService(supabase);
    const calculation = await service.calculateCartDiscounts(targetStoreId, cartItems);
    return { success: true, calculation };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
