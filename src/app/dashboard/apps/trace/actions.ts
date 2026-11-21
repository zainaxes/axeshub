"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import {
  TraceService,
  Shipment,
  ShipmentStatus,
  EventSource,
} from "@/lib/apps/trace/service";

async function verifyInstallation(storeId?: string) {
  const { storeId: ctxStoreId, client, ctx } = await getStoreAndClient();
  const targetStoreId = storeId || ctxStoreId;
  const appService = new AppMarketService(client);
  const installed = await appService.isAppInstalled(targetStoreId, "trace");
  if (!installed) {
    throw new Error("Trace application is not installed on this store");
  }
  return { supabase: client, appService, storeId: targetStoreId, userId: ctx.userId };
}

export async function getTraceOverviewAction(storeId?: string) {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new TraceService(supabase);
    const [shipments, analytics] = await Promise.all([
      service.getShipments(targetStoreId, { limit: 50 }),
      service.getTraceAnalytics(targetStoreId),
    ]);

    return {
      success: true as const,
      shipments,
      analytics,
    };
  } catch (error: any) {
    return { success: false as const, error: error.message };
  }
}

export async function createShipmentAction(
  storeId: string,
  params: {
    orderId?: string | null;
    trackingNumber: string;
    carrierName: string;
    carrierCode?: string | null;
    trackingUrl?: string | null;
    estimatedDeliveryAt?: string | null;
    recipientCity?: string | null;
    recipientCountry?: string | null;
    items?: Array<{ title: string; quantity: number; productId?: string | null }>;
  }
): Promise<
  | { success: true; shipment: Shipment }
  | { success: false; error: string; shipment?: undefined }
> {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new TraceService(supabase);
    const shipment = await service.createShipment(targetStoreId, params);
    return { success: true, shipment };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function addTrackingEventAction(
  storeId: string,
  shipmentId: string,
  params: {
    status: ShipmentStatus;
    location?: string | null;
    message: string;
    eventTime?: string;
    source?: EventSource;
  }
): Promise<
  | { success: true; shipment: Shipment }
  | { success: false; error: string; shipment?: undefined }
> {
  try {
    const { supabase, storeId: targetStoreId } = await verifyInstallation(storeId);
    const service = new TraceService(supabase);
    const res = await service.addTrackingEvent(targetStoreId, shipmentId, params);
    return { success: true, shipment: res.shipment };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
