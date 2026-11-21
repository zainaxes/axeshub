"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { KeepsService } from "@/lib/apps/keeps/service";

async function verifyInstallation(storeId?: string) {
  const { storeId: ctxStoreId, client } = await getStoreAndClient();
  const targetStoreId = storeId || ctxStoreId;
  const appService = new AppMarketService(client);
  const installed = await appService.isAppInstalled(targetStoreId, "keeps");
  if (!installed) {
    throw new Error("Keeps application is not installed on this store");
  }
  return { supabase: client, appService, storeId: targetStoreId };
}

export async function getKeepsOverviewAction(storeId: string) {
  try {
    const { supabase } = await verifyInstallation(storeId);
    const service = new KeepsService(supabase);
    const analytics = await service.getWishlistAnalytics(storeId);
    return { success: true, analytics };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getWishlistItemsAction(
  storeId: string,
  identifier: { customerId?: string; guestToken?: string }
) {
  try {
    const { supabase } = await verifyInstallation(storeId);
    const service = new KeepsService(supabase);
    const list = await service.getOrCreateDefaultWishlist(storeId, identifier);
    const data = await service.getWishlistWithItems(storeId, list.id);
    return { success: true, ...data };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function saveToWishlistAction(
  storeId: string,
  params: {
    customerId?: string;
    guestToken?: string;
    productId: string;
    variantId?: string | null;
    unitPriceCents?: number;
    currency?: string;
    note?: string;
  }
) {
  try {
    const { supabase } = await verifyInstallation(storeId);
    const service = new KeepsService(supabase);
    const list = await service.getOrCreateDefaultWishlist(storeId, {
      customerId: params.customerId,
      guestToken: params.guestToken,
    });

    const item = await service.addItem(storeId, {
      wishlistId: list.id,
      productId: params.productId,
      variantId: params.variantId,
      unitPriceCents: params.unitPriceCents,
      currency: params.currency,
      note: params.note,
      actorType: params.customerId ? "customer" : "guest",
    });

    return { success: true, item };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function removeFromWishlistAction(
  storeId: string,
  params: {
    wishlistId: string;
    itemId: string;
    customerId?: string;
  }
) {
  try {
    const { supabase } = await verifyInstallation(storeId);
    const service = new KeepsService(supabase);
    await service.removeItem(storeId, {
      wishlistId: params.wishlistId,
      itemId: params.itemId,
      actorType: params.customerId ? "customer" : "guest",
    });
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function createShareLinkAction(
  storeId: string,
  wishlistId: string,
  expiresInDays = 30
) {
  try {
    const { supabase } = await verifyInstallation(storeId);
    const service = new KeepsService(supabase);
    const shareToken = await service.createShareToken(
      storeId,
      wishlistId,
      expiresInDays
    );
    return { success: true, shareToken };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function mergeGuestWishlistAction(
  storeId: string,
  guestToken: string,
  customerId: string
) {
  try {
    const { supabase } = await verifyInstallation(storeId);
    const service = new KeepsService(supabase);
    const result = await service.mergeGuestWishlist(
      storeId,
      guestToken,
      customerId
    );
    return { success: true, ...result };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
