// Zero-Cost Client-Side Local Command Interpreter
// Intercepts common navigation and simple screen intents without wasting model tokens or incurring API costs.

export interface LocalCommandResult {
  handled: boolean;
  action?: string;
  feedback?: string;
  routeToNavigate?: string;
}

export function tryExecuteLocalClientCommand(
  input: string,
  currentRoute: string
): LocalCommandResult {
  const text = input.trim().toLowerCase();

  // Navigation commands
  if (
    text === "go to products" ||
    text === "open products" ||
    text === "show products" ||
    text === "products"
  ) {
    return { handled: true, routeToNavigate: "/dashboard/products", feedback: "Navigating to Products." };
  }

  if (
    text === "add product" ||
    text === "create product" ||
    text === "new product"
  ) {
    return { handled: true, routeToNavigate: "/dashboard/products/new", feedback: "Opening Add Product screen." };
  }

  if (
    text === "go to orders" ||
    text === "show orders" ||
    text === "open orders" ||
    text === "orders"
  ) {
    return { handled: true, routeToNavigate: "/dashboard/orders", feedback: "Navigating to Orders." };
  }

  if (
    text === "go to discounts" ||
    text === "discounts" ||
    text === "promotions"
  ) {
    return { handled: true, routeToNavigate: "/dashboard/discounts", feedback: "Navigating to Discounts." };
  }

  if (
    text === "create discount" ||
    text === "new coupon" ||
    text === "add discount"
  ) {
    return { handled: true, routeToNavigate: "/dashboard/discounts/new", feedback: "Opening Create Discount screen." };
  }

  if (
    text === "go to analytics" ||
    text === "show analytics" ||
    text === "analytics" ||
    text === "reports"
  ) {
    return { handled: true, routeToNavigate: "/dashboard/analytics", feedback: "Navigating to Analytics." };
  }

  if (
    text === "go to builder" ||
    text === "open builder" ||
    text === "storefront builder" ||
    text === "visual builder"
  ) {
    return { handled: true, routeToNavigate: "/builder", feedback: "Opening Axes Visual Builder." };
  }

  if (
    text === "go to settings" ||
    text === "store settings" ||
    text === "settings"
  ) {
    return { handled: true, routeToNavigate: "/dashboard/settings", feedback: "Navigating to Store Settings." };
  }

  // Common quick queries that can be answered from local context
  if (text === "what screen is this?" || text === "where am i?" || text === "current screen") {
    return {
      handled: true,
      feedback: `You are currently on route "${currentRoute}". I am focused on tools and actions for this screen.`,
    };
  }

  return { handled: false };
}
