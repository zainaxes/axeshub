import { CurrencyEngine } from "@/lib/commerce/currency";
import type { CourierProvider, ShipmentBookingRequest, ShipmentBookingResponse } from "./types";

/**
 * Axes Hub Unified Courier Logistics Engine
 * Connects directly to configured carrier APIs or accepts explicit manual AWB tracking numbers.
 */
export class CourierLogisticsService {
  static getTrackingUrl(provider: CourierProvider, trackingNumber: string): string {
    const cleanNumber = trackingNumber.trim();
    switch (provider) {
      case "trax":
        return `https://trax.pk/tracking?cn=${encodeURIComponent(cleanNumber)}`;
      case "postex":
        return `https://postex.pk/tracking?cn=${encodeURIComponent(cleanNumber)}`;
      case "leopards":
        return `https://leopardscourier.com/leopards-tracking/?track_numbers=${encodeURIComponent(cleanNumber)}`;
      case "tcs":
        return `https://www.tcsexpress.com/tracking?consignmentNo=${encodeURIComponent(cleanNumber)}`;
      default:
        return "";
    }
  }

  static async bookShipment(req: ShipmentBookingRequest): Promise<ShipmentBookingResponse> {
    const provider: CourierProvider = req.provider || "trax";

    if (req.manualTrackingNumber && req.manualTrackingNumber.trim()) {
      const tracking = req.manualTrackingNumber.trim();
      return {
        success: true,
        provider,
        trackingNumber: tracking,
        courierBookingId: tracking,
        trackingUrl: this.getTrackingUrl(provider, tracking),
        message: `Manual AWB ${tracking} recorded for ${provider.toUpperCase()}`,
      };
    }

    const traxKey = process.env.TRAX_API_KEY;
    const postexKey = process.env.POSTEX_API_KEY;

    if (provider === "trax") {
      if (!traxKey) {
        return {
          success: false,
          provider,
          trackingNumber: "",
          trackingUrl: "",
          message: "Trax API credentials are not configured.",
          error: "TRAX_API_KEY is not configured. Add credentials or enter a manual tracking number.",
        };
      }
      try {
        const traxRes = await fetch("https://sonic.trax.pk/api/v1/shipment/create_rfq", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${traxKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            service_type_id: 1,
            pickup_address_id: process.env.TRAX_PICKUP_ID || "1",
            information_display: "yes",
            consignee_name: req.customerName,
            consignee_phone_number_1: req.customerPhone,
            consignee_address: req.shippingAddress,
            destination_city_id: req.city,
            order_id: req.orderCode,
            item_product_type_id: 1,
            item_description: req.itemDescription || "Retail Goods",
            item_quantity: req.pieces || 1,
            item_price: req.codAmount,
            charges_mode: "cod",
            special_instructions: req.remarks || "Handle with care",
          }),
        });

        const data = await traxRes.json().catch(() => ({}));
        if (traxRes.ok && data.status === 0 && data.tracking_number) {
          return {
            success: true,
            provider: "trax",
            trackingNumber: String(data.tracking_number),
            courierBookingId: String(data.tracking_number),
            trackingUrl: this.getTrackingUrl("trax", String(data.tracking_number)),
            message: "Consignment created successfully on Trax Sonic API",
            rawResponse: data,
          };
        }
        return {
          success: false,
          provider,
          trackingNumber: "",
          trackingUrl: "",
          message: data?.message || "Trax API rejected consignment booking.",
          error: data?.message || `Trax API error (${traxRes.status}). Enter a manual tracking number if booked offline.`,
          rawResponse: data,
        };
      } catch (err: any) {
        return {
          success: false,
          provider,
          trackingNumber: "",
          trackingUrl: "",
          message: "Unable to reach Trax courier API.",
          error: err?.message || "Network error contacting Trax API.",
        };
      }
    }

    if (provider === "postex") {
      if (!postexKey) {
        return {
          success: false,
          provider,
          trackingNumber: "",
          trackingUrl: "",
          message: "PostEx API credentials are not configured.",
          error: "POSTEX_API_KEY is not configured. Add credentials or enter a manual tracking number.",
        };
      }
      try {
        const postexRes = await fetch("https://api.postex.pk/services/integration/api/order/v1/create-order", {
          method: "POST",
          headers: {
            token: postexKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            cityName: req.city,
            customerName: req.customerName,
            customerPhone: req.customerPhone,
            deliveryAddress: req.shippingAddress,
            invoicePayment: req.codAmount,
            orderDetail: req.itemDescription || "Retail Goods",
            orderRefNumber: req.orderCode,
            items: req.pieces || 1,
          }),
        });

        const pData = await postexRes.json().catch(() => ({}));
        if (postexRes.ok && pData.statusCode === "200" && pData.dist?.trackingNumber) {
          const tNum = String(pData.dist.trackingNumber);
          return {
            success: true,
            provider: "postex",
            trackingNumber: tNum,
            courierBookingId: tNum,
            trackingUrl: this.getTrackingUrl("postex", tNum),
            message: "Consignment created successfully on PostEx API",
            rawResponse: pData,
          };
        }
        return {
          success: false,
          provider,
          trackingNumber: "",
          trackingUrl: "",
          message: pData?.statusMessage || "PostEx API rejected booking.",
          error: pData?.statusMessage || `PostEx API error (${postexRes.status}). Enter a manual tracking number if booked offline.`,
          rawResponse: pData,
        };
      } catch (err: any) {
        return {
          success: false,
          provider,
          trackingNumber: "",
          trackingUrl: "",
          message: "Unable to reach PostEx courier API.",
          error: err?.message || "Network error contacting PostEx API.",
        };
      }
    }

    return {
      success: false,
      provider,
      trackingNumber: "",
      trackingUrl: "",
      message: `${provider.toUpperCase()} requires a manual tracking number.`,
      error: `Direct API booking is not available for ${provider.toUpperCase()}. Provide the manual AWB tracking number from your carrier portal.`,
    };
  }

  static generateDispatchedWhatsAppUrl(params: {
    customerName: string;
    customerPhone: string;
    orderCode: string;
    storeName: string;
    courierName: string;
    trackingNumber: string;
    totalAmount: number;
    currency?: string;
  }): string {
    const rawPhone = params.customerPhone.replace(/\D/g, "");
    const formattedPhone = rawPhone.startsWith("0") ? "92" + rawPhone.slice(1) : rawPhone;
    const lowerCourier = params.courierName.toLowerCase();
    const provider: CourierProvider = lowerCourier.includes("postex")
      ? "postex"
      : lowerCourier.includes("leopard")
        ? "leopards"
        : lowerCourier.includes("tcs")
          ? "tcs"
          : lowerCourier.includes("trax")
            ? "trax"
            : "manual";
    const trackingUrl = this.getTrackingUrl(provider, params.trackingNumber);
    const amountFormatted = CurrencyEngine.formatMoney(
      params.totalAmount,
      params.currency || "PKR",
      { showCurrencyCode: true }
    );

    const message = [
      `Hi ${params.customerName},`,
      ``,
      `Your order *${params.orderCode}* from *${params.storeName}* has been dispatched.`,
      ``,
      `Courier: ${params.courierName.toUpperCase()}`,
      `Tracking ID: ${params.trackingNumber}`,
      `Order Total: ${amountFormatted}`,
      trackingUrl ? `Tracking Link: ${trackingUrl}` : null,
      ``,
      `Thank you for shopping with ${params.storeName}.`,
    ]
      .filter((line) => line !== null)
      .join("\n");

    return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`;
  }
}
