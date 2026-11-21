// Screen Context & Bridge Protocol for Axes Agent
// Enables bidirectional real-time awareness and live DOM/Form control between active screen & agent sidebar.

export type ScreenId =
  | "product_new"
  | "product_edit"
  | "products_list"
  | "order_detail"
  | "orders_list"
  | "discounts_list"
  | "discount_new"
  | "builder"
  | "settings"
  | "analytics"
  | "customers_list"
  | "general_dashboard";

export interface ScreenActionField {
  name: string;
  label: string;
  type: "text" | "number" | "select" | "multiselect" | "boolean" | "tags" | "images";
  description?: string;
}

export interface ScreenManifest {
  id: ScreenId;
  title: string;
  routePattern: string;
  suggestedPrompts: string[];
  focusedNamespaces: Array<"catalog" | "inventory" | "orders" | "discounts" | "builder" | "storefront" | "marketing" | "finance" | "settings">;
  supportedActions: string[];
}

export interface LiveScreenState {
  screenId: ScreenId;
  route: string;
  entityId?: string;
  dataSnapshot?: Record<string, unknown>;
  selectedIds?: string[];
  registeredAt: number;
}

export type ScreenBridgeCommandHandler = (command: {
  action: string;
  payload: Record<string, any>;
}) => Promise<{ success: boolean; message: string; data?: any }>;

class ScreenBridgeRegistry {
  private currentState: LiveScreenState | null = null;
  private commandHandler: ScreenBridgeCommandHandler | null = null;
  private stateListeners: Set<(state: LiveScreenState | null) => void> = new Set();

  public registerScreen(state: LiveScreenState, handler?: ScreenBridgeCommandHandler) {
    this.currentState = state;
    this.commandHandler = handler || null;
    this.notify();
  }

  public unregisterScreen(screenId: ScreenId) {
    if (this.currentState?.screenId === screenId) {
      this.currentState = null;
      this.commandHandler = null;
      this.notify();
    }
  }

  public getCurrentState(): LiveScreenState | null {
    return this.currentState;
  }

  public async dispatchToScreen(action: string, payload: Record<string, any>): Promise<{ success: boolean; message: string; data?: any }> {
    if (!this.commandHandler) {
      return {
        success: false,
        message: `No active screen bridge handler registered for ${this.currentState?.screenId || "current view"}.`,
      };
    }
    return await this.commandHandler({ action, payload });
  }

  public subscribe(listener: (state: LiveScreenState | null) => void): () => void {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  private notify() {
    for (const listener of this.stateListeners) {
      try {
        listener(this.currentState);
      } catch (err) {
        console.error("[ScreenBridgeRegistry] listener error:", err);
      }
    }
  }
}

export const screenBridge = new ScreenBridgeRegistry();

/**
 * Screen Route Matcher & Manifest Catalog
 */
export const SCREEN_MANIFESTS: Record<ScreenId, ScreenManifest> = {
  product_new: {
    id: "product_new",
    title: "Add Product",
    routePattern: "/dashboard/products/new",
    suggestedPrompts: [
      "Autofill this product from uploaded images",
      "Set price to $99 and sale price to $79 with sizes S, M, L, XL",
      "Generate high-converting description and SEO tags",
      "Fill and publish product immediately",
    ],
    focusedNamespaces: ["catalog", "inventory"],
    supportedActions: ["fill_form", "set_images", "generate_variants", "save_and_publish", "save_draft"],
  },
  product_edit: {
    id: "product_edit",
    title: "Edit Product",
    routePattern: "/dashboard/products/[id]/edit",
    suggestedPrompts: [
      "Update compare-at discount price",
      "Add XL and XXL variants with stock 25 each",
      "Improve product description for SEO",
      "Restock all variants by 50 units",
    ],
    focusedNamespaces: ["catalog", "inventory", "discounts"],
    supportedActions: ["fill_form", "update_price", "adjust_stock", "save_changes"],
  },
  products_list: {
    id: "products_list",
    title: "Products & Inventory",
    routePattern: "/dashboard/products",
    suggestedPrompts: [
      "Find all low stock or out-of-stock items",
      "Apply 15% discount across clearance category",
      "Export products to CSV",
    ],
    focusedNamespaces: ["catalog", "inventory", "discounts"],
    supportedActions: ["filter_products", "bulk_update_price", "bulk_delete"],
  },
  order_detail: {
    id: "order_detail",
    title: "Order Details",
    routePattern: "/dashboard/orders/[id]",
    suggestedPrompts: [
      "Fulfill this order and generate tracking number",
      "Process partial refund for damaged item",
      "Send order update SMS/email to customer",
    ],
    focusedNamespaces: ["orders", "inventory", "marketing"],
    supportedActions: ["fulfill_order", "refund_order", "print_invoice"],
  },
  orders_list: {
    id: "orders_list",
    title: "Orders",
    routePattern: "/dashboard/orders",
    suggestedPrompts: [
      "Show unfulfilled orders placed today",
      "Calculate today's total revenue & average order value",
      "Batch fulfill all paid express orders",
    ],
    focusedNamespaces: ["orders", "finance", "inventory"],
    supportedActions: ["filter_orders", "batch_fulfill"],
  },
  discount_new: {
    id: "discount_new",
    title: "Create Discount",
    routePattern: "/dashboard/discounts/new",
    suggestedPrompts: [
      "Create 20% off code 'SUMMER20' for orders over $50",
      "Create Buy One Get One Free coupon",
    ],
    focusedNamespaces: ["discounts", "marketing"],
    supportedActions: ["fill_discount_form", "publish_discount"],
  },
  discounts_list: {
    id: "discounts_list",
    title: "Discounts & Promotions",
    routePattern: "/dashboard/discounts",
    suggestedPrompts: [
      "List active discount codes",
      "Disable expired coupon campaigns",
    ],
    focusedNamespaces: ["discounts", "marketing"],
    supportedActions: ["filter_discounts", "toggle_discount_status"],
  },
  builder: {
    id: "builder",
    title: "Axes Visual Page Builder",
    routePattern: "/builder",
    suggestedPrompts: [
      "Insert high-converting hero banner with 3D product showcase",
      "Change section colors to obsidian dark theme",
      "Add customer testimonials grid",
    ],
    focusedNamespaces: ["builder", "storefront", "catalog"],
    supportedActions: ["insert_section", "replace_page", "update_styles", "publish_page"],
  },
  analytics: {
    id: "analytics",
    title: "Store Analytics",
    routePattern: "/dashboard/analytics",
    suggestedPrompts: [
      "Summarize 30-day conversion rate and best-sellers",
      "Compare this week's revenue vs last week",
    ],
    focusedNamespaces: ["finance", "orders", "catalog"],
    supportedActions: ["generate_report", "export_kpis"],
  },
  customers_list: {
    id: "customers_list",
    title: "Customers & Loyalty",
    routePattern: "/dashboard/customers",
    suggestedPrompts: [
      "Identify top 10 VIP customers by spend",
      "Send reward coupon to at-risk churned customers",
    ],
    focusedNamespaces: ["marketing", "orders"],
    supportedActions: ["export_customers", "segment_customers"],
  },
  settings: {
    id: "settings",
    title: "Store Settings",
    routePattern: "/dashboard/settings",
    suggestedPrompts: [
      "Verify shipping zones and courier rates",
      "Update store contact email and currency format",
    ],
    focusedNamespaces: ["settings", "finance"],
    supportedActions: ["update_settings"],
  },
  general_dashboard: {
    id: "general_dashboard",
    title: "Store Overview",
    routePattern: "/dashboard",
    suggestedPrompts: [
      "Give me morning executive briefing",
      "What requires my attention right now?",
    ],
    focusedNamespaces: ["orders", "catalog", "finance", "inventory"],
    supportedActions: ["overview_kpis"],
  },
};

export function resolveScreenFromPathname(pathname: string): ScreenManifest {
  if (pathname.includes("/dashboard/products/new")) return SCREEN_MANIFESTS.product_new;
  if (pathname.includes("/dashboard/products/") && pathname.includes("/edit")) return SCREEN_MANIFESTS.product_edit;
  if (pathname.includes("/dashboard/products")) return SCREEN_MANIFESTS.products_list;
  if (pathname.includes("/dashboard/orders/") && !pathname.endsWith("/orders")) return SCREEN_MANIFESTS.order_detail;
  if (pathname.includes("/dashboard/orders")) return SCREEN_MANIFESTS.orders_list;
  if (pathname.includes("/dashboard/discounts/new")) return SCREEN_MANIFESTS.discount_new;
  if (pathname.includes("/dashboard/discounts")) return SCREEN_MANIFESTS.discounts_list;
  if (pathname.includes("/builder")) return SCREEN_MANIFESTS.builder;
  if (pathname.includes("/dashboard/analytics")) return SCREEN_MANIFESTS.analytics;
  if (pathname.includes("/dashboard/customers")) return SCREEN_MANIFESTS.customers_list;
  if (pathname.includes("/dashboard/settings")) return SCREEN_MANIFESTS.settings;
  return SCREEN_MANIFESTS.general_dashboard;
}
