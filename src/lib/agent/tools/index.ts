import { ToolRegistry } from "./registry";
import { buildCoreTools } from "./packs/core";
import { buildShopperTools } from "./packs/shopper";
import { buildCatalogTools } from "./packs/catalog";
import { buildOrdersCodTools } from "./packs/orders-cod";
import { buildDiscountsTools } from "./packs/discounts";
import { buildThemeEngineTools } from "./packs/theme-engine";
import { buildSeoGeoTools } from "./packs/seo-geo";
import { buildAnalyticsTools } from "./packs/analytics";
import { buildFounderOpsTools } from "./packs/founder-ops";
import { buildAutomationsTools } from "./packs/automations";
import { buildBatchAggregatorTools } from "./packs/batch-aggregators";

export function createAxesToolRegistry(): ToolRegistry {
  const registry = new ToolRegistry();
  registry.registerMany(buildCoreTools(() => registry));
  registry.registerMany(buildShopperTools());
  registry.registerMany(buildCatalogTools());
  registry.registerMany(buildOrdersCodTools());
  registry.registerMany(buildDiscountsTools());
  registry.registerMany(buildThemeEngineTools());
  registry.registerMany(buildSeoGeoTools());
  registry.registerMany(buildAnalyticsTools());
  registry.registerMany(buildBatchAggregatorTools());
  registry.registerMany(buildFounderOpsTools());
  registry.registerMany(buildAutomationsTools());
  return registry;
}

export const axesToolRegistry = createAxesToolRegistry();
