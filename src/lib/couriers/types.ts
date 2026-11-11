/**
 * Axes Hub Unified Courier Logistics Types
 * Supports automated 1-Click Airway Bill (AWB) generation across major carriers.
 */

export type CourierProvider = "trax" | "postex" | "leopards" | "tcs" | "manual";

export interface ShipmentBookingRequest {
  orderId: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  codAmount: number;
  pieces?: number;
  weightKg?: number;
  itemDescription?: string;
  remarks?: string;
  provider?: CourierProvider;
  manualTrackingNumber?: string;
}

export interface ShipmentBookingResponse {
  success: boolean;
  provider: CourierProvider;
  trackingNumber: string;
  courierBookingId?: string;
  trackingUrl: string;
  labelUrl?: string;
  message: string;
  rawResponse?: Record<string, unknown>;
  error?: string;
}

export interface CourierConfig {
  provider: CourierProvider;
  apiKey?: string;
  apiSecret?: string;
  accountNumber?: string;
  testMode?: boolean;
}
