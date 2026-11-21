import { SupabaseClient } from "@supabase/supabase-js";

export type ShipmentStatus =
  | "label_created"
  | "in_transit"
  | "out_for_delivery"
  | "delivered"
  | "exception"
  | "failed_attempt";

export type EventSource = "carrier_webhook" | "merchant_manual";

export interface ShipmentItem {
  id?: string;
  shipment_id?: string;
  product_id?: string | null;
  title: string;
  quantity: number;
}

export interface TrackingEvent {
  id: string;
  shipment_id: string;
  status: ShipmentStatus;
  location?: string | null;
  message: string;
  event_time: string;
  source: EventSource;
  raw_payload?: Record<string, any> | null;
  created_at: string;
}

export interface Shipment {
  id: string;
  store_id: string;
  order_id?: string | null;
  tracking_number: string;
  carrier_name: string;
  carrier_code?: string | null;
  tracking_url?: string | null;
  status: ShipmentStatus;
  estimated_delivery_at?: string | null;
  delivered_at?: string | null;
  is_carrier_confirmed: boolean;
  recipient_city?: string | null;
  recipient_country?: string | null;
  created_at: string;
  updated_at: string;
  items?: ShipmentItem[];
  events?: TrackingEvent[];
}

export interface TraceAnalytics {
  totalShipmentsCount: number;
  inTransitCount: number;
  outForDeliveryCount: number;
  deliveredCount: number;
  exceptionCount: number;
  recentShipments: Shipment[];
}

export class TraceService {
  constructor(private supabase: SupabaseClient) {}

  /**
   * Monotonic status rank helper: prevents out-of-order webhook rewinding
   */
  static getStatusRank(status: ShipmentStatus): number {
    switch (status) {
      case "label_created":
        return 1;
      case "in_transit":
        return 2;
      case "out_for_delivery":
        return 3;
      case "delivered":
        return 4;
      case "failed_attempt":
      case "exception":
        return 2.5; // Exceptions can happen in transit or out for delivery
      default:
        return 0;
    }
  }

  /**
   * Create a new shipment with tracking number and items
   */
  async createShipment(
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
  ): Promise<Shipment> {
    const trackingNumber = params.trackingNumber.trim().toUpperCase();
    if (!trackingNumber) {
      throw new Error("Tracking number is required");
    }

    const { data: shipment, error: shipErr } = await this.supabase
      .from("shipments")
      .insert({
        store_id: storeId,
        order_id: params.orderId || null,
        tracking_number: trackingNumber,
        carrier_name: params.carrierName.trim(),
        carrier_code: params.carrierCode?.trim().toLowerCase() || null,
        tracking_url: params.trackingUrl?.trim() || null,
        status: "label_created",
        estimated_delivery_at: params.estimatedDeliveryAt || null,
        is_carrier_confirmed: false,
        recipient_city: params.recipientCity || null,
        recipient_country: params.recipientCountry || null,
      })
      .select()
      .single();

    if (shipErr) throw shipErr;

    // Insert items if provided
    if (params.items && params.items.length > 0) {
      const itemsToInsert = params.items.map((item) => ({
        store_id: storeId,
        shipment_id: shipment.id,
        product_id: item.productId || null,
        title: item.title,
        quantity: item.quantity,
      }));
      await this.supabase.from("shipment_items").insert(itemsToInsert);
    }

    // Add initial event
    await this.supabase.from("tracking_events").insert({
      store_id: storeId,
      shipment_id: shipment.id,
      status: "label_created",
      message: `Shipping label created with ${params.carrierName}. Tracking number: ${trackingNumber}`,
      event_time: new Date().toISOString(),
      source: "merchant_manual",
    });

    return (await this.getShipmentWithTimeline(storeId, shipment.id))!;
  }

  /**
   * Add a tracking milestone event with monotonic status progression guard
   */
  async addTrackingEvent(
    storeId: string,
    shipmentId: string,
    params: {
      status: ShipmentStatus;
      location?: string | null;
      message: string;
      eventTime?: string;
      source?: EventSource;
      rawPayload?: Record<string, any>;
    }
  ): Promise<{ shipment: Shipment; event: TrackingEvent; statusUpdated: boolean }> {
    const shipment = await this.getShipmentWithTimeline(storeId, shipmentId);
    if (!shipment) {
      throw new Error("Shipment not found");
    }

    const currentRank = TraceService.getStatusRank(shipment.status);
    const newRank = TraceService.getStatusRank(params.status);

    // Monotonic guard: Do NOT rewind delivered shipments back to in_transit
    const shouldUpdateStatus =
      newRank >= currentRank || params.status === "exception" || params.status === "failed_attempt";

    const nextStatus = shouldUpdateStatus ? params.status : shipment.status;
    const deliveredAt =
      params.status === "delivered" ? new Date().toISOString() : shipment.delivered_at;

    // Insert tracking event
    const { data: event, error: eventErr } = await this.supabase
      .from("tracking_events")
      .insert({
        store_id: storeId,
        shipment_id: shipmentId,
        status: params.status,
        location: params.location?.trim() || null,
        message: params.message.trim(),
        event_time: params.eventTime || new Date().toISOString(),
        source: params.source || "merchant_manual",
        raw_payload: params.rawPayload || null,
      })
      .select()
      .single();

    if (eventErr) throw eventErr;

    // Update shipment if status changed
    if (shouldUpdateStatus) {
      await this.supabase
        .from("shipments")
        .update({
          status: nextStatus,
          delivered_at: deliveredAt,
          is_carrier_confirmed: params.source === "carrier_webhook" ? true : shipment.is_carrier_confirmed,
          updated_at: new Date().toISOString(),
        })
        .eq("id", shipmentId);
    }

    const updatedShipment = await this.getShipmentWithTimeline(storeId, shipmentId);
    return {
      shipment: updatedShipment!,
      event: event as TrackingEvent,
      statusUpdated: shouldUpdateStatus,
    };
  }

  /**
   * Get shipment with full timeline and items
   */
  async getShipmentWithTimeline(storeId: string, shipmentId: string): Promise<Shipment | null> {
    const { data: shipment, error: shipErr } = await this.supabase
      .from("shipments")
      .select("*")
      .eq("store_id", storeId)
      .eq("id", shipmentId)
      .maybeSingle();

    if (shipErr || !shipment) return null;

    const [itemsRes, eventsRes] = await Promise.all([
      this.supabase.from("shipment_items").select("*").eq("shipment_id", shipmentId),
      this.supabase
        .from("tracking_events")
        .select("*")
        .eq("shipment_id", shipmentId)
        .order("event_time", { ascending: false }),
    ]);

    return {
      ...(shipment as Shipment),
      items: (itemsRes.data || []) as ShipmentItem[],
      events: (eventsRes.data || []) as TrackingEvent[],
    };
  }

  /**
   * Public storefront safe tracking inquiry by tracking number
   */
  async lookupTracking(storeId: string, trackingNumber: string): Promise<Shipment | null> {
    const { data: shipment, error } = await this.supabase
      .from("shipments")
      .select("id, tracking_number, carrier_name, carrier_code, tracking_url, status, estimated_delivery_at, delivered_at, recipient_city, recipient_country")
      .eq("store_id", storeId)
      .eq("tracking_number", trackingNumber.trim().toUpperCase())
      .maybeSingle();

    if (error || !shipment) return null;

    const { data: events } = await this.supabase
      .from("tracking_events")
      .select("id, status, location, message, event_time, source")
      .eq("shipment_id", shipment.id)
      .order("event_time", { ascending: false });

    return {
      ...(shipment as Shipment),
      events: (events || []) as TrackingEvent[],
    };
  }

  /**
   * List shipments
   */
  async getShipments(
    storeId: string,
    options?: { status?: ShipmentStatus; limit?: number }
  ): Promise<Shipment[]> {
    let query = this.supabase
      .from("shipments")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });

    if (options?.status) {
      query = query.eq("status", options.status);
    }
    if (options?.limit) {
      query = query.limit(options.limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as Shipment[];
  }

  /**
   * Analytics and operational stats
   */
  async getTraceAnalytics(storeId: string): Promise<TraceAnalytics> {
    const shipments = await this.getShipments(storeId, { limit: 100 });

    let inTransit = 0;
    let outForDelivery = 0;
    let delivered = 0;
    let exception = 0;

    for (const s of shipments) {
      if (s.status === "in_transit") inTransit++;
      else if (s.status === "out_for_delivery") outForDelivery++;
      else if (s.status === "delivered") delivered++;
      else if (s.status === "exception" || s.status === "failed_attempt") exception++;
    }

    return {
      totalShipmentsCount: shipments.length,
      inTransitCount: inTransit,
      outForDeliveryCount: outForDelivery,
      deliveredCount: delivered,
      exceptionCount: exception,
      recentShipments: shipments.slice(0, 10),
    };
  }
}
