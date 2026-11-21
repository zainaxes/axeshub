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

import { createPuckStorefrontTools } from "./puck-storefront";
import { createDynamicToolsetTools } from "./dynamic-toolset";
import { buildScreenControlTools } from "./screen-control";

export * from "./helpers";
export * from "./dynamic-toolset";
export * from "./screen-control";
export * from "./store";
export * from "./catalog";
export * from "./inventory";
export * from "./orders";
export * from "./customers";
export * from "./marketing";
export * from "./storefront";
export * from "./puck-storefront";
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
    ...createPuckStorefrontTools(),
    ...createFinanceTools(),
    ...createAdvancedCommerceTools(),
    ...buildScreenControlTools(),
    createMcpExternalTool(),
  ];
}

export function registerAllCommerceTools(registry: AgentToolRegistry): void {
  registry.registerMany(buildAllCommerceTools());
  registry.registerMany(createDynamicToolsetTools(registry));
}
