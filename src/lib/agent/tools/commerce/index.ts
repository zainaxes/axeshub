import type { AgentToolRegistry } from "../registry";
import type { AgentToolDefinition } from "../../types";
import { createStoreManagementTools } from "./store";
import { createCatalogTools } from "./catalog";
import { createInventoryTools } from "./inventory";
import { createOrdersTools } from "./orders";
import { createCustomerTools } from "./customers";
import { createMarketingTools } from "./marketing";
import { createStorefrontTools } from "./storefront";
import { createFinanceTools } from "./finance";
import { createAdvancedCommerceTools } from "./advanced";
import { createMcpExternalTool } from "./mcp";

export * from "./helpers";
export * from "./store";
export * from "./catalog";
export * from "./inventory";
export * from "./orders";
export * from "./customers";
export * from "./marketing";
export * from "./storefront";
export * from "./finance";
export * from "./advanced";
export * from "./mcp";

export function buildAllCommerceTools(): AgentToolDefinition<any>[] {
  return [
    ...createStoreManagementTools(),
    ...createCatalogTools(),
    ...createInventoryTools(),
    ...createOrdersTools(),
    ...createCustomerTools(),
    ...createMarketingTools(),
    ...createStorefrontTools(),
    ...createFinanceTools(),
    ...createAdvancedCommerceTools(),
    createMcpExternalTool(),
  ];
}

export function registerAllCommerceTools(registry: AgentToolRegistry): void {
  registry.registerMany(buildAllCommerceTools());
}
