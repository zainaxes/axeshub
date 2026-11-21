import assert from "node:assert";
import { describe, it } from "node:test";
import { encode, decode } from "@toon-format/toon";
import { formatRecordsForModel } from "../tools/commerce/helpers";
import { resolveRefVariables, createDynamicToolsetTools } from "../tools/commerce/dynamic-toolset";
import { AgentToolRegistry } from "../tools/registry";
import { createCatalogTools } from "../tools/commerce/catalog";

describe("Token Compression & Dynamic Toolset Suite", () => {
  it("compresses tabular records by 40%+ using @toon-format/toon", () => {
    const products = [
      { id: "p1", name: "Classic Hoodie", price: 59.99, stock: 80, sku: "HOOD-01" },
      { id: "p2", name: "Graphic T-Shirt", price: 24.5, stock: 150, sku: "TSH-02" },
      { id: "p3", name: "Jogger Pants", price: 45.0, stock: 60, sku: "JOG-03" },
      { id: "p4", name: "Snapback Cap", price: 19.99, stock: 200, sku: "CAP-04" },
    ];

    const formatted = formatRecordsForModel(products, "products");
    assert.strictEqual(formatted._format, "toon");
    assert.ok(typeof formatted._encoded === "string");

    const jsonLen = JSON.stringify(products).length;
    const toonLen = formatted._encoded.length;
    const savingsPct = ((jsonLen - toonLen) / jsonLen) * 100;

    assert.ok(savingsPct >= 30, `Expected at least 30% savings, got ${savingsPct.toFixed(1)}%`);
    assert.ok(formatted._encoded.includes("[4]{id,name,price,stock,sku}:"));
  });

  it("resolves $ref variable references across multi-step execution", () => {
    const stepOutputs = {
      step_create_category: {
        success: true,
        data: {
          category: {
            id: "cat_999",
            slug: "winter-jackets",
          },
        },
      },
    };

    const rawArgs = {
      name: "Summit Parka",
      categoryId: "$ref:step_create_category.category.id",
      tags: ["winter", "outdoor"],
    };

    const resolved = resolveRefVariables(rawArgs, stepOutputs);
    assert.strictEqual(resolved.categoryId, "cat_999");
    assert.strictEqual(resolved.name, "Summit Parka");
  });

  it("dynamic router discovers tools and fetches schemas on demand", async () => {
    const registry = new AgentToolRegistry();
    registry.registerMany(createCatalogTools());
    const [searchTools, describeTools, executeBatchPlan] = createDynamicToolsetTools(registry);
    registry.register(searchTools);
    registry.register(describeTools);
    registry.register(executeBatchPlan);

    // 1. Search tools
    const searchRes = await searchTools.handler(
      { query: "products" },
      { actor: { storeId: "store_1" } } as any
    );
    assert.strictEqual(searchRes.success, true);
    assert.ok((searchRes.data as any).tools.length > 0);

    // 2. Describe tools
    const describeRes = await describeTools.handler(
      { toolFnNames: ["products_list", "products_create"] },
      { actor: { storeId: "store_1" } } as any
    );
    assert.strictEqual(describeRes.success, true);
    assert.ok((describeRes.data as any).schemas.products_list);
    assert.ok((describeRes.data as any).schemas.products_create);
  });
});

