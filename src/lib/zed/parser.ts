import { zedRegistry } from "./registry";
import type {
  ZedClarificationMissingParam,
  ZedCommand,
  ZedParseResult,
} from "./types";

export class ZedDeterministicParser {
  /**
   * Deterministically parses a user text input into a typed command and parameters.
   */
  public parse(input: string): ZedParseResult {
    const raw = input.trim();
    if (!raw) {
      return {
        status: "unrecognized",
        confidence: 0,
        suggestions: zedRegistry.getSuggestions(),
      };
    }

    const norm = this.normalize(raw);

    // 1. Check for Order Code directly (e.g. "ZH-1001", "ZH 1001", or "order 1001")
    const orderMatch =
      raw.match(/\bZH\s*[-]?\s*(\d+)\b/i) ||
      raw.match(/\border\s+(?:#\s*|zh\s*[-]?\s*)?(\d+)\b/i);
    const hasOrderWord = /\border\b/i.test(raw);

    // 2. Intent matching: check which command best matches the phrase
    let matchedCommand: ZedCommand | undefined;

    // Check discount creation phrases
    if (
      /(?:create|add|new|make)\b.*?\b(?:discount|coupon|promo)/i.test(raw) ||
      /(?:discount|promo)\s+(?:code\s+)?for/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("discounts.create");
    }
    // Check inventory stock status
    else if (
      /(?:low\s+stock|out\s+of\s+stock|check\s+stock|stock\s+status|show\s+inventory)/i.test(raw) &&
      !/(?:draft|publish|bulk|set)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("inventory.status");
    }
    // Check sales / analytics
    else if (
      /(?:today'?s?\s+revenue|today'?s?\s+sales|how\s+are\s+sales|revenue|sales\s+overview|analytics)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("analytics.summary");
    }
    // Check top products
    else if (
      /(?:top\s+products|best\s+selling|top\s+sellers|popular\s+products)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("analytics.top_products");
    }
    // Check order fulfillment
    else if (
      /(?:fulfill|ship|dispatch)\s+order/i.test(raw) ||
      (orderMatch && /(?:fulfill|ship|mark\s+fulfilled)/i.test(raw))
    ) {
      matchedCommand = zedRegistry.getCommand("orders.fulfill");
    }
    // Check order cancellation
    else if (
      /(?:cancel|void)\s+order/i.test(raw) ||
      (orderMatch && /(?:cancel|void)/i.test(raw))
    ) {
      matchedCommand = zedRegistry.getCommand("orders.cancel");
    }
    // Check mark order paid
    else if (
      /(?:mark\s+paid|order\s+paid|confirm\s+payment)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("orders.mark_paid");
    }
    // Check order inspection
    else if (
      orderMatch &&
      (/(?:open|view|show|check|get|details)/i.test(raw) || !hasOrderWord)
    ) {
      matchedCommand = zedRegistry.getCommand("orders.get");
    }
    // Check orders list / search
    else if (
      /(?:unpaid\s+orders|show\s+orders|list\s+orders|recent\s+orders|find\s+orders)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("orders.search");
    }
    // Check product status toggle (publish/unpublish)
    else if (
      /(?:publish|unpublish|hide|draft)\s+product/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("products.toggle_status");
    }
    // Check stock adjust
    else if (
      /(?:adjust|update|add|remove)\s+stock/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("products.update_stock");
    }
    // Check product search / view
    else if (
      /(?:find|search|show|list)\s+products?/i.test(raw) ||
      /(?:product\s+details)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("products.search");
    }
    // Check customer search
    else if (
      /(?:find|search|show|list)\s+customers?/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("customers.search");
    }
    // Check customer profile
    else if (
      /(?:customer\s+profile|view\s+customer)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("customers.get_profile");
    }
    // Check order refund
    else if (
      /(?:refund|issue\s+refund|process\s+refund)/i.test(raw) &&
      !/(?:policy|policies)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("orders.refund");
    }
    // Check return approve
    else if (
      /(?:approve|accept)\s+return/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("returns.approve");
    }
    // Check returns search
    else if (
      /(?:returns?|exchanges?|return\s+requests?)/i.test(raw) &&
      !/(?:policy|policies)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("returns.search");
    }
    // Check payment method toggle
    else if (
      /(?:enable|disable|toggle)\s+(?:cod|cash\s+on\s+delivery|bank\s+transfer|payment\s+method)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("payments.toggle");
    }
    // Check checkout policy / guest checkout
    else if (
      /(?:require\s+(?:customer\s+)?login|disable\s+guest\s+checkout|enable\s+guest\s+checkout|allow\s+guest\s+checkout)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("checkout.update");
    }
    // Check checkout settings
    else if (
      /(?:checkout\s+settings|view\s+checkout|checkout\s+rules|show\s+checkout)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("checkout.get");
    }
    // Check shipping update
    else if (
      /(?:set|update|change)\s+(?:delivery\s+fee|shipping\s+rate|shipping\s+fee)/i.test(raw) ||
      /(?:free\s+shipping\s+(?:above|over|threshold))/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("shipping.update");
    }
    // Check shipping settings
    else if (
      /(?:shipping\s+rates?|delivery\s+fees?|shipping\s+settings|show\s+shipping)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("shipping.get");
    }
    // Check policy publish
    else if (
      /(?:publish)\s+.*?\b(?:policy|terms)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("policies.publish");
    }
    // Check policies list
    else if (
      /(?:show\s+policies|list\s+policies|store\s+policies|legal\s+policies|view\s+policies)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("policies.list");
    }
    // Check staff list
    else if (
      /(?:list|show)\s+(?:staff|team|users|store\s+staff)/i.test(raw) ||
      /(?:who\s+is\s+on\s+staff|team\s+members)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("staff.list");
    }
    // Check roles list
    else if (
      /(?:list|show)\s+roles/i.test(raw) ||
      /(?:store\s+roles|permissions?\s+roles)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("roles.list");
    }
    // Check categories create
    else if (
      /(?:create|add|new)\s+(?:category|collection)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("categories.create");
    }
    // Check categories list
    else if (
      /(?:list|show)\s+(?:categories|collections)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("categories.list");
    }
    // Check automations toggle
    else if (
      /(?:enable|disable|pause)\s+.*?\b(?:automation|recovery|workflow)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("automations.toggle");
    }
    // Check automations list
    else if (
      /(?:show\s+automations|list\s+automations|automation\s+rules|marketing\s+automations)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("automations.list");
    }
    // Check bulk status update
    else if (
      /(?:draft\s+all|publish\s+all|bulk\s+publish|bulk\s+unpublish|bulk\s+draft)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("bulk.update_status");
    }
    // Check bulk price update
    else if (
      /(?:bulk\s+price|increase\s+all\s+prices|decrease\s+all\s+prices|adjust\s+all\s+prices)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("bulk.update_prices");
    }
    // Check store settings
    else if (
      /(?:store\s+settings|view\s+settings|payment\s+methods)/i.test(raw)
    ) {
      matchedCommand = zedRegistry.getCommand("settings.get");
    }
    // Registry alias lookup fallback
    else {
      matchedCommand = zedRegistry.findCommandByPhrase(norm);
    }

    if (!matchedCommand) {
      return {
        status: "unrecognized",
        confidence: 0,
        suggestions: zedRegistry.getSuggestions(raw),
      };
    }

    // 3. Extract slots / parameters for matched command
    const params: Record<string, any> = {};
    const missing: ZedClarificationMissingParam[] = [];

    // Helper slot extractors
    const percentMatch = raw.match(/(\d+(?:\.\d+)?)\s*%/);
    const currencyMatch =
      raw.match(/(?:rs\.?|pkr|\$)\s*([\d,]+(?:\.\d+)?)/i) ||
      raw.match(/([\d,]+)\s*(?:rs|rupees|pkr)/i);
    const promoCodeMatch = raw.match(/\b([A-Z0-9]{4,15})\b/);

    if (matchedCommand.id === "discounts.create") {
      if (percentMatch) {
        params.value = parseFloat(percentMatch[1]);
        params.valueType = "percentage";
      } else if (currencyMatch) {
        params.value = parseFloat(currencyMatch[1].replace(/,/g, ""));
        params.valueType = "fixed_amount";
      } else {
        missing.push({
          name: "value",
          prompt: "What discount value or percentage should I apply? (e.g. 15% or Rs. 500)",
          type: "number",
        });
      }

      // Extract code (e.g. "called Eid Sale" or bare promo token)
      const namedMatch = raw.match(/(?:called|named|code)\s+([A-Za-z0-9_-]+)/i);
      if (namedMatch) {
        params.code = namedMatch[1].toUpperCase();
      } else if (promoCodeMatch && !promoCodeMatch[1].toLowerCase().includes("discount")) {
        params.code = promoCodeMatch[1].toUpperCase();
      } else {
        missing.push({
          name: "code",
          prompt: "What promo code name would you like? (e.g. EIDSALE or SAVE20)",
          type: "string",
        });
      }
    } else if (
      matchedCommand.id === "orders.get" ||
      matchedCommand.id === "orders.fulfill" ||
      matchedCommand.id === "orders.cancel" ||
      matchedCommand.id === "orders.mark_paid" ||
      matchedCommand.id === "orders.refund"
    ) {
      if (orderMatch) {
        params.identifier = orderMatch[1].startsWith("ZH-") ? orderMatch[1] : `ZH-${orderMatch[1]}`;
      } else {
        missing.push({
          name: "identifier",
          prompt: "Which order code would you like to operate on? (e.g. ZH-1001)",
          type: "string",
        });
      }

      // Check tracking number
      const trackingMatch = raw.match(/(?:tracking|consignment)\s+(?:is|#|number\s+)?([A-Za-z0-9-]+)/i);
      if (trackingMatch) {
        params.trackingNumber = trackingMatch[1];
      }
    } else if (matchedCommand.id === "returns.approve") {
      if (orderMatch) {
        params.orderCode = orderMatch[1].startsWith("ZH-") ? orderMatch[1] : `ZH-${orderMatch[1]}`;
      } else {
        missing.push({
          name: "orderCode",
          prompt: "Which order code does this return belong to? (e.g. ZH-1001)",
          type: "string",
        });
      }
    } else if (matchedCommand.id === "returns.search") {
      if (/pending/i.test(raw)) params.status = "pending";
      else if (/approved/i.test(raw)) params.status = "approved";
      else if (/rejected/i.test(raw)) params.status = "rejected";
    } else if (matchedCommand.id === "payments.toggle") {
      if (/cod|cash\s+on\s+delivery/i.test(raw)) {
        params.methodType = "cod";
      } else if (/bank/i.test(raw)) {
        params.methodType = "bank_deposit";
      } else {
        missing.push({
          name: "methodType",
          prompt: "Which payment method? (e.g. cod or bank_deposit)",
          type: "string",
        });
      }
      params.enabled = /disable/i.test(raw) ? false : true;
    } else if (matchedCommand.id === "checkout.update") {
      params.requireSignin = /require.*login|disable.*guest/i.test(raw);
    } else if (matchedCommand.id === "shipping.update") {
      const feeMatch = raw.match(/(?:fee|rate|to|is)\s*(?:rs\.?)?\s*(\d+)/i);
      if (feeMatch) {
        params.rate = parseInt(feeMatch[1], 10);
      }
      const freeThresholdMatch = raw.match(/(?:free\s+shipping\s+(?:above|over|threshold))\s*(?:rs\.?)?\s*(\d+)/i);
      if (freeThresholdMatch) {
        params.freeShippingThreshold = parseInt(freeThresholdMatch[1], 10);
      }
    } else if (matchedCommand.id === "policies.publish") {
      if (/refund/i.test(raw)) params.policyType = "refund_policy";
      else if (/privacy/i.test(raw)) params.policyType = "privacy_policy";
      else if (/terms/i.test(raw)) params.policyType = "terms_of_service";
      else if (/shipping/i.test(raw)) params.policyType = "shipping_policy";
      else {
        missing.push({
          name: "policyType",
          prompt: "Which policy would you like to publish? (refund_policy, privacy_policy, terms_of_service, or shipping_policy)",
          type: "string",
        });
      }
    } else if (matchedCommand.id === "categories.create") {
      const catMatch = raw.match(/(?:category|collection)\s+["']?([^"']+)["']?/i);
      if (catMatch) {
        params.name = catMatch[1].trim();
      } else {
        missing.push({
          name: "name",
          prompt: "What name should the new category have?",
          type: "string",
        });
      }
    } else if (matchedCommand.id === "automations.toggle") {
      params.active = /enable/i.test(raw) ? true : false;
      if (/abandoned/i.test(raw)) params.triggerEvent = "abandoned_checkout";
      else if (/shipped/i.test(raw)) params.triggerEvent = "order_shipped";
      else if (/delivered/i.test(raw)) params.triggerEvent = "order_delivered";
      else if (/created/i.test(raw)) params.triggerEvent = "order_created";
      else {
        missing.push({
          name: "triggerEvent",
          prompt: "Which automation? (abandoned_checkout, order_shipped, order_delivered)",
          type: "string",
        });
      }
    } else if (matchedCommand.id === "bulk.update_status") {
      params.status = /publish|active/i.test(raw) ? "active" : "draft";
      params.condition = /out\s+of\s+stock/i.test(raw) ? "out_of_stock" : "all";
    } else if (matchedCommand.id === "bulk.update_prices") {
      if (percentMatch) {
        const val = parseFloat(percentMatch[1]);
        params.percentage = /decrease|discount|drop/i.test(raw) ? -Math.abs(val) : val;
      } else {
        missing.push({
          name: "percentage",
          prompt: "By what percentage should prices be adjusted? (e.g. 10% or -5%)",
          type: "number",
        });
      }
    } else if (
      matchedCommand.id === "products.get" ||
      matchedCommand.id === "products.toggle_status" ||
      matchedCommand.id === "products.update_stock"
    ) {
      // Extract target product name
      const targetMatch =
        raw.match(/(?:product|for|item)\s+["']?([^"']+)["']?/i) ||
        raw.match(/(?:publish|unpublish|draft|adjust|update)\s+["']?([^"']+)["']?/i);

      if (targetMatch) {
        params.identifier = targetMatch[1].trim();
      } else {
        missing.push({
          name: "identifier",
          prompt: "Which product would you like to select?",
          type: "string",
        });
      }

      if (matchedCommand.id === "products.toggle_status") {
        if (/publish|active/i.test(raw)) params.status = "active";
        else if (/unpublish|draft|hide/i.test(raw)) params.status = "draft";
      }

      if (matchedCommand.id === "products.update_stock") {
        const deltaMatch = raw.match(/(?:by|\+|\-)\s*(\-?\d+)/) || raw.match(/(\d+)\s*(?:units|items|pcs)/i);
        if (deltaMatch) {
          const delta = parseInt(deltaMatch[1], 10);
          params.quantityDelta = /remove|decrease|subtract/i.test(raw) ? -Math.abs(delta) : delta;
        } else {
          missing.push({
            name: "quantityDelta",
            prompt: "How many units would you like to add (+) or subtract (-)?",
            type: "number",
          });
        }
      }
    } else if (matchedCommand.id === "orders.search") {
      if (/unpaid/i.test(raw)) params.paymentStatus = "unpaid";
      else if (/\bpaid\b/i.test(raw)) params.paymentStatus = "paid";
      if (/unfulfilled/i.test(raw)) params.fulfillmentStatus = "unfulfilled";
    } else if (matchedCommand.id === "inventory.status") {
      const threshMatch = raw.match(/(?:below|under|threshold)\s+(\d+)/i);
      if (threshMatch) params.threshold = parseInt(threshMatch[1], 10);
    } else if (matchedCommand.id === "analytics.summary") {
      if (/yesterday/i.test(raw)) params.period = "yesterday";
      else if (/this\s+week|past\s+week/i.test(raw)) params.period = "this_week";
      else if (/this\s+month/i.test(raw)) params.period = "this_month";
      else params.period = "today";
    }

    // Check if missing any mandatory parameter
    if (missing.length > 0) {
      return {
        status: "clarification_needed",
        command: matchedCommand,
        parameters: params,
        confidence: 0.8,
        clarification: {
          commandId: matchedCommand.id,
          partialParameters: params,
          missingParameters: missing,
        },
      };
    }

    return {
      status: "matched",
      command: matchedCommand,
      parameters: params,
      confidence: 0.95,
    };
  }

  private normalize(str: string): string {
    return str
      .toLowerCase()
      .replace(/[^\w\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
}

export const zedParser = new ZedDeterministicParser();
