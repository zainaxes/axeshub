import type { ZedCommand } from "./types";
import {
  productSearchCommand,
  productGetCommand,
  inventoryStatusCommand,
  productToggleStatusCommand,
  productUpdateStockCommand,
} from "./tools/products";
import {
  orderSearchCommand,
  orderGetCommand,
  orderFulfillCommand,
  orderCancelCommand,
  orderMarkPaidCommand,
} from "./tools/orders";
import {
  customerSearchCommand,
  customerGetProfileCommand,
} from "./tools/customers";
import {
  discountSearchCommand,
  discountCreateCommand,
  discountToggleCommand,
} from "./tools/discounts";
import {
  analyticsSummaryCommand,
  analyticsTopProductsCommand,
} from "./tools/analytics";
import { settingsGetCommand } from "./tools/settings";

import {
  returnSearchCommand,
  returnApproveCommand,
  orderRefundCommand,
} from "./tools/returns";
import {
  checkoutGetCommand,
  checkoutUpdateCommand,
  paymentToggleMethodCommand,
} from "./tools/checkout";
import {
  shippingGetCommand,
  shippingUpdateCommand,
} from "./tools/shipping";
import {
  policiesListCommand,
  policyPublishCommand,
} from "./tools/policies";
import {
  staffListCommand,
  rolesListCommand,
} from "./tools/staff";
import {
  categoriesListCommand,
  categoryCreateCommand,
} from "./tools/categories";
import {
  automationsListCommand,
  automationsToggleCommand,
} from "./tools/automations";
import {
  bulkStatusUpdateCommand,
  bulkPriceUpdateCommand,
} from "./tools/bulk";

export class ZedCommandRegistry {
  private static instance: ZedCommandRegistry;
  private commands = new Map<string, ZedCommand>();
  private aliasIndex = new Map<string, string>(); // normalized alias -> commandId

  private constructor() {
    this.registerAll([
      // Products & Inventory
      productSearchCommand,
      productGetCommand,
      inventoryStatusCommand,
      productToggleStatusCommand,
      productUpdateStockCommand,

      // Orders
      orderSearchCommand,
      orderGetCommand,
      orderFulfillCommand,
      orderCancelCommand,
      orderMarkPaidCommand,
      orderRefundCommand,

      // Returns
      returnSearchCommand,
      returnApproveCommand,

      // Customers
      customerSearchCommand,
      customerGetProfileCommand,

      // Discounts
      discountSearchCommand,
      discountCreateCommand,
      discountToggleCommand,

      // Analytics
      analyticsSummaryCommand,
      analyticsTopProductsCommand,

      // Settings, Checkout & Shipping
      settingsGetCommand,
      checkoutGetCommand,
      checkoutUpdateCommand,
      paymentToggleMethodCommand,
      shippingGetCommand,
      shippingUpdateCommand,
      policiesListCommand,
      policyPublishCommand,

      // Staff & Roles
      staffListCommand,
      rolesListCommand,

      // Categories
      categoriesListCommand,
      categoryCreateCommand,

      // Automations
      automationsListCommand,
      automationsToggleCommand,

      // Bulk Operations
      bulkStatusUpdateCommand,
      bulkPriceUpdateCommand,
    ]);
  }

  public static getInstance(): ZedCommandRegistry {
    if (!ZedCommandRegistry.instance) {
      ZedCommandRegistry.instance = new ZedCommandRegistry();
    }
    return ZedCommandRegistry.instance;
  }

  public register(command: ZedCommand): void {
    this.commands.set(command.id, command);

    // Index canonical name
    this.aliasIndex.set(this.normalize(command.name), command.id);

    // Index aliases
    for (const alias of command.aliases) {
      this.aliasIndex.set(this.normalize(alias), command.id);
    }
  }

  public registerAll(commands: ZedCommand[]): void {
    for (const cmd of commands) {
      this.register(cmd);
    }
  }

  public getCommand(id: string): ZedCommand | undefined {
    return this.commands.get(id);
  }

  public getAllCommands(): ZedCommand[] {
    return Array.from(this.commands.values());
  }

  public findCommandByPhrase(phrase: string): ZedCommand | undefined {
    const norm = this.normalize(phrase);

    // Direct alias hit
    const directId = this.aliasIndex.get(norm);
    if (directId) return this.commands.get(directId);

    // Substring / prefix search across aliases
    for (const [alias, id] of this.aliasIndex.entries()) {
      if (norm.startsWith(alias) || norm.includes(alias) || alias.startsWith(norm)) {
        return this.commands.get(id);
      }
    }

    return undefined;
  }

  public getSuggestions(query?: string): { commandId: string; label: string; example: string }[] {
    const list = [
      { commandId: "inventory.status", label: "Check Low Stock", example: "Show low stock products" },
      { commandId: "orders.search", label: "Show Unpaid Orders", example: "Show unpaid orders" },
      { commandId: "orders.get", label: "Inspect Order", example: "Open order ZH-1001" },
      { commandId: "analytics.summary", label: "Today's Sales", example: "Today's revenue" },
      { commandId: "products.search", label: "Find Products", example: "Find white hoodie" },
      { commandId: "discounts.create", label: "Create Promo Code", example: "Create 15% discount EIDSALE" },
    ];

    if (!query) return list.slice(0, 4);

    const norm = this.normalize(query);
    const matched = list.filter(
      (s) =>
        this.normalize(s.label).includes(norm) ||
        this.normalize(s.example).includes(norm)
    );

    return matched.length > 0 ? matched : list.slice(0, 4);
  }

  private normalize(str: string): string {
    return str
      .toLowerCase()
      .replace(/[^\w\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
}

export const zedRegistry = ZedCommandRegistry.getInstance();
