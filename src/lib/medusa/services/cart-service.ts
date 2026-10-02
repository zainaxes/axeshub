import { MedusaCart, MedusaCartItem, MedusaAddress, MedusaShippingMethod } from "../types";
import { MedusaProductService } from "./product-service";

/**
 * In-memory / session cart cache with state management
 * Conforms to Medusa 2 Cart Module specification.
 */
const cartStore = new Map<string, MedusaCart>();

export class MedusaCartService {
  /**
   * Create or initialize a new Medusa 2 Cart
   */
  static async createCart(params?: {
    region_id?: string;
    currency_code?: string;
    sales_channel_id?: string;
  }): Promise<MedusaCart> {
    const id = `cart_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const newCart: MedusaCart = {
      id,
      region_id: params?.region_id || "reg_pk",
      currency_code: params?.currency_code || "pkr",
      sales_channel_id: params?.sales_channel_id || "sc_storefront",
      items: [],
      shipping_methods: [],
      subtotal: 0,
      discount_total: 0,
      shipping_total: 250, // Default Pakistan delivery fee
      tax_total: 0,
      total: 250,
      promotions: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    cartStore.set(id, newCart);
    return newCart;
  }

  /**
   * Retrieve an existing cart by ID
   */
  static async getCart(cartId: string): Promise<MedusaCart | null> {
    return cartStore.get(cartId) || null;
  }

  /**
   * Add a line item to the cart
   */
  static async addLineItem(
    cartId: string,
    item: {
      productId: string;
      variantId?: string;
      quantity: number;
      customPrice?: number;
    }
  ): Promise<MedusaCart> {
    let cart = await this.getCart(cartId);
    if (!cart) {
      cart = await this.createCart();
    }

    const product = await MedusaProductService.getProduct(item.productId);
    const variant = product?.variants.find((v) => v.id === item.variantId) || product?.variants[0];
    const unitPrice = item.customPrice ?? (variant?.prices[0]?.amount || 0);

    const existingIndex = cart.items.findIndex(
      (it) => it.product_id === item.productId && it.variant_id === (item.variantId || variant?.id)
    );

    if (existingIndex > -1) {
      cart.items[existingIndex].quantity += item.quantity;
      cart.items[existingIndex].subtotal = cart.items[existingIndex].quantity * unitPrice;
      cart.items[existingIndex].total = cart.items[existingIndex].subtotal;
    } else {
      const lineItem: MedusaCartItem = {
        id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        cart_id: cart.id,
        product_id: item.productId,
        variant_id: item.variantId || variant?.id || "default",
        title: product?.title || "Item",
        variant_title: variant?.title,
        thumbnail: product?.thumbnail,
        quantity: item.quantity,
        unit_price: unitPrice,
        subtotal: unitPrice * item.quantity,
        discount_total: 0,
        total: unitPrice * item.quantity,
      };
      cart.items.push(lineItem);
    }

    this.recalculateCartTotals(cart);
    cartStore.set(cart.id, cart);
    return cart;
  }

  /**
   * Update line item quantity or remove if quantity <= 0
   */
  static async updateLineItem(
    cartId: string,
    lineItemId: string,
    quantity: number
  ): Promise<MedusaCart | null> {
    const cart = await this.getCart(cartId);
    if (!cart) return null;

    if (quantity <= 0) {
      cart.items = cart.items.filter((it) => it.id !== lineItemId);
    } else {
      const item = cart.items.find((it) => it.id === lineItemId);
      if (item) {
        item.quantity = quantity;
        item.subtotal = item.unit_price * quantity;
        item.total = item.subtotal;
      }
    }

    this.recalculateCartTotals(cart);
    cartStore.set(cart.id, cart);
    return cart;
  }

  /**
   * Attach customer shipping address to cart
   */
  static async updateShippingAddress(
    cartId: string,
    address: MedusaAddress
  ): Promise<MedusaCart | null> {
    const cart = await this.getCart(cartId);
    if (!cart) return null;

    cart.shipping_address = address;
    cart.updated_at = new Date().toISOString();
    cartStore.set(cart.id, cart);
    return cart;
  }

  /**
   * Set shipping method and recalculate free shipping thresholds
   */
  static async setShippingMethod(
    cartId: string,
    method: {
      id: string;
      name: string;
      fee: number;
      freeShippingThreshold?: number;
      freeShippingEnabled?: boolean;
    }
  ): Promise<MedusaCart | null> {
    const cart = await this.getCart(cartId);
    if (!cart) return null;

    const isFree =
      method.freeShippingEnabled &&
      method.freeShippingThreshold !== undefined &&
      cart.subtotal >= method.freeShippingThreshold;

    const actualFee = isFree ? 0 : method.fee;

    cart.shipping_methods = [
      {
        id: method.id,
        shipping_option_id: "so_standard",
        name: method.name,
        price: actualFee,
      },
    ];

    cart.shipping_total = actualFee;
    this.recalculateCartTotals(cart);
    cartStore.set(cart.id, cart);
    return cart;
  }

  /**
   * Apply promotional coupon code to cart
   */
  static async applyPromotion(
    cartId: string,
    promo: {
      code: string;
      type: "percentage" | "fixed";
      value: number;
      minOrderAmount?: number;
    }
  ): Promise<{ cart: MedusaCart; discountAmount: number }> {
    const cart = await this.getCart(cartId);
    if (!cart) throw new Error("Cart not found");

    if (promo.minOrderAmount && cart.subtotal < promo.minOrderAmount) {
      throw new Error(`Order minimum of Rs. ${promo.minOrderAmount} required`);
    }

    let discount = 0;
    if (promo.type === "percentage") {
      discount = Math.round((cart.subtotal * promo.value) / 100);
    } else {
      discount = Math.min(cart.subtotal, promo.value);
    }

    cart.discount_total = discount;
    if (!cart.promotions.includes(promo.code)) {
      cart.promotions.push(promo.code);
    }

    this.recalculateCartTotals(cart);
    cartStore.set(cart.id, cart);
    return { cart, discountAmount: discount };
  }

  /**
   * Compute Medusa 2 cart totals
   */
  private static recalculateCartTotals(cart: MedusaCart): void {
    cart.subtotal = cart.items.reduce((sum, item) => sum + item.subtotal, 0);
    const subtotalAfterDiscount = Math.max(0, cart.subtotal - cart.discount_total);
    cart.total = subtotalAfterDiscount + cart.shipping_total + cart.tax_total;
    cart.updated_at = new Date().toISOString();
  }
}
