import { MedusaOrder, MedusaCart, MedusaOrderStatus } from "../types";
import { createClient } from "@/lib/supabase/server";
import { MedusaProductService } from "./product-service";

export class MedusaOrderService {
  /**
   * Convert an active Medusa 2 Cart into a fulfilled / placed Order
   */
  static async completeCart(
    cart: MedusaCart,
    paymentDetails: {
      provider: string;
      transactionId?: string;
      notes?: string;
    },
    storeId: string
  ): Promise<MedusaOrder> {
    const supabase = await createClient();

    // 1. Generate Order Number / Display ID
    const displayId = Math.floor(1000 + Math.random() * 9000);
    const orderCode = `#${displayId}`;

    const shippingAddress = cart.shipping_address || {
      first_name: "Customer",
      phone: "03000000000",
      address_1: "Store Pickup",
      city: "Karachi",
      country_code: "pk",
    };

    // 2. Persist to Supabase Database
    const { data: orderRecord, error } = await supabase
      .from("orders")
      .insert({
        store_id: storeId,
        order_number: orderCode,
        customer_name: `${shippingAddress.first_name} ${shippingAddress.last_name || ""}`.trim(),
        customer_phone: shippingAddress.phone,
        customer_email: cart.email || `${shippingAddress.phone}@zainaxes.customer`,
        shipping_address: `${shippingAddress.address_1}, ${shippingAddress.city}`,
        city: shippingAddress.city,
        status: "needs_packing", // Initial status for warehouse
        subtotal: cart.subtotal,
        discount_amount: cart.discount_total,
        shipping_fee: cart.shipping_total,
        total_price: cart.total,
        payment_method: paymentDetails.provider,
        payment_status: paymentDetails.provider === "cod" ? "pending" : "authorized",
        fulfillment_status: "not_fulfilled",
        notes: paymentDetails.notes || "",
        metadata: {
          cart_id: cart.id,
          promotions: cart.promotions,
          transaction_id: paymentDetails.transactionId,
        },
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to place Medusa order: ${error.message}`);
    }

    // 3. Insert Line Items & Auto-Deduct Inventory
    if (cart.items.length > 0) {
      const orderItems = cart.items.map((it) => ({
        order_id: orderRecord.id,
        product_id: it.product_id,
        product_name: it.title,
        variant_name: it.variant_title || "Standard",
        price: it.unit_price,
        quantity: it.quantity,
        line_total: it.total,
        image_url: it.thumbnail,
      }));

      await supabase.from("order_items").insert(orderItems);

      // Decrement product inventory quantities
      for (const item of cart.items) {
        try {
          await MedusaProductService.updateStock(item.product_id, -item.quantity);
        } catch (stockErr) {
          console.warn(`[Inventory] Failed to auto-deduct stock for ${item.product_id}:`, stockErr);
        }
      }
    }

    return {
      id: orderRecord.id,
      display_id: displayId,
      status: "pending",
      fulfillment_status: "not_fulfilled",
      payment_status: paymentDetails.provider === "cod" ? "not_paid" : "authorized",
      currency_code: cart.currency_code,
      email: cart.email || "",
      items: cart.items,
      shipping_address: shippingAddress,
      shipping_methods: cart.shipping_methods,
      subtotal: cart.subtotal,
      discount_total: cart.discount_total,
      shipping_total: cart.shipping_total,
      tax_total: cart.tax_total,
      total: cart.total,
      paid_total: paymentDetails.provider === "cod" ? 0 : cart.total,
      refunded_total: 0,
      created_at: orderRecord.created_at,
      updated_at: orderRecord.created_at,
    };
  }

  /**
   * Create a Draft Order (for WhatsApp / merchant phone inquiries)
   */
  static async createDraftOrder(
    storeId: string,
    customer: { name: string; phone: string; address?: string; city?: string },
    items: { productId: string; quantity: number; price: number; name: string }[]
  ): Promise<MedusaOrder> {
    const supabase = await createClient();
    const displayId = Math.floor(1000 + Math.random() * 9000);
    const orderCode = `DRAFT-${displayId}`;

    const subtotal = items.reduce((sum, it) => sum + it.price * it.quantity, 0);
    const shippingFee = 250;
    const total = subtotal + shippingFee;

    const { data: draft, error } = await supabase
      .from("orders")
      .insert({
        store_id: storeId,
        order_number: orderCode,
        customer_name: customer.name,
        customer_phone: customer.phone,
        shipping_address: customer.address || "Pending Address",
        city: customer.city || "Karachi",
        status: "pending",
        subtotal,
        shipping_fee: shippingFee,
        total_price: total,
        payment_method: "whatsapp_draft",
        payment_status: "pending",
        is_draft: true,
      })
      .select()
      .single();

    if (error) throw error;

    if (items.length > 0) {
      await supabase.from("order_items").insert(
        items.map((it) => ({
          order_id: draft.id,
          product_id: it.productId,
          product_name: it.name,
          price: it.price,
          quantity: it.quantity,
          line_total: it.price * it.quantity,
        }))
      );
    }

    return {
      id: draft.id,
      display_id: displayId,
      status: "pending",
      fulfillment_status: "not_fulfilled",
      payment_status: "not_paid",
      currency_code: "pkr",
      email: `${customer.phone}@draft.customer`,
      items: [],
      shipping_address: {
        first_name: customer.name,
        phone: customer.phone,
        address_1: customer.address || "",
        city: customer.city || "Karachi",
        country_code: "pk",
      },
      shipping_methods: [],
      subtotal,
      discount_total: 0,
      shipping_total: shippingFee,
      tax_total: 0,
      total,
      paid_total: 0,
      refunded_total: 0,
      is_draft: true,
      created_at: draft.created_at,
      updated_at: draft.created_at,
    };
  }

  /**
   * Update order status
   */
  static async updateStatus(orderId: string, status: MedusaOrderStatus): Promise<void> {
    const supabase = await createClient();
    await supabase.from("orders").update({ status }).eq("id", orderId);
  }
}
