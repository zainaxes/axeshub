import { z } from "zod";
import { adjustProductStockAtomic, adjustVariantStockAtomic } from "@/lib/inventory";
import type { AgentToolDefinition } from "../../types";
import { generateShortCode } from "./helpers";

export function createInventoryTools(): AgentToolDefinition<any>[] {
  const readInventorySchema = z.object({
    productId: z.string().uuid().optional(),
    locationId: z.string().uuid().optional(),
    lowStockThreshold: z.number().int().min(0).optional(),
  });
  const readInventory: AgentToolDefinition<typeof readInventorySchema> = {
    name: "inventory.read",
    fnName: "inventory_read",
    namespace: "commerce.inventory",
    description: "Read live product stock quantities, warehouse locations, and multi-location inventory levels.",
    inputSchema: readInventorySchema,
    requiredPermissions: [],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 8000,
    auditPolicy: "none",
    keywords: ["inventory", "stock", "warehouse", "locations", "available", "low stock"],
    handler: async (args, ctx) => {
      let prodQuery = ctx.client
        .from("products")
        .select("id, name, sku, stock_quantity, stock_tracking_enabled")
        .eq("store_id", ctx.actor.storeId)
        .limit(100);
      if (args.productId) prodQuery = prodQuery.eq("id", args.productId);

      let lvlQuery = ctx.client
        .from("inventory_levels")
        .select("id, product_id, variant_id, location_id, available, on_hand, committed, updated_at")
        .eq("store_id", ctx.actor.storeId)
        .limit(150);
      if (args.productId) lvlQuery = lvlQuery.eq("product_id", args.productId);
      if (args.locationId) lvlQuery = lvlQuery.eq("location_id", args.locationId);

      const [productsRes, locationsRes, levelsRes] = await Promise.all([
        prodQuery,
        ctx.client.from("inventory_locations").select("*").eq("store_id", ctx.actor.storeId),
        lvlQuery,
      ]);

      const threshold = args.lowStockThreshold ?? 5;
      const products = productsRes.data || [];
      const lowStock = products.filter(
        (p: any) => p.stock_tracking_enabled !== false && Number(p.stock_quantity ?? 0) <= threshold
      );

      return {
        success: true,
        message: `Loaded inventory for ${products.length} products across ${(locationsRes.data || []).length} locations (${lowStock.length} at or below ${threshold}).`,
        data: {
          products,
          locations: locationsRes.data || [],
          levels: levelsRes.data || [],
          lowStockItems: lowStock,
        },
      };
    },
  };

  const adjustStockSchema = z.object({
    productId: z.string().uuid(),
    variantId: z.string().uuid().optional(),
    locationId: z.string().uuid().optional(),
    delta: z.number().int().min(-10000).max(10000),
    reason: z.string().max(200).optional(),
  });
  const adjustStock: AgentToolDefinition<typeof adjustStockSchema> = {
    name: "inventory.adjust_stock",
    fnName: "inventory_adjust_stock",
    namespace: "commerce.inventory",
    description:
      "Atomically adjust product or variant stock quantity by a positive or negative delta using CAS concurrency guards.",
    inputSchema: adjustStockSchema,
    requiredPermissions: ["inventory.manage_transfers"],
    riskLevel: "medium",
    idempotent: false,
    timeoutMs: 10000,
    auditPolicy: "always",
    keywords: ["inventory", "adjust stock", "restock", "update stock", "quantity"],
    handler: async (args, ctx) => {
      const { data: owned } = await ctx.client
        .from("products")
        .select("id, name, stock_quantity")
        .eq("id", args.productId)
        .eq("store_id", ctx.actor.storeId)
        .maybeSingle();
      if (!owned) {
        return { success: false, errorCode: "NOT_FOUND", message: "Product not found in active store." };
      }

      const atomicRes = args.variantId
        ? await adjustVariantStockAtomic(ctx.client, args.variantId, args.delta)
        : await adjustProductStockAtomic(ctx.client, args.productId, args.delta);

      if (!atomicRes.success) {
        return {
          success: false,
          errorCode: "VALIDATION_ERROR",
          message: atomicRes.error || "Atomic stock update rejected.",
        };
      }

      if (args.locationId) {
        const { data: lvl } = await ctx.client
          .from("inventory_levels")
          .select("id, available, on_hand")
          .eq("store_id", ctx.actor.storeId)
          .eq("product_id", args.productId)
          .eq("location_id", args.locationId)
          .maybeSingle();
        if (lvl) {
          const nextAvail = Math.max(0, Number(lvl.available || 0) + args.delta);
          const nextOnHand = Math.max(0, Number(lvl.on_hand || 0) + args.delta);
          await ctx.client
            .from("inventory_levels")
            .update({ available: nextAvail, on_hand: nextOnHand, updated_at: new Date().toISOString() })
            .eq("id", lvl.id);
        }
      }

      return {
        success: true,
        mutated: true,
        affectedEntity: { type: "product", id: owned.id, name: owned.name },
        message: `Adjusted stock for "${owned.name}" by ${args.delta >= 0 ? `+${args.delta}` : args.delta}. New stock: ${atomicRes.newStock ?? "untracked"}.`,
        data: {
          productId: args.productId,
          variantId: args.variantId,
          newStock: atomicRes.newStock,
          reason: args.reason || "agent_adjustment",
        },
      };
    },
  };

  const manageLocationsTransfersSchema = z.object({
    action: z.enum(["create_location", "create_transfer", "complete_transfer", "list_transfers"]),
    locationName: z.string().min(2).max(120).optional(),
    city: z.string().optional(),
    country: z.string().optional(),
    originLocationId: z.string().uuid().optional(),
    destinationLocationId: z.string().uuid().optional(),
    transferId: z.string().uuid().optional(),
    items: z
      .array(
        z.object({
          productId: z.string().uuid(),
          quantity: z.number().int().min(1),
        })
      )
      .optional(),
    notes: z.string().max(400).optional(),
  });
  const manageLocationsTransfers: AgentToolDefinition<typeof manageLocationsTransfersSchema> = {
    name: "inventory.transfers_and_warehouses",
    fnName: "inventory_transfers_and_warehouses",
    namespace: "commerce.inventory",
    description: "Create warehouse locations, list transfers, create inter-warehouse stock transfers, or mark transfers completed.",
    inputSchema: manageLocationsTransfersSchema,
    requiredPermissions: ["inventory.manage_transfers"],
    riskLevel: "medium",
    idempotent: false,
    timeoutMs: 12000,
    auditPolicy: "mutations_only",
    keywords: ["warehouse", "location", "transfer stock", "movements", "purchase order"],
    handler: async (args, ctx) => {
      if (args.action === "list_transfers") {
        const { data, error } = await ctx.client
          .from("inventory_transfers")
          .select("*")
          .eq("store_id", ctx.actor.storeId)
          .order("created_at", { ascending: false })
          .limit(40);
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        return { success: true, message: `Loaded ${(data || []).length} inventory transfers.`, data: { transfers: data || [] } };
      }

      if (args.action === "create_location") {
        if (!args.locationName) return { success: false, errorCode: "VALIDATION_ERROR", message: "locationName is required." };
        const { data, error } = await ctx.client
          .from("inventory_locations")
          .insert({
            store_id: ctx.actor.storeId,
            name: args.locationName,
            city: args.city || "",
            country: args.country || "Pakistan",
            is_active: true,
          })
          .select("*")
          .single();
        if (error) return { success: false, errorCode: "INTERNAL_ERROR", message: error.message };
        return {
          success: true,
          mutated: true,
          affectedEntity: { type: "inventory_location", id: data.id, name: data.name },
          message: `Created warehouse location "${data.name}".`,
          data,
        };
      }

      if (args.action === "create_transfer") {
        if (!args.destinationLocationId || !args.items?.length) {
          return {
            success: false,
            errorCode: "VALIDATION_ERROR",
            message: "destinationLocationId and items are required to create a stock transfer or PO draft.",
          };
        }
        const transferNumber = generateShortCode("TRF");
        const { data: trf, error } = await ctx.client
          .from("inventory_transfers")
          .insert({
            store_id: ctx.actor.storeId,
            transfer_number: transferNumber,
            origin_location_id: args.originLocationId || null,
            destination_location_id: args.destinationLocationId,
            status: "pending",
            notes: args.notes || null,
          })
          .select("*")
          .single();
        if (error || !trf) return { success: false, errorCode: "INTERNAL_ERROR", message: error?.message || "Failed to create transfer." };

        await ctx.client.from("inventory_transfer_items").insert(
          args.items.map((it) => ({
            transfer_id: trf.id,
            product_id: it.productId,
            quantity: it.quantity,
          }))
        );

        return {
          success: true,
          mutated: true,
          affectedEntity: { type: "inventory_transfer", id: trf.id, name: transferNumber },
          message: `Created inventory transfer ${transferNumber} with ${args.items.length} line item(s).`,
          data: trf,
        };
      }

      if (!args.transferId) {
        return { success: false, errorCode: "VALIDATION_ERROR", message: "transferId is required for complete_transfer." };
      }

      const { data: updated, error } = await ctx.client
        .from("inventory_transfers")
        .update({ status: "completed", updated_at: new Date().toISOString() })
        .eq("id", args.transferId)
        .eq("store_id", ctx.actor.storeId)
        .select("*")
        .maybeSingle();

      if (error || !updated) return { success: false, errorCode: "NOT_FOUND", message: error?.message || "Transfer not found." };
      return {
        success: true,
        mutated: true,
        affectedEntity: { type: "inventory_transfer", id: updated.id, name: updated.transfer_number },
        message: `Completed transfer ${updated.transfer_number}.`,
        data: updated,
      };
    },
  };

  const inventoryHealthSchema = z.object({
    lookbackDays: z.number().int().min(7).max(365).optional(),
    lowStockThreshold: z.number().int().min(0).max(100).optional(),
  });
  const inventoryHealth: AgentToolDefinition<typeof inventoryHealthSchema> = {
    name: "inventory.health_report",
    fnName: "inventory_health_report",
    namespace: "commerce.inventory",
    description: "Analyze low-stock products, out-of-stock SKUs, and slow-moving / dead stock against recent order history.",
    inputSchema: inventoryHealthSchema,
    requiredPermissions: ["analytics.view_device_location"],
    riskLevel: "low",
    idempotent: true,
    timeoutMs: 12000,
    auditPolicy: "none",
    keywords: ["low stock", "dead stock", "inventory report", "replenishment", "stockout"],
    handler: async (args, ctx) => {
      const lookbackDays = args.lookbackDays ?? 30;
      const threshold = args.lowStockThreshold ?? 5;
      const sinceIso = new Date(Date.now() - lookbackDays * 86400_000).toISOString();

      const [productsRes, orderItemsRes] = await Promise.all([
        ctx.client
          .from("products")
          .select("id, name, sku, stock_quantity, cost_price, price, stock_tracking_enabled")
          .eq("store_id", ctx.actor.storeId)
          .eq("is_published", true),
        ctx.client
          .from("order_items")
          .select("product_id, quantity, created_at, orders!inner(store_id, created_at)")
          .eq("orders.store_id", ctx.actor.storeId)
          .gte("orders.created_at", sinceIso),
      ]);

      const soldMap = new Map<string, number>();
      for (const row of orderItemsRes.data || []) {
        const pid = String(row.product_id || "");
        soldMap.set(pid, (soldMap.get(pid) || 0) + Number(row.quantity || 0));
      }

      const products = productsRes.data || [];
      const outOfStock = products.filter((p: any) => p.stock_tracking_enabled !== false && Number(p.stock_quantity || 0) <= 0);
      const lowStock = products.filter(
        (p: any) => p.stock_tracking_enabled !== false && Number(p.stock_quantity || 0) > 0 && Number(p.stock_quantity || 0) <= threshold
      );
      const deadStock = products.filter(
        (p: any) => Number(p.stock_quantity || 0) >= 10 && (soldMap.get(p.id) || 0) === 0
      );

      return {
        success: true,
        message: `Inventory health (${lookbackDays}d): ${outOfStock.length} out-of-stock, ${lowStock.length} low-stock (<= ${threshold}), ${deadStock.length} dead-stock candidates.`,
        data: {
          lookbackDays,
          totalTrackedProducts: products.length,
          outOfStockCount: outOfStock.length,
          lowStockCount: lowStock.length,
          deadStockCount: deadStock.length,
          outOfStock: outOfStock.slice(0, 20),
          lowStock: lowStock.slice(0, 20),
          deadStock: deadStock.slice(0, 20),
        },
      };
    },
  };

  return [readInventory, adjustStock, manageLocationsTransfers, inventoryHealth];
}
