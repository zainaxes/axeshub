import { SupabaseClient } from "@supabase/supabase-js";

export interface CheckoutHoldItem {
  productId: string;
  variantId?: string | null;
  productName: string;
  quantity: number;
}

export interface InventoryHoldResult {
  success: boolean;
  expiresAt?: string;
  holdCount?: number;
  error?: string;
  availableQuantity?: number;
  productId?: string;
  variantId?: string;
}

export interface CommitOrderPayload {
  customerName: string;
  customerPhone?: string | null;
  customerEmail?: string | null;
  shippingAddress: string;
  city: string;
  province?: string | null;
  postalCode?: string | null;
  orderNotes?: string | null;
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  tipAmount?: number;
  totalPrice: number;
  paymentMethod: string;
  paymentStatus?: string;
  fulfillmentStatus?: string;
  couponCode?: string | null;
  customerProfileId?: string | null;
  requiresApproval?: boolean;
  manualPaymentApproved?: boolean;
}

export interface OrderItemDetail {
  productId: string;
  variantId?: string | null;
  productName: string;
  variantName?: string | null;
  price: number;
  quantity: number;
  imageUrl?: string | null;
  lineTotal: number;
  stockTrackingEnabled?: boolean;
}

export interface CommitOrderResult {
  success: boolean;
  orderId?: string;
  orderNumber?: number;
  orderCode?: string;
  totalPrice?: number;
  error?: string;
}

/**
 * SHOPIFY-GRADE HIGH-CONCURRENCY CHECKOUT COORDINATOR
 * 
 * Orchestrates multi-item inventory reservations, fair checkout holds,
 * and single-transaction ACID order commits without application-level race conditions.
 */
export class CheckoutEngine {
  /**
   * Acquires a pessimistic inventory reservation hold for a cart.
   * Locks the relevant product and variant rows at the PostgreSQL database level
   * in deterministic ID order to eliminate deadlocks and overselling.
   */
  static async acquireHold(
    supabase: SupabaseClient,
    storeId: string,
    cartId: string | null,
    items: CheckoutHoldItem[],
    holdSeconds: number = 900 // 15 minutes TTL
  ): Promise<InventoryHoldResult> {
    try {
      const { data, error } = await supabase.rpc(
        "rpc_acquire_checkout_inventory_hold",
        {
          p_store_id: storeId,
          p_cart_id: cartId,
          p_items: items,
          p_hold_seconds: holdSeconds,
        }
      );

      if (error) {
        console.error("rpc_acquire_checkout_inventory_hold error:", error);
        return { success: false, error: error.message };
      }

      return data as InventoryHoldResult;
    } catch (err: any) {
      console.error("CheckoutEngine.acquireHold exception:", err);
      return { success: false, error: err.message || "Failed to reserve inventory hold." };
    }
  }

  /**
   * Atomically commits the checkout order, creates line items, decrements actual inventory,
   * stamps outbox events, and advances order number counters in ONE ACID transaction.
   */
  static async commitOrder(
    supabase: SupabaseClient,
    storeId: string,
    cartId: string | null,
    orderPayload: CommitOrderPayload,
    items: OrderItemDetail[],
    idempotencyKey?: string
  ): Promise<CommitOrderResult> {
    try {
      const { data, error } = await supabase.rpc(
        "rpc_commit_checkout_order",
        {
          p_store_id: storeId,
          p_cart_id: cartId,
          p_order_payload: orderPayload,
          p_items: items,
          p_idempotency_key: idempotencyKey || null,
        }
      );

      if (error) {
        console.error("rpc_commit_checkout_order error:", error);
        return { success: false, error: error.message };
      }

      return data as CommitOrderResult;
    } catch (err: any) {
      console.error("CheckoutEngine.commitOrder exception:", err);
      return { success: false, error: err.message || "Failed to commit order transaction." };
    }
  }
}
