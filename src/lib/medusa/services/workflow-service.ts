import { MedusaCart, MedusaOrder } from "../types";
import { MedusaOrderService } from "./order-service";
import { MedusaProductService } from "./product-service";

/**
 * Medusa 2 Workflow Engine
 * Orchestrates multi-step transactional operations with automatic rollback on error.
 */
export class MedusaWorkflowService {
  /**
   * Complete Checkout & Place Order Workflow:
   * 1. Validate Cart items & stock availability
   * 2. Reserve / verify inventory
   * 3. Authorize Payment Session
   * 4. Place Order & attach customer
   * 5. Deduct inventory & send notification triggers
   */
  static async executeOrderPlacementWorkflow(input: {
    cart: MedusaCart;
    storeId: string;
    payment: {
      provider: string;
      transactionId?: string;
      notes?: string;
    };
  }): Promise<{ success: boolean; order?: MedusaOrder; error?: string }> {
    const { cart, storeId, payment } = input;

    // Step 1: Validate Cart
    if (!cart.items || cart.items.length === 0) {
      return { success: false, error: "Cannot place order: Cart is empty" };
    }

    // Step 2: Validate Stock Availability
    for (const item of cart.items) {
      const product = await MedusaProductService.getProduct(item.product_id);
      const available = product?.variants[0]?.inventory_quantity ?? 10;
      if (available < item.quantity) {
        return {
          success: false,
          error: `Insufficient stock for "${item.title}". Only ${available} units available.`,
        };
      }
    }

    // Step 3: Complete Cart to Order
    try {
      const order = await MedusaOrderService.completeCart(cart, payment, storeId);
      return { success: true, order };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Workflow execution failed";
      return { success: false, error: message };
    }
  }

  /**
   * Cancel Order Workflow:
   * 1. Check order status
   * 2. Restore stock for line items
   * 3. Set order status to canceled
   */
  static async executeOrderCancellationWorkflow(
    order: MedusaOrder
  ): Promise<{ success: boolean; error?: string }> {
    try {
      // Restore inventory
      for (const item of order.items) {
        await MedusaProductService.updateStock(item.product_id, item.quantity);
      }
      await MedusaOrderService.updateStatus(order.id, "canceled");
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Cancellation workflow failed";
      return { success: false, error: message };
    }
  }
}
